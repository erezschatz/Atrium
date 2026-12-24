import type { IncomingMessage, ServerResponse } from 'node:http';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';

// The two conversions between node:http and the Fetch API, the only place in
// Atrium where a chamber's Request and Response meet Node's own objects.

// HTTP/1.1 lets a client send the whole URL as the request target
// (`GET http://example.org/x`). The Host header still picks the chamber, so only
// the path and query are kept from it.
const pathOf = (target: string): string => {
  if (target.startsWith('/')) return target;
  if (!URL.canParse(target)) return '/';
  const parsed = new URL(target);
  return `${parsed.pathname}${parsed.search}`;
};

// The next piece of a request body, or null at its end. Reading with read()
// rather than through Readable.toWeb leaves Atrium free to let go of the body
// later; a web stream, once attached, can only be cancelled by destroying it.
// `onWait` is handed a function that ends the wait with an error, for when the
// body is thrown away while a read is still waiting for it.
const nextChunk = (
  incoming: IncomingMessage,
  onWait: (abandon: (error: Error) => void) => void,
): Promise<Buffer | null> =>
  new Promise((resolve, reject) => {
    const stop = (): void => {
      incoming.off('readable', attempt);
      incoming.off('end', ended);
      incoming.off('error', failed);
      incoming.off('close', closed);
    };
    function attempt(): void {
      const chunk = incoming.read() as Buffer | null;
      if (chunk !== null) {
        stop();
        resolve(chunk);
      } else if (incoming.readableEnded) {
        stop();
        resolve(null);
      }
    }
    function ended(): void {
      stop();
      resolve(null);
    }
    function failed(error: Error): void {
      stop();
      reject(error);
    }
    function closed(): void {
      if (incoming.complete) return;
      stop();
      reject(new Error('the client went away before the request body ended'));
    }
    incoming.on('readable', attempt);
    incoming.on('end', ended);
    incoming.on('error', failed);
    incoming.on('close', closed);
    onWait(failed);
    attempt();
  });

const thrownAway = 'the request body was thrown away: the chamber answered before reading it';

// The body is read from Node only as the chamber reads it. Whatever the chamber
// has not read when its answer is sent is thrown away, as Node does with a body
// nobody reads, so the connection stays usable for the next request; a read
// after that rejects instead of coming back short.
const lazyBody = (incoming: IncomingMessage, outgoing: ServerResponse): ReadableStream<Uint8Array> => {
  let dropped = false;
  let abandon: ((error: Error) => void) | undefined;
  outgoing.once('finish', () => {
    if (incoming.readableEnded) return;
    dropped = true;
    // A read already waiting must fail too: once the rest flows away, its 'end'
    // would otherwise look like the end of the body.
    abandon?.(new Error(thrownAway));
    // With no one listening, a resumed request flows to nowhere.
    incoming.removeAllListeners('readable');
    incoming.resume();
  });
  return new ReadableStream<Uint8Array>(
    {
      async pull(controller) {
        if (dropped || outgoing.writableFinished) {
          controller.error(new Error(thrownAway));
          return;
        }
        const chunk = await nextChunk(incoming, (stop) => { abandon = stop; });
        abandon = undefined;
        if (chunk === null) controller.close();
        else controller.enqueue(new Uint8Array(chunk));
      },
      // Cancelling only stops the chamber's reading; the rest is thrown away
      // once the answer is sent. Destroying the request here would destroy the
      // socket the answer has still to go out on.
      cancel() {},
    },
    // No read ahead: nothing is taken from Node until the chamber asks.
    { highWaterMark: 0 },
  );
};

export const toRequest = (
  incoming: IncomingMessage,
  outgoing: ServerResponse,
  scheme: 'http' | 'https',
): Request => {
  const headers = new Headers();
  for (let i = 0; i < incoming.rawHeaders.length; i += 2) {
    headers.append(incoming.rawHeaders[i], incoming.rawHeaders[i + 1]);
  }
  const method = incoming.method ?? 'GET';
  const url = `${scheme}://${incoming.headers.host ?? 'unknown'}${pathOf(incoming.url ?? '/')}`;
  const hasBody = method !== 'GET' && method !== 'HEAD';
  // The chamber's request.signal says that whoever asked has gone: it aborts
  // when the connection closes before the whole answer has gone out, so a
  // chamber still working can stop. Node says 'close' after a full answer too,
  // which is not that.
  const gone = new AbortController();
  outgoing.once('close', () => {
    if (!outgoing.writableFinished) gone.abort();
  });
  return new Request(url, {
    method,
    headers,
    signal: gone.signal,
    body: hasBody ? lazyBody(incoming, outgoing) : undefined,
    // Required by the Fetch API for a streamed body; Node only supports 'half'.
    duplex: hasBody ? 'half' : undefined,
  } as RequestInit);
};

// Whether the whole answer went out. False when the connection closed first: a
// closed tab or a reload, which is nobody's fault. A body stream of the
// chamber's that fails on its own is a fault, and is thrown.
export const sendResponse = async (
  outgoing: ServerResponse,
  response: Response,
  isHead: boolean,
  // A cookie of Atrium's own, sent beside the chamber's.
  cookie?: string,
): Promise<boolean> => {
  if (outgoing.destroyed) {
    // Gone while the chamber was still working; nothing will read its body.
    await response.body?.cancel().catch(() => {});
    return false;
  }
  outgoing.statusCode = response.status;
  if (response.statusText !== '') outgoing.statusMessage = response.statusText;
  for (const [name, value] of response.headers) {
    // Headers joins repeated values with commas, which breaks Set-Cookie.
    if (name === 'set-cookie') continue;
    outgoing.setHeader(name, value);
  }
  const cookies = [...response.headers.getSetCookie(), ...(cookie === undefined ? [] : [cookie])];
  if (cookies.length > 0) outgoing.setHeader('set-cookie', cookies);
  if (isHead || response.body === null) {
    outgoing.end();
    // A chamber answering HEAD may still have opened a stream, a file or an
    // upstream request; nothing will read it, so let it go.
    await response.body?.cancel().catch(() => {});
    return true;
  }
  const body = Readable.fromWeb(response.body as import('node:stream/web').ReadableStream);
  // Either end failing takes the other down with it, and the error then names
  // a closed stream in both cases; which happened first says whose it was.
  let bodyFailed = false;
  let closedFirst = false;
  body.once('error', () => { bodyFailed = true; });
  outgoing.once('close', () => { closedFirst = !bodyFailed && !outgoing.writableFinished; });
  try {
    await pipeline(body, outgoing);
  } catch (error) {
    if (closedFirst) return false;
    throw error;
  }
  return true;
};
