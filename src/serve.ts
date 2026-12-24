import { readFile } from 'node:fs/promises';
import { createServer as createHttpServer, type IncomingMessage, type ServerResponse } from 'node:http';
import { createServer as createHttpsServer } from 'node:https';
import { isIP, type AddressInfo } from 'node:net';
import { join, resolve } from 'node:path';
import { checkReachable, publicChambersOf } from './access.ts';
import { mountChambers, readHost, type MountedChamber } from './chambers.ts';
import { asChamber } from './faults.ts';
import { assignHostnames, hostnamesOf } from './hostnames.ts';
import { sendResponse, toRequest } from './http.ts';
import { doorFor, openDoor, type Door, type Login } from './login.ts';
import { servicesFor, startChambers, stopChambers } from './runtime.ts';
import { openSessions } from './sessions.ts';

// Atrium owns the one server. It listens once, over HTTPS when it is given a
// certificate, or over plain HTTP behind a proxy, and hands each request to the
// chamber whose hostname it names.

// Where Atrium listens unless it is told otherwise: this machine alone. A chamber
// is reachable from the network only where someone has said so.
export const loopback = '127.0.0.1';

export type ServeOptions = {
  domain: string;
  port: number;
  // The one name and password, or no login at all. It has no default: leaving it
  // out must not be a way to serve every chamber to anyone.
  login: Login | 'stand-in';
  // The address of the interface to listen on; default the loopback.
  address?: string;
  tls?: { cert: string; key: string };
  // How long a stop waits for requests not yet answered before it cuts their
  // connections, in milliseconds; with none given it waits for all of them.
  stopWaitMs?: number;
  // Where each chamber's data folder is made; default <host>/data.
  dataRoot?: string;
  // Where chambers' settings are read from; default none.
  env?: NodeJS.ProcessEnv;
};

// A setting given as an empty string is one not given, as a shell's `ATRIUM_X=`
// leaves it.
const given = (value: string | undefined): value is string => value !== undefined && value !== '';

// Atrium's own settings come from the environment, under the names Deno Atrium
// used, so the server's existing setup carries over. The default domain has two
// labels because one login has to reach every chamber, and Firefox and Chromium do
// not share a cookie set for plain `localhost` with its subdomains.

export const readServeOptions = async (env: NodeJS.ProcessEnv, standIn = false): Promise<ServeOptions> => {
  const domain = (given(env.ATRIUM_DOMAIN) ? env.ATRIUM_DOMAIN : 'atrium.localhost').toLowerCase();
  const certPath = given(env.CERT_PATH) ? env.CERT_PATH : undefined;
  const keyPath = given(env.KEY_PATH) ? env.KEY_PATH : undefined;
  if ((certPath === undefined) !== (keyPath === undefined)) {
    throw new Error('CERT_PATH and KEY_PATH are set together or not at all');
  }
  const tls = certPath !== undefined && keyPath !== undefined
    ? { cert: await readFile(certPath, 'utf8'), key: await readFile(keyPath, 'utf8') }
    : undefined;
  // Digits only: Number() would also take 1e3, 0x50 or spaces.
  const port = given(env.ATRIUM_PORT) ? Number(env.ATRIUM_PORT) : (tls ? 443 : 80);
  if (given(env.ATRIUM_PORT) && (!/^\d+$/.test(env.ATRIUM_PORT) || port > 65535)) {
    throw new Error(`ATRIUM_PORT is not a port: ${env.ATRIUM_PORT}`);
  }
  const address = given(env.ATRIUM_ADDRESS) ? env.ATRIUM_ADDRESS : loopback;
  // A name would be looked up at every start and could come to mean another
  // interface; an address says which one.
  if (isIP(address) === 0) {
    throw new Error(`ATRIUM_ADDRESS is not an IP address: ${address}`);
  }
  // Number() takes a value of only spaces for 0, which would cut at once.
  const stopWait = (env.ATRIUM_STOP_WAIT ?? '').trim() === '' ? undefined : Number(env.ATRIUM_STOP_WAIT);
  if (stopWait !== undefined && !(stopWait >= 0 && stopWait <= 3600)) {
    throw new Error(`ATRIUM_STOP_WAIT is not a number of seconds: ${env.ATRIUM_STOP_WAIT}`);
  }
  const stopWaitMs = stopWait === undefined ? undefined : Math.round(stopWait * 1000);
  const dataRoot = given(env.ATRIUM_DATA) ? resolve(env.ATRIUM_DATA) : undefined;
  const loginOf = (): Login => {
    if (!given(env.ATRIUM_PASS)) {
      throw new Error('ATRIUM_PASS is not set: it is the password of the login. `atrium dev` needs none');
    }
    return { user: given(env.ATRIUM_USER) ? env.ATRIUM_USER : 'admin', password: env.ATRIUM_PASS };
  };
  const login = standIn ? 'stand-in' : loginOf();
  return { domain, port, login, address, tls, stopWaitMs, dataRoot, env };
};

const notFound = (hostname: string): Response =>
  new Response(`No chamber answers on ${hostname}\n`, {
    status: 404,
    headers: { 'content-type': 'text/plain; charset=utf-8' },
  });

const failed = (who: string): Response =>
  new Response(`${who} failed on this request\n`, {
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

const badHost = (host: string): Response =>
  new Response(`The Host header names no host: ${host}\n`, {
    status: 400,
    headers: { 'content-type': 'text/plain; charset=utf-8' },
  });

// A Host header a URL cannot be made of, such as one with port 99999, is the
// client's error: the chamber it seems to name never sees the request.
const hostIsBad = (incoming: IncomingMessage): boolean =>
  incoming.headers.host !== undefined && !URL.canParse(`http://${incoming.headers.host}/`);

const shuttingDown = (): Response =>
  new Response('Atrium is shutting down\n', {
    status: 503,
    headers: { 'content-type': 'text/plain; charset=utf-8', connection: 'close' },
  });

// After a stop has cut the connections of requests it waited long enough for,
// the time their handlers get to notice: a chamber's body stream is cancelled
// by the cut, and that should reach the chamber before its stop does.
const afterCutMs = 100;

// Whether `work` settled within `ms`.
const settledWithin = async (work: Promise<unknown>, ms: number): Promise<boolean> => {
  let timer: NodeJS.Timeout | undefined;
  const late = new Promise<false>((resolve) => { timer = setTimeout(() => resolve(false), ms); });
  const settled = await Promise.race([work.then(() => true as const), late]);
  clearTimeout(timer);
  return settled;
};

// What closing needs to know: whether it has begun, and the requests not yet
// answered, which a chamber's stop must wait for.
type Traffic = { closing: boolean; pending: Set<Promise<void>> };

// Whether a request is served to someone who has not logged in.
const isPublic = (publicChambers: Set<string>, chamber: MountedChamber, request: Request): boolean =>
  publicChambers.has(chamber.name)
  || ((request.method === 'GET' || request.method === 'HEAD') && chamber.publicPaths.has(new URL(request.url).pathname));

const handlerFor = (routes: Map<string, MountedChamber>, publicChambers: Set<string>, door: Door, overTls: boolean, traffic: Traffic) =>
  async (incoming: IncomingMessage, outgoing: ServerResponse): Promise<void> => {
    const hostname = hostnameOf(incoming);
    const chamber = routes.get(hostname);
    let response: Response;
    let request: Request | undefined;
    let cookie: string | undefined;
    if (traffic.closing) {
      // A request on a connection that was already open when closing began.
      response = shuttingDown();
    } else if (hostIsBad(incoming)) {
      response = badHost(incoming.headers.host ?? '');
    } else if (door.isOwn(hostname, incoming.url ?? '/')) {
      try {
        response = await door.answer(toRequest(incoming, outgoing, schemeOf(incoming, overTls)));
      } catch (error) {
        console.error(`atrium: the login failed on ${incoming.method} ${hostname}${incoming.url}`, error);
        response = failed('The login');
      }
    } else if (chamber === undefined) {
      response = notFound(hostname);
    } else {
      try {
        const asked = toRequest(incoming, outgoing, schemeOf(incoming, overTls));
        request = asked;
        const visitor = door.admit(asked, isPublic(publicChambers, chamber, asked));
        if (visitor instanceof Response) {
          response = visitor;
        } else {
          cookie = visitor.cookie;
          response = await asChamber(chamber.name, () => chamber.fetch(asked, { user: visitor.user }));
          if (!(response instanceof Response)) {
            throw new Error(`fetch returned ${typeof response}, not a Response`);
          }
        }
      } catch (error) {
        // A chamber told that whoever asked has gone may stop by throwing what
        // its signal gave it, as throwIfAborted() does and a fetch handed the
        // signal. That is the chamber doing as asked, not failing; the line
        // below says the connection closed. Any other error is still its own.
        const heeded = request?.signal.aborted === true && error === request.signal.reason;
        if (!heeded) {
          console.error(`chamber ${chamber.name} failed on ${incoming.method} ${hostname}${incoming.url}`, error);
        }
        response = failed('The chamber');
      }
    }
    try {
      const whole = await sendResponse(outgoing, response, incoming.method === 'HEAD', cookie);
      // A closed tab, a reload, or a stop that cut the connection: said in one
      // line, since it is an ordinary event and no fault of the chamber's.
      if (!whole) console.error(`response to ${incoming.method} ${hostname}${incoming.url} not completed: the connection closed first`);
    } catch (error) {
      // The chamber's body stream broke midway; the response has started, so
      // there is nothing to send instead.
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
  const host = await readHost(hostRoot);
  const domain = options.domain.toLowerCase();
  const routes = assignHostnames(mounted, domain, hostnamesOf(host));
  const publicChambers = publicChambersOf(host, mounted);
  checkReachable(routes, domain, publicChambers);
  const dataRoot = options.dataRoot ?? join(hostRoot, 'data');
  const services = await servicesFor(mounted, options.env ?? {}, dataRoot);
  // Beside the chambers' folders, under a name no package can have.
  const door = options.login === 'stand-in'
    ? openDoor
    : doorFor(options.login, domain, await openSessions(join(dataRoot, '.atrium', 'sessions.json')));
  // Every chamber has started before the first request can arrive.
  await startChambers(mounted, services);
  const traffic: Traffic = { closing: false, pending: new Set() };
  const handler = handlerFor(routes, publicChambers, door, options.tls !== undefined, traffic);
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
    // its body sent. With no limit given, a response that never ends holds the
    // close, and the command's second signal is the way out of that. With one,
    // the connections of the requests still unanswered when it has passed are
    // cut, and a chamber that never answers is no longer waited for.
    close: () => {
      closing ??= (async () => {
        traffic.closing = true;
        const closed = new Promise<void>((resolve, reject) => {
          server.close((error) => (error ? reject(error) : resolve()));
        });
        server.closeIdleConnections();
        try {
          const answered = Promise.all(traffic.pending);
          if (options.stopWaitMs === undefined) {
            await answered;
            server.closeAllConnections();
          } else if (await settledWithin(answered, options.stopWaitMs)) {
            server.closeAllConnections();
          } else {
            console.error(`atrium: ${traffic.pending.size} request(s) not answered after ${options.stopWaitMs / 1000} s; their connections are cut`);
            server.closeAllConnections();
            await settledWithin(answered, afterCutMs);
          }
          await closed;
        } finally {
          await stopChambers(mounted);
        }
      })();
      return closing;
    },
  };
};
