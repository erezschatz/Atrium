import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { request as httpRequest, type IncomingHttpHeaders } from 'node:http';
import { request as httpsRequest } from 'node:https';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { connect } from 'node:net';
import { networkInterfaces, tmpdir } from 'node:os';
import { join } from 'node:path';
import { readServeOptions, startAtrium, type RunningAtrium } from './serve.ts';
import { makeHost, removeHosts } from './test-host.ts';

// Each fixture chamber answers with its name and what it was given, so a test
// can see which chamber a request reached and what the request looked like.
const echo = (name: string): string => `export default {
  async fetch(request: Request): Promise<Response> {
    const body = request.method === 'POST' ? await request.text() : '';
    return Response.json({
      chamber: '${name}',
      url: request.url,
      method: request.method,
      header: request.headers.get('x-test'),
      body,
    }, { headers: [['set-cookie', 'a=1'], ['set-cookie', 'b=2'], ['x-chamber', '${name}']] });
  },
};
`;

type Echo = { chamber: string; url: string; method: string; header: string | null; body: string };
type Answer = { status: number; headers: IncomingHttpHeaders; body: string };

// The settings as `atrium dev` reads them; the login has its own tests.
const readStandIn = (env: NodeJS.ProcessEnv) => readServeOptions(env, true);

let host: string;
let certDir: string;
const running: RunningAtrium[] = [];

const start = async (options: Parameters<typeof startAtrium>[1]): Promise<RunningAtrium> => {
  const atrium = await startAtrium(host, options);
  running.push(atrium);
  return atrium;
};

const ask = (
  port: number,
  hostname: string,
  path = '/',
  more: { method?: string; headers?: Record<string, string>; body?: string; tls?: { ca: string } } = {},
): Promise<Answer> =>
  new Promise((resolve, reject) => {
    const options = {
      host: '127.0.0.1',
      port,
      path,
      method: more.method ?? 'GET',
      headers: { host: `${hostname}:${port}`, ...more.headers },
      ...(more.tls ? { ca: more.tls.ca, servername: hostname } : {}),
    };
    const sent = (more.tls ? httpsRequest : httpRequest)(options, (response) => {
      let body = '';
      response.setEncoding('utf8');
      response.on('data', (chunk) => { body += chunk; });
      response.on('end', () => resolve({ status: response.statusCode ?? 0, headers: response.headers, body }));
    });
    sent.on('error', reject);
    sent.end(more.body);
  });

before(async () => {
  host = await makeHost(
    [
      { name: 'alpha', dependencies: {}, source: echo('alpha') },
      { name: 'beta', dependencies: {}, source: echo('beta') },
      { name: 'gamma', dependencies: {}, source: echo('gamma') },
      { name: 'broken', dependencies: {}, source: "export default { fetch() { throw new Error('boom'); } };\n" },
      { name: 'quick', dependencies: {}, source: "export default { fetch: () => new Response('quick') };\n" },
      { name: 'sipper', dependencies: {}, source: `export default {
  async fetch(request: Request): Promise<Response> {
    const reader = request.body?.getReader();
    const first = await reader?.read();
    return new Response('sipped ' + (first?.value?.length ?? 0));
  },
};
` },
      { name: 'canceller', dependencies: {}, source: `export default {
  async fetch(request: Request): Promise<Response> {
    const reader = request.body?.getReader();
    if (new URL(request.url).pathname === '/after-read') await reader?.read();
    await reader?.cancel();
    return new Response('cancelled');
  },
};
` },
      { name: 'reader', dependencies: {}, source: `export default {
  async fetch(request: Request): Promise<Response> {
    const g = globalThis as { readerOutcome?: string };
    try {
      await request.text();
      g.readerOutcome = 'read';
    } catch (error) {
      g.readerOutcome = 'rejected: ' + (error as Error).message;
    }
    return new Response('done');
  },
};
` },
      { name: 'late', dependencies: {}, source: `export default {
  fetch(request: Request): Response {
    const g = globalThis as { lateOutcome?: Promise<string> };
    g.lateOutcome = new Promise((resolve) => setTimeout(() => {
      request.text().then((text) => resolve('read: ' + text), (error: Error) => resolve('rejected: ' + error.message));
    }, 50));
    return new Response('answered first');
  },
};
` },
      { name: 'waiter', dependencies: {}, source: `export default {
  async fetch(request: Request): Promise<Response> {
    const g = globalThis as { waiterOutcome?: Promise<string> };
    g.waiterOutcome = request.text().then(
      (text) => 'read ' + text.length,
      (error: Error) => 'rejected: ' + error.message,
    );
    await new Promise((resolve) => setTimeout(resolve, 50));
    return new Response('answered while reading');
  },
};
` },
      { name: 'streamer', dependencies: {}, source: `export default {
  fetch(): Response {
    const g = globalThis as { streamerCancelled?: boolean };
    g.streamerCancelled = false;
    const body = new ReadableStream({
      pull(controller) { controller.enqueue(new TextEncoder().encode('chunk')); },
      cancel() { g.streamerCancelled = true; },
    });
    return new Response(body);
  },
};
` },
    ],
    {},
    { hostnames: { gamma: 'gamma.example.org' }, public: ['gamma'] },
  );
  certDir = await mkdtemp(join(tmpdir(), 'atrium-cert-'));
  execFileSync('openssl', [
    'req', '-x509', '-newkey', 'ec', '-pkeyopt', 'ec_paramgen_curve:prime256v1', '-nodes',
    '-keyout', join(certDir, 'key.pem'), '-out', join(certDir, 'cert.pem'), '-days', '1',
    '-subj', '/CN=test.local', '-addext', 'subjectAltName=DNS:*.test.local',
  ], { stdio: 'ignore' });
});

after(async () => {
  await Promise.all(running.map((atrium) => atrium.close()));
  await rm(certDir, { recursive: true, force: true });
  await removeHosts();
});

test('a request for each hostname reaches its own chamber', async () => {
  const atrium = await start({ domain: 'test.local', login: 'stand-in', port: 0 });
  const alpha = await ask(atrium.port, 'alpha.test.local', '/notes?id=1');
  const beta = await ask(atrium.port, 'BETA.test.local', '/');
  const gamma = await ask(atrium.port, 'gamma.example.org', '/');
  assert.equal(alpha.status, 200);
  assert.deepEqual(JSON.parse(alpha.body), {
    chamber: 'alpha', url: `http://alpha.test.local:${atrium.port}/notes?id=1`, method: 'GET', header: null, body: '',
  });
  assert.equal((JSON.parse(beta.body) as Echo).chamber, 'beta');
  assert.equal((JSON.parse(gamma.body) as Echo).chamber, 'gamma');
  assert.deepEqual(
    atrium.chambers.map((chamber) => [chamber.name, chamber.hostname]),
    [
      ['alpha', 'alpha.test.local'], ['beta', 'beta.test.local'], ['gamma', 'gamma.example.org'],
      ['broken', 'broken.test.local'], ['quick', 'quick.test.local'], ['sipper', 'sipper.test.local'],
      ['canceller', 'canceller.test.local'], ['reader', 'reader.test.local'], ['late', 'late.test.local'],
      ['waiter', 'waiter.test.local'], ['streamer', 'streamer.test.local'],
    ],
  );
});

test('a request for an unknown hostname is refused with 404, and reaches no chamber', async () => {
  const atrium = await start({ domain: 'test.local', login: 'stand-in', port: 0 });
  for (const hostname of ['delta.test.local', 'test.local', 'gamma.test.local', 'alpha.test.local.evil.com']) {
    const answer = await ask(atrium.port, hostname);
    assert.equal(answer.status, 404, hostname);
    assert.equal(answer.body, `No chamber answers on ${hostname}\n`);
    assert.equal(answer.headers['x-chamber'], undefined);
  }
});

test('method, headers, body and repeated Set-Cookie pass through both ways', async () => {
  const atrium = await start({ domain: 'test.local', login: 'stand-in', port: 0 });
  const answer = await ask(atrium.port, 'alpha.test.local', '/save', {
    method: 'POST', headers: { 'x-test': 'yes', 'content-type': 'text/plain' }, body: 'a body ✓',
  });
  const seen = JSON.parse(answer.body) as Echo;
  assert.deepEqual([seen.method, seen.header, seen.body], ['POST', 'yes', 'a body ✓']);
  assert.deepEqual(answer.headers['set-cookie'], ['a=1', 'b=2']);
  assert.equal(answer.headers['x-chamber'], 'alpha');
  const head = await ask(atrium.port, 'alpha.test.local', '/', { method: 'HEAD' });
  assert.equal(head.status, 200);
  assert.equal(head.body, '');
});

test('a chamber that throws gets a 500, and Atrium goes on serving', async () => {
  const atrium = await start({ domain: 'test.local', login: 'stand-in', port: 0 });
  const broken = await ask(atrium.port, 'broken.test.local');
  assert.equal(broken.status, 500);
  assert.equal(broken.body, 'The chamber failed on this request\n');
  assert.equal((await ask(atrium.port, 'alpha.test.local')).status, 200);
});

test('behind a proxy, plain HTTP is served and X-Forwarded-Proto sets the scheme the chamber sees', async () => {
  const atrium = await start({ domain: 'test.local', login: 'stand-in', port: 0 });
  assert.equal(atrium.scheme, 'http');
  const proxied = await ask(atrium.port, 'alpha.test.local', '/x', { headers: { 'x-forwarded-proto': 'https' } });
  assert.equal((JSON.parse(proxied.body) as Echo).url, `https://alpha.test.local:${atrium.port}/x`);
  const listed = await ask(atrium.port, 'alpha.test.local', '/x', { headers: { 'x-forwarded-proto': 'https, http' } });
  assert.match((JSON.parse(listed.body) as Echo).url, /^https:/);
  const plain = await ask(atrium.port, 'alpha.test.local', '/x');
  assert.match((JSON.parse(plain.body) as Echo).url, /^http:/);
  const nonsense = await ask(atrium.port, 'alpha.test.local', '/x', { headers: { 'x-forwarded-proto': 'gopher' } });
  assert.match((JSON.parse(nonsense.body) as Echo).url, /^http:/);
});

test('given a certificate and key, Atrium serves HTTPS, and the chamber sees https whatever a header says', async () => {
  const options = await readStandIn({
    ATRIUM_DOMAIN: 'test.local',
    ATRIUM_PORT: '0',
    CERT_PATH: join(certDir, 'cert.pem'),
    KEY_PATH: join(certDir, 'key.pem'),
  });
  const atrium = await start(options);
  assert.equal(atrium.scheme, 'https');
  const ca = await readFile(join(certDir, 'cert.pem'), 'utf8');
  const answer = await ask(atrium.port, 'alpha.test.local', '/secure', {
    tls: { ca }, headers: { 'x-forwarded-proto': 'http' },
  });
  assert.equal(answer.status, 200);
  assert.equal((JSON.parse(answer.body) as Echo).url, `https://alpha.test.local:${atrium.port}/secure`);
  assert.equal((JSON.parse((await ask(atrium.port, 'beta.test.local', '/', { tls: { ca } })).body) as Echo).chamber, 'beta');
});

test('the login\'s name and password come from the environment, and a password there must be', async () => {
  assert.deepEqual((await readServeOptions({ ATRIUM_PASS: 'secret' })).login, { user: 'admin', password: 'secret' });
  assert.deepEqual((await readServeOptions({ ATRIUM_USER: 'someone', ATRIUM_PASS: 'secret' })).login, { user: 'someone', password: 'secret' });
  assert.deepEqual((await readServeOptions({ ATRIUM_USER: '', ATRIUM_PASS: 'secret' })).login, { user: 'admin', password: 'secret' });
  for (const env of [{}, { ATRIUM_PASS: '' }]) {
    await assert.rejects(readServeOptions(env), /^Error: ATRIUM_PASS is not set/);
  }
});

test('Atrium\'s settings come from the environment, with defaults', async () => {
  assert.deepEqual(await readStandIn({}), { domain: 'atrium.localhost', port: 80, login: 'stand-in', address: '127.0.0.1', tls: undefined, stopWaitMs: undefined, dataRoot: undefined, env: {} });
  const env = { ATRIUM_DOMAIN: 'Example.NET', ATRIUM_PORT: '8443', ATRIUM_DATA: 'some/data' };
  assert.deepEqual(await readStandIn(env), {
    // A relative data folder is taken from where Atrium is started.
    domain: 'example.net', port: 8443, login: 'stand-in', address: '127.0.0.1', tls: undefined, stopWaitMs: undefined, dataRoot: join(process.cwd(), 'some/data'), env,
  });
  const withTls = await readStandIn({ CERT_PATH: join(certDir, 'cert.pem'), KEY_PATH: join(certDir, 'key.pem') });
  assert.equal(withTls.port, 443);
  assert.match(withTls.tls?.cert ?? '', /BEGIN CERTIFICATE/);
  await assert.rejects(readStandIn({ CERT_PATH: join(certDir, 'cert.pem') }), /set together or not at all/);
  await assert.rejects(readStandIn({ ATRIUM_PORT: 'eighty' }), /ATRIUM_PORT is not a port: eighty/);
  // Digits only, and an empty one is not set, as an empty ATRIUM_DATA is not.
  for (const notAPort of ['1e3', '0x50', ' 80', '-1', '65536']) {
    await assert.rejects(readStandIn({ ATRIUM_PORT: notAPort }), new RegExp(`ATRIUM_PORT is not a port: ${notAPort}$`));
  }
  assert.equal((await readStandIn({ ATRIUM_PORT: '' })).port, 80);
  assert.equal((await readStandIn({ ATRIUM_PORT: '0' })).port, 0);
  assert.equal((await readStandIn({ ATRIUM_DOMAIN: '' })).domain, 'atrium.localhost');
  assert.equal((await readStandIn({ ATRIUM_DATA: '' })).dataRoot, undefined);
  assert.equal((await readStandIn({ CERT_PATH: '', KEY_PATH: '' })).tls, undefined);
  await assert.rejects(readStandIn({ CERT_PATH: join(certDir, 'cert.pem'), KEY_PATH: '' }), /set together or not at all/);
  assert.equal((await readStandIn({ ATRIUM_STOP_WAIT: '1' })).stopWaitMs, 1000);
  assert.equal((await readStandIn({ ATRIUM_STOP_WAIT: '0.5' })).stopWaitMs, 500);
  assert.equal((await readStandIn({ ATRIUM_STOP_WAIT: '0' })).stopWaitMs, 0);
  assert.equal((await readStandIn({ ATRIUM_STOP_WAIT: '3600' })).stopWaitMs, 3600000);
  assert.equal((await readStandIn({ ATRIUM_STOP_WAIT: '' })).stopWaitMs, undefined);
  // Only spaces is not set, where Number() would make it 0 and cut at once.
  assert.equal((await readStandIn({ ATRIUM_STOP_WAIT: ' ' })).stopWaitMs, undefined);
  await assert.rejects(readStandIn({ ATRIUM_STOP_WAIT: '3601' }), /ATRIUM_STOP_WAIT is not a number of seconds: 3601/);
  await assert.rejects(readStandIn({ ATRIUM_STOP_WAIT: 'soon' }), /ATRIUM_STOP_WAIT is not a number of seconds: soon/);
  await assert.rejects(readStandIn({ ATRIUM_STOP_WAIT: '-1' }), /ATRIUM_STOP_WAIT is not a number of seconds: -1/);
  assert.equal((await readStandIn({ ATRIUM_ADDRESS: '0.0.0.0' })).address, '0.0.0.0');
  assert.equal((await readStandIn({ ATRIUM_ADDRESS: '' })).address, '127.0.0.1');
  // A name is not an address, `localhost` included.
  await assert.rejects(readStandIn({ ATRIUM_ADDRESS: 'localhost' }), /ATRIUM_ADDRESS is not an IP address: localhost/);
  await assert.rejects(readStandIn({ ATRIUM_ADDRESS: '10.0.0' }), /ATRIUM_ADDRESS is not an IP address: 10\.0\.0/);
});

// How a connection to this address and port ends: 'open' if something accepts it.
const reach = (address: string, port: number): Promise<string> =>
  new Promise((resolve) => {
    const socket = connect(port, address);
    socket.setTimeout(2000, () => { socket.destroy(); resolve('no answer'); });
    socket.on('connect', () => { socket.destroy(); resolve('open'); });
    socket.on('error', (error: NodeJS.ErrnoException) => resolve(error.code ?? error.message));
  });

// The machine's addresses on its networks, the loopback left out.
const networkAddresses = (): string[] =>
  Object.values(networkInterfaces()).flat()
    .filter((entry) => entry !== undefined && !entry.internal && entry.family === 'IPv4')
    .map((entry) => entry!.address);

test('with no address given, Atrium listens on the loopback and on no other address of the machine', async (t) => {
  const atrium = await start({ domain: 'test.local', login: 'stand-in', port: 0 });
  assert.equal(atrium.address, '127.0.0.1');
  assert.equal((await ask(atrium.port, 'alpha.test.local')).status, 200);
  assert.equal(await reach('::1', atrium.port), 'ECONNREFUSED');
  const others = networkAddresses();
  if (others.length === 0) t.diagnostic('this machine has no network address; only ::1 was tried');
  for (const address of others) assert.equal(await reach(address, atrium.port), 'ECONNREFUSED', address);
});

test('the address Atrium listens on is ATRIUM_ADDRESS, and it listens on that one alone', async () => {
  const atrium = await start({ ...await readStandIn({ ATRIUM_ADDRESS: '::1', ATRIUM_PORT: '0' }), domain: 'test.local' });
  assert.equal(atrium.address, '::1');
  assert.equal(await reach('::1', atrium.port), 'open');
  assert.equal(await reach('127.0.0.1', atrium.port), 'ECONNREFUSED');
});

// Sends raw bytes on one connection and collects everything the server sends
// back until it closes the connection or `wait` ms pass without it closing.
const raw = (port: number, chunks: (string | Buffer)[], wait = 1500): Promise<{ text: string; closed: boolean }> =>
  new Promise((resolve) => {
    const socket = connect(port, '127.0.0.1');
    let text = '';
    const timer = setTimeout(() => { socket.destroy(); resolve({ text, closed: false }); }, wait);
    socket.setEncoding('latin1');
    socket.on('data', (chunk: string) => { text += chunk; });
    // A server that ends the connection while the client is still sending can
    // make the client's socket fail; what it received before that still counts.
    socket.on('error', () => {});
    socket.on('close', () => { clearTimeout(timer); resolve({ text, closed: true }); });
    for (const chunk of chunks) socket.write(chunk);
  });

const statusLines = (text: string): string[] => text.match(/^HTTP\/1\.1 \d+/gm) ?? [];

const post = (hostname: string, body: Buffer): Buffer => Buffer.concat([
  Buffer.from(`POST /save HTTP/1.1\r\nHost: ${hostname}\r\nContent-Length: ${body.length}\r\n\r\n`),
  body,
]);

test('a large body the chamber never reads is thrown away, and the next request on the connection is answered', async () => {
  const atrium = await start({ domain: 'test.local', login: 'stand-in', port: 0 });
  const second = 'GET / HTTP/1.1\r\nHost: quick.test.local\r\nConnection: close\r\n\r\n';
  const answer = await raw(atrium.port, [post('quick.test.local', Buffer.alloc(200_000, 'x')), second]);
  assert.equal(answer.closed, true, 'the connection is not left hanging');
  assert.deepEqual(statusLines(answer.text), ['HTTP/1.1 200', 'HTTP/1.1 200']);
});

test('a large body the chamber stops reading part-way is thrown away after its answer, and the connection kept', async () => {
  const atrium = await start({ domain: 'test.local', login: 'stand-in', port: 0 });
  const second = 'GET / HTTP/1.1\r\nHost: quick.test.local\r\nConnection: close\r\n\r\n';
  const answer = await raw(atrium.port, [post('sipper.test.local', Buffer.alloc(2_000_000, 'w')), second]);
  assert.equal(answer.closed, true, 'the connection is not left hanging');
  assert.deepEqual(statusLines(answer.text), ['HTTP/1.1 200', 'HTTP/1.1 200']);
  assert.match(answer.text, /\r\nsipped \d+\r\n/);
  assert.doesNotMatch(answer.text, /connection: close\r\n[\s\S]*sipped/i);
});

test('a large body the chamber reads arrives whole, and the connection stays open', async () => {
  const atrium = await start({ domain: 'test.local', login: 'stand-in', port: 0 });
  const body = Buffer.alloc(200_000, 'y');
  const second = 'GET / HTTP/1.1\r\nHost: quick.test.local\r\nConnection: close\r\n\r\n';
  const answer = await raw(atrium.port, [post('alpha.test.local', body), second]);
  assert.deepEqual(statusLines(answer.text), ['HTTP/1.1 200', 'HTTP/1.1 200']);
  assert.match(answer.text, new RegExp(`"body":"y{200000}"`));
});

test('a large body to an unknown hostname is a 404, and the connection stays usable', async () => {
  const atrium = await start({ domain: 'test.local', login: 'stand-in', port: 0 });
  const second = 'GET / HTTP/1.1\r\nHost: quick.test.local\r\nConnection: close\r\n\r\n';
  const answer = await raw(atrium.port, [post('nobody.test.local', Buffer.alloc(200_000, 'z')), second]);
  assert.deepEqual(statusLines(answer.text), ['HTTP/1.1 404', 'HTTP/1.1 200']);
});

test('a request in absolute form gives the chamber the Host header\'s URL, with the path and query', async () => {
  const atrium = await start({ domain: 'test.local', login: 'stand-in', port: 0 });
  const answer = await raw(atrium.port, [
    'GET http://other.example/x?q=1 HTTP/1.1\r\nHost: alpha.test.local\r\nConnection: close\r\n\r\n',
  ]);
  assert.match(answer.text, /"chamber":"alpha","url":"http:\/\/alpha\.test\.local\/x\?q=1"/);
});

test('HEAD sends no body and cancels the chamber\'s body stream; GET streams it', async () => {
  const atrium = await start({ domain: 'test.local', login: 'stand-in', port: 0 });
  const seen = globalThis as { streamerCancelled?: boolean };
  const head = await ask(atrium.port, 'streamer.test.local', '/', { method: 'HEAD' });
  assert.equal(head.status, 200);
  assert.equal(head.body, '');
  assert.equal(seen.streamerCancelled, true);
  const quick = await ask(atrium.port, 'quick.test.local', '/', { method: 'HEAD' });
  assert.deepEqual([quick.status, quick.body], [200, '']);
  assert.equal((await ask(atrium.port, 'quick.test.local')).body, 'quick');
});

test('a chamber that reads part of a body and cancels the rest gets its answer to the client', async () => {
  const atrium = await start({ domain: 'test.local', login: 'stand-in', port: 0 });
  const body = Buffer.alloc(2_000_000, 'c');
  const whole = Buffer.concat([
    Buffer.from(`POST /after-read HTTP/1.1\r\nHost: canceller.test.local\r\nContent-Length: ${body.length}\r\n\r\n`),
    body,
  ]);
  const second = 'GET / HTTP/1.1\r\nHost: quick.test.local\r\nConnection: close\r\n\r\n';
  const answer = await raw(atrium.port, [whole, second]);
  assert.equal(answer.closed, true);
  assert.deepEqual(statusLines(answer.text), ['HTTP/1.1 200', 'HTTP/1.1 200']);
  assert.match(answer.text, /\r\ncancelled\r\n/);
});

test('a chamber that cancels a body it never read answers, and the connection is kept', async () => {
  const atrium = await start({ domain: 'test.local', login: 'stand-in', port: 0 });
  const second = 'GET / HTTP/1.1\r\nHost: quick.test.local\r\nConnection: close\r\n\r\n';
  const answer = await raw(atrium.port, [post('canceller.test.local', Buffer.alloc(200_000, 'n')), second]);
  assert.deepEqual(statusLines(answer.text), ['HTTP/1.1 200', 'HTTP/1.1 200']);
  assert.match(answer.text, /\r\ncancelled\r\n/);
});

test('a client that goes away mid-body makes the chamber\'s read reject, and Atrium serves on', async () => {
  const atrium = await start({ domain: 'test.local', login: 'stand-in', port: 0 });
  const seen = globalThis as { readerOutcome?: string };
  seen.readerOutcome = undefined;
  const body = Buffer.alloc(2_000_000, 'r');
  const whole = post('reader.test.local', body);
  await new Promise<void>((resolve) => {
    const socket = connect(atrium.port, '127.0.0.1', () => {
      socket.write(whole.subarray(0, whole.length - body.length + 50_000), () => {
        setTimeout(() => { socket.destroy(); resolve(); }, 50);
      });
    });
    socket.on('error', () => {});
  });
  for (let i = 0; i < 50 && seen.readerOutcome === undefined; i += 1) {
    await new Promise((resolve) => setTimeout(resolve, 20));
  }
  assert.match(seen.readerOutcome ?? 'never settled', /^rejected: /);
  assert.equal((await ask(atrium.port, 'quick.test.local')).body, 'quick');
});

test('a body read after the chamber has answered without reading it rejects, saying why', async () => {
  const atrium = await start({ domain: 'test.local', login: 'stand-in', port: 0 });
  const seen = globalThis as { lateOutcome?: Promise<string> };
  const answer = await ask(atrium.port, 'late.test.local', '/', { method: 'POST', body: 'too late' });
  assert.equal(answer.body, 'answered first');
  assert.equal(
    await seen.lateOutcome,
    'rejected: the request body was thrown away: the chamber answered before reading it',
  );
});

test('a body read still waiting when the answer is sent rejects, and never ends short', async () => {
  const atrium = await start({ domain: 'test.local', login: 'stand-in', port: 0 });
  const seen = globalThis as { waiterOutcome?: Promise<string> };
  const body = Buffer.alloc(2_000_000, 'q');
  const whole = post('waiter.test.local', body);
  const split = whole.length - body.length + 1000;
  const second = 'GET / HTTP/1.1\r\nHost: quick.test.local\r\nConnection: close\r\n\r\n';
  // The start of the body now; the rest after the chamber has answered.
  const answer = await new Promise<string>((resolve) => {
    let text = '';
    const socket = connect(atrium.port, '127.0.0.1', () => {
      socket.write(whole.subarray(0, split));
      setTimeout(() => { socket.write(whole.subarray(split)); socket.write(second); }, 300);
    });
    socket.setEncoding('latin1');
    socket.on('data', (chunk: string) => { text += chunk; });
    socket.on('error', () => {});
    socket.on('close', () => resolve(text));
  });
  assert.deepEqual(statusLines(answer), ['HTTP/1.1 200', 'HTTP/1.1 200']);
  assert.equal(
    await seen.waiterOutcome,
    'rejected: the request body was thrown away: the chamber answered before reading it',
  );
});

