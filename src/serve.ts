import { readFile } from 'node:fs/promises';
import { createServer as createHttpServer, type IncomingMessage, type ServerResponse } from 'node:http';
import { createServer as createHttpsServer } from 'node:https';
import type { AddressInfo } from 'node:net';
import { mountChambers, readHost, type MountedChamber } from './chambers.ts';
import { assignHostnames, hostnamesOf } from './hostnames.ts';
import { sendResponse, toRequest } from './http.ts';

// Atrium owns the one server. It listens once, over HTTPS when it is given a
// certificate, or over plain HTTP behind a proxy, and hands each request to the
// chamber whose hostname it names.

export type ServeOptions = {
  domain: string;
  port: number;
  tls?: { cert: string; key: string };
};

// Atrium's own settings come from the environment, under the names Deno Atrium
// used, so the server's existing setup carries over.
export const readServeOptions = async (env: NodeJS.ProcessEnv): Promise<ServeOptions> => {
  const domain = (env.ATRIUM_DOMAIN ?? 'localhost').toLowerCase();
  const certPath = env.CERT_PATH;
  const keyPath = env.KEY_PATH;
  if ((certPath === undefined) !== (keyPath === undefined)) {
    throw new Error('CERT_PATH and KEY_PATH are set together or not at all');
  }
  const tls = certPath !== undefined && keyPath !== undefined
    ? { cert: await readFile(certPath, 'utf8'), key: await readFile(keyPath, 'utf8') }
    : undefined;
  const port = env.ATRIUM_PORT === undefined ? (tls ? 443 : 80) : Number(env.ATRIUM_PORT);
  if (!Number.isInteger(port) || port < 0 || port > 65535) {
    throw new Error(`ATRIUM_PORT is not a port: ${env.ATRIUM_PORT}`);
  }
  return { domain, port, tls };
};

const notFound = (hostname: string): Response =>
  new Response(`No chamber answers on ${hostname}\n`, {
    status: 404,
    headers: { 'content-type': 'text/plain; charset=utf-8' },
  });

const failed = (): Response =>
  new Response('The chamber failed on this request\n', {
    status: 500,
    headers: { 'content-type': 'text/plain; charset=utf-8' },
  });

// Behind a proxy that terminates TLS, the proxy says what the browser used. On
// a server with its own certificate the request came over TLS, whatever a
// header claims.
const schemeOf = (incoming: IncomingMessage, overTls: boolean): 'http' | 'https' => {
  if (overTls) return 'https';
  const forwarded = incoming.headers['x-forwarded-proto'];
  const first = (Array.isArray(forwarded) ? forwarded[0] : forwarded)?.split(',')[0].trim();
  return first === 'https' ? 'https' : 'http';
};

const hostnameOf = (incoming: IncomingMessage): string =>
  (incoming.headers.host ?? '').replace(/:\d+$/, '').replace(/\.$/, '').toLowerCase();

const handlerFor = (routes: Map<string, MountedChamber>, overTls: boolean) =>
  async (incoming: IncomingMessage, outgoing: ServerResponse): Promise<void> => {
    const hostname = hostnameOf(incoming);
    const chamber = routes.get(hostname);
    let response: Response;
    if (chamber === undefined) {
      response = notFound(hostname);
    } else {
      try {
        response = await chamber.fetch(toRequest(incoming, outgoing, schemeOf(incoming, overTls)));
        if (!(response instanceof Response)) {
          throw new Error(`fetch returned ${typeof response}, not a Response`);
        }
      } catch (error) {
        console.error(`chamber ${chamber.name} failed on ${incoming.method} ${hostname}${incoming.url}`, error);
        response = failed();
      }
    }
    try {
      await sendResponse(outgoing, response, incoming.method === 'HEAD');
    } catch (error) {
      // The client went away, or the chamber's body stream broke midway; the
      // response has started, so there is nothing to send instead.
      console.error(`response to ${incoming.method} ${hostname}${incoming.url} broke off`, error);
      outgoing.destroy();
    }
  };

export type RunningAtrium = {
  chambers: { name: string; dir: string; hostname: string }[];
  scheme: 'http' | 'https';
  port: number;
  close: () => Promise<void>;
};

export const startAtrium = async (hostRoot: string, options: ServeOptions): Promise<RunningAtrium> => {
  const mounted = await mountChambers(hostRoot);
  const routes = assignHostnames(mounted, options.domain, hostnamesOf(await readHost(hostRoot)));
  const handler = handlerFor(routes, options.tls !== undefined);
  const listener = (incoming: IncomingMessage, outgoing: ServerResponse): void => {
    void handler(incoming, outgoing);
  };
  const server = options.tls
    ? createHttpsServer({ cert: options.tls.cert, key: options.tls.key }, listener)
    : createHttpServer(listener);
  await new Promise<void>((resolve, reject) => {
    server.once('error', reject);
    server.listen(options.port, () => {
      server.off('error', reject);
      resolve();
    });
  });
  return {
    chambers: [...routes].map(([hostname, chamber]) => ({ name: chamber.name, dir: chamber.dir, hostname })),
    scheme: options.tls ? 'https' : 'http',
    port: (server.address() as AddressInfo).port,
    close: () =>
      new Promise<void>((resolve, reject) => {
        server.close((error) => (error ? reject(error) : resolve()));
        server.closeAllConnections();
      }),
  };
};
