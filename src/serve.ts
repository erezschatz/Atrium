import { readFile } from 'node:fs/promises';
import { createServer as createHttpServer, type IncomingMessage, type ServerResponse } from 'node:http';
import { createServer as createHttpsServer } from 'node:https';
import { isIP, type AddressInfo } from 'node:net';
import { join, resolve } from 'node:path';
import { mountChambers, readHost, type MountedChamber } from './chambers.ts';
import { assignHostnames, hostnamesOf } from './hostnames.ts';
import { sendResponse, toRequest } from './http.ts';
import { servicesFor, standInUser, startChambers, stopChambers } from './runtime.ts';

// Atrium owns the one server. It listens once, over HTTPS when it is given a
// certificate, or over plain HTTP behind a proxy, and hands each request to the
// chamber whose hostname it names.

// Where Atrium listens unless it is told otherwise: this machine alone. A chamber
// is reachable from the network only where someone has said so.
export const loopback = '127.0.0.1';

export type ServeOptions = {
  domain: string;
  port: number;
  // The address of the interface to listen on; default the loopback.
  address?: string;
  tls?: { cert: string; key: string };
  // Where each chamber's data folder is made; default <host>/data.
  dataRoot?: string;
  // Where chambers' settings are read from; default none.
  env?: NodeJS.ProcessEnv;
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
  const address = env.ATRIUM_ADDRESS === undefined || env.ATRIUM_ADDRESS === '' ? loopback : env.ATRIUM_ADDRESS;
  // A name would be looked up at every start and could come to mean another
  // interface; an address says which one.
  if (isIP(address) === 0) {
    throw new Error(`ATRIUM_ADDRESS is not an IP address: ${address}`);
  }
  const dataRoot = env.ATRIUM_DATA === undefined || env.ATRIUM_DATA === '' ? undefined : resolve(env.ATRIUM_DATA);
  return { domain, port, address, tls, dataRoot, env };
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

const shuttingDown = (): Response =>
  new Response('Atrium is shutting down\n', {
    status: 503,
    headers: { 'content-type': 'text/plain; charset=utf-8', connection: 'close' },
  });

// What closing needs to know: whether it has begun, and the requests not yet
// answered, which a chamber's stop must wait for.
type Traffic = { closing: boolean; pending: Set<Promise<void>> };

const handlerFor = (routes: Map<string, MountedChamber>, overTls: boolean, traffic: Traffic) =>
  async (incoming: IncomingMessage, outgoing: ServerResponse): Promise<void> => {
    const hostname = hostnameOf(incoming);
    const chamber = routes.get(hostname);
    let response: Response;
    if (traffic.closing) {
      // A request on a connection that was already open when closing began.
      response = shuttingDown();
    } else if (chamber === undefined) {
      response = notFound(hostname);
    } else {
      try {
        const request = toRequest(incoming, outgoing, schemeOf(incoming, overTls));
        response = await chamber.fetch(request, { user: standInUser });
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
  address: string;
  port: number;
  close: () => Promise<void>;
};

export const startAtrium = async (hostRoot: string, options: ServeOptions): Promise<RunningAtrium> => {
  const mounted = await mountChambers(hostRoot);
  const routes = assignHostnames(mounted, options.domain, hostnamesOf(await readHost(hostRoot)));
  const services = await servicesFor(mounted, options.env ?? {}, options.dataRoot ?? join(hostRoot, 'data'));
  // Every chamber has started before the first request can arrive.
  await startChambers(mounted, services);
  const traffic: Traffic = { closing: false, pending: new Set() };
  const handler = handlerFor(routes, options.tls !== undefined, traffic);
  const listener = (incoming: IncomingMessage, outgoing: ServerResponse): void => {
    // The handler answers every failure itself, so it never rejects.
    const answered = handler(incoming, outgoing);
    traffic.pending.add(answered);
    void answered.finally(() => traffic.pending.delete(answered));
  };
  const server = options.tls
    ? createHttpsServer({ cert: options.tls.cert, key: options.tls.key }, listener)
    : createHttpServer(listener);
  try {
    await new Promise<void>((resolve, reject) => {
      server.once('error', reject);
      server.listen(options.port, options.address ?? loopback, () => {
        server.off('error', reject);
        resolve();
      });
    });
  } catch (error) {
    await stopChambers(mounted);
    throw error;
  }
  let closing: Promise<void> | undefined;
  return {
    chambers: [...routes].map(([hostname, chamber]) => ({ name: chamber.name, dir: chamber.dir, hostname })),
    scheme: options.tls ? 'https' : 'http',
    address: (server.address() as AddressInfo).address,
    port: (server.address() as AddressInfo).port,
    // No new request reaches a chamber once closing begins, and a chamber's stop
    // comes after every request already given to a chamber has been answered,
    // its body sent. A response that never ends holds the close; the command's
    // second signal is the way out of that.
    close: () => {
      closing ??= (async () => {
        traffic.closing = true;
        const closed = new Promise<void>((resolve, reject) => {
          server.close((error) => (error ? reject(error) : resolve()));
        });
        server.closeIdleConnections();
        try {
          await Promise.all(traffic.pending);
          server.closeAllConnections();
          await closed;
        } finally {
          await stopChambers(mounted);
        }
      })();
      return closing;
    },
  };
};
