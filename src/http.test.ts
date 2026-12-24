import { after, before, test, type TestContext } from 'node:test';
import assert from 'node:assert/strict';
import { connect, createServer, type AddressInfo, type Socket } from 'node:net';
import { startAtrium, type RunningAtrium } from './serve.ts';
import { makeHost, removeHosts } from './test-host.ts';

// A client that leaves before its answer is complete: what the chamber is told
// through request.signal, and what Atrium logs; and a Host header no URL can be
// made of. The conversions' other tests are in serve.test.ts, where they are
// reached through the server as here.

type Seen = { aborted?: boolean; cancelled?: boolean; upstream?: string };
const seen = (globalThis as { clientGone?: Seen }).clientGone = {} as Seen;

// Records whether its request's signal aborted. /slow answers only once the
// signal aborts, or after two seconds; /stream answers with a body that never
// ends; /broken with a body that fails on its own after its first piece. Three
// paths wait for the abort and then throw: /throws what the signal gave it,
// /passes-on by a fetch of its own that was handed the signal, /own-error an
// error of the chamber's own.
const watching = `const seen = (globalThis as unknown as { clientGone: { aborted?: boolean; cancelled?: boolean; upstream?: string } }).clientGone;
const piece = new TextEncoder().encode('piece\\n');
export default {
  async fetch(request: Request): Promise<Response> {
    seen.aborted = request.signal.aborted;
    seen.cancelled = false;
    request.signal.addEventListener('abort', () => { seen.aborted = true; });
    const path = new URL(request.url).pathname;
    const gone = (): Promise<void> => new Promise((resolve) => {
      const timer = setTimeout(resolve, 2000);
      request.signal.addEventListener('abort', () => { clearTimeout(timer); resolve(); });
    });
    if (path === '/throws') {
      await gone();
      request.signal.throwIfAborted();
    }
    if (path === '/passes-on') await fetch(seen.upstream as string, { signal: request.signal });
    if (path === '/own-error') {
      await gone();
      throw new Error('an error of its own');
    }
    if (path === '/slow') {
      await gone();
      return new Response(new ReadableStream({
        pull(controller) { controller.enqueue(piece); },
        cancel() { seen.cancelled = true; },
      }));
    }
    if (path === '/stream') {
      let timer: NodeJS.Timeout | undefined;
      return new Response(new ReadableStream({
        start(controller) { timer = setInterval(() => controller.enqueue(piece), 20); },
        cancel() { clearInterval(timer); seen.cancelled = true; },
      }));
    }
    if (path === '/broken') {
      let sent = false;
      return new Response(new ReadableStream({
        pull(controller) {
          if (sent) controller.error(new Error('the chamber\\'s stream broke'));
          else controller.enqueue(piece);
          sent = true;
        },
      }));
    }
    if (request.method === 'POST') await request.text();
    return new Response('whole answer');
  },
};
`;

let atrium: RunningAtrium;
let host: string;
// Takes connections and never answers: what the chamber's own fetch waits on.
const upstream = createServer((socket) => { socket.on('error', () => {}); });

before(async () => {
  host = await makeHost([{ name: 'watching', dependencies: {}, source: watching }]);
  atrium = await startAtrium(host, { domain: 'test.local', login: 'stand-in', port: 0 });
  await new Promise<void>((resolve) => upstream.listen(0, '127.0.0.1', resolve));
  seen.upstream = `http://127.0.0.1:${(upstream.address() as AddressInfo).port}/`;
});

after(async () => {
  await atrium.close();
  upstream.close();
  await removeHosts();
});

const until = async (holds: () => boolean): Promise<void> => {
  for (let i = 0; i < 150 && !holds(); i += 1) await new Promise((resolve) => setTimeout(resolve, 20));
  assert.ok(holds(), 'waited three seconds');
};
const pause = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

// What Atrium logs while a test runs, each line with everything given to it.
const logged = (t: TestContext): unknown[][] => {
  const lines: unknown[][] = [];
  t.mock.method(console, 'error', (...parts: unknown[]) => { lines.push(parts); });
  return lines;
};

// Opens a connection, sends a GET for `path` and gives back the socket and what
// has arrived on it.
const open = async (path: string, port = atrium.port): Promise<{ socket: Socket; received: { text: string } }> => {
  const received = { text: '' };
  const socket = connect(port, '127.0.0.1');
  socket.setEncoding('latin1');
  socket.on('data', (chunk: string) => { received.text += chunk; });
  socket.on('error', () => {});
  await new Promise<void>((resolve) => socket.once('connect', () => resolve()));
  socket.write(`GET ${path} HTTP/1.1\r\nHost: watching.test.local\r\n\r\n`);
  return { socket, received };
};

test('a client that closes the connection while the chamber is still working aborts request.signal, and is logged in one line', async (t) => {
  const lines = logged(t);
  seen.aborted = undefined;
  const { socket } = await open('/slow');
  await until(() => seen.aborted === false);
  socket.destroy();
  await until(() => seen.aborted === true);
  // The answer the chamber then gives goes nowhere: its body is let go, and
  // the log has the one line, with no error and so no stack.
  await until(() => seen.cancelled === true && lines.length > 0);
  await pause(100);
  assert.deepEqual(lines, [['response to GET watching.test.local/slow not completed: the connection closed first']]);
});

test('a client that leaves mid-response aborts request.signal, and is logged in one line without a stack', async (t) => {
  const lines = logged(t);
  seen.aborted = undefined;
  const { socket, received } = await open('/stream');
  await until(() => received.text.includes('piece'));
  assert.equal(seen.aborted, false);
  socket.destroy();
  await until(() => seen.aborted === true && seen.cancelled === true && lines.length > 0);
  await pause(100);
  assert.deepEqual(lines, [['response to GET watching.test.local/stream not completed: the connection closed first']]);
});

test('a request answered in full never aborts request.signal, though its connection then closes, and nothing is logged', async (t) => {
  const lines = logged(t);
  for (const [method, connection] of [['GET', 'close'], ['POST', 'close'], ['GET', 'keep-alive']]) {
    seen.aborted = undefined;
    const { socket, received } = await open('/');
    if (method === 'POST' || connection === 'close') {
      // The request `open` sent is answered first; this one is the case.
      await until(() => received.text.includes('whole answer'));
      received.text = '';
      seen.aborted = undefined;
      const body = method === 'POST' ? 'Content-Length: 4\r\n\r\nbody' : '\r\n';
      socket.write(`${method} / HTTP/1.1\r\nHost: watching.test.local\r\nConnection: ${connection}\r\n${body}`);
    }
    await until(() => received.text.includes('whole answer'));
    socket.destroy();
    await pause(150);
    assert.equal(seen.aborted, false, `${method} ${connection}`);
  }
  assert.deepEqual(lines, []);
});

test('a chamber\'s body stream that fails on its own is still logged with its error and its stack', async (t) => {
  const lines = logged(t);
  // What reaches the client of an answer that breaks is not this test's matter.
  const { socket } = await open('/broken');
  await until(() => lines.length > 0);
  await pause(100);
  socket.destroy();
  assert.equal(lines.length, 1);
  assert.equal(lines[0][0], 'response to GET watching.test.local/broken broke off');
  assert.ok(lines[0][1] instanceof Error);
  assert.equal((lines[0][1] as Error).message, "the chamber's stream broke");
  assert.match((lines[0][1] as Error).stack ?? '', /\n    at /);
});

for (const path of ['/throws', '/passes-on']) {
  test(`a chamber that stops by throwing what its aborted signal gave it (${path}) is not logged as failed: the one line only`, async (t) => {
    const lines = logged(t);
    seen.aborted = undefined;
    const { socket } = await open(path);
    await until(() => seen.aborted === false);
    // Time for the chamber's own fetch to be under way.
    await pause(100);
    socket.destroy();
    await until(() => lines.length > 0);
    await pause(150);
    assert.equal(seen.aborted, true);
    assert.deepEqual(lines, [[`response to GET watching.test.local${path} not completed: the connection closed first`]]);
  });
}

test('an error of the chamber\'s own, thrown after the client has gone, is still logged as its failure, then the one line', async (t) => {
  const lines = logged(t);
  seen.aborted = undefined;
  const { socket } = await open('/own-error');
  await until(() => seen.aborted === false);
  socket.destroy();
  await until(() => lines.length > 1);
  await pause(100);
  assert.equal(lines.length, 2);
  assert.equal(lines[0][0], 'chamber watching failed on GET watching.test.local/own-error');
  assert.equal((lines[0][1] as Error).message, 'an error of its own');
  assert.deepEqual(lines[1], ['response to GET watching.test.local/own-error not completed: the connection closed first']);
});

test('an error the chamber throws while the client is still there is a 500 and logged as its failure', async (t) => {
  const lines = logged(t);
  // /own-error with nobody leaving: it throws once its two seconds have passed.
  const { socket, received } = await open('/own-error');
  await until(() => received.text.includes('The chamber failed on this request'));
  socket.destroy();
  assert.match(received.text, /^HTTP\/1\.1 500 /);
  assert.equal(lines.length, 1);
  assert.equal(lines[0][0], 'chamber watching failed on GET watching.test.local/own-error');
});

test('a stop that cuts the connection of a chamber still working aborts its signal, and its throwing what the signal gave it is not logged as failed', async (t) => {
  const cut = await startAtrium(host, { domain: 'test.local', login: 'stand-in', port: 0, stopWaitMs: 100 });
  const lines = logged(t);
  seen.aborted = undefined;
  const { socket } = await open('/throws', cut.port);
  await until(() => seen.aborted === false);
  await cut.close();
  socket.destroy();
  await pause(100);
  assert.equal(seen.aborted, true);
  assert.deepEqual(lines, [
    ['atrium: 1 request(s) not answered after 0.1 s; their connections are cut'],
    ['response to GET watching.test.local/throws not completed: the connection closed first'],
  ]);
});

// Sends one GET with this Host header and gives back what came back once the
// server has answered.
const askWithHost = async (hostHeader: string): Promise<string> => {
  const socket = connect(atrium.port, '127.0.0.1');
  let text = '';
  socket.setEncoding('latin1');
  socket.on('data', (chunk: string) => { text += chunk; });
  socket.on('error', () => {});
  await new Promise<void>((resolve) => socket.once('connect', () => resolve()));
  socket.write(`GET / HTTP/1.1\r\nHost: ${hostHeader}\r\nConnection: close\r\n\r\n`);
  await new Promise<void>((resolve) => socket.once('close', () => resolve()));
  return text;
};

test('a request whose Host header cannot make a URL is answered 400, reaches no chamber, and is not logged', async (t) => {
  const lines = logged(t);
  seen.aborted = undefined;
  // Port 99999: the hostname before it names the chamber, but no URL has it.
  for (const hostHeader of ['watching.test.local:99999', 'nobody.test.local:99999', 'watching.test.local:80x']) {
    const answer = await askWithHost(hostHeader);
    assert.match(answer, /^HTTP\/1\.1 400 /, hostHeader);
    assert.ok(answer.includes(`\r\nThe Host header names no host: ${hostHeader}\n`), answer);
  }
  assert.equal(seen.aborted, undefined);
  assert.deepEqual(lines, []);
  // A port that is a port still reaches the chamber.
  const answered = await askWithHost('watching.test.local:8080');
  assert.match(answered, /^HTTP\/1\.1 200 /);
  assert.ok(answered.includes('\r\nwhole answer\r\n'), answered);
});
