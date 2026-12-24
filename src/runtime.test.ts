import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFile, writeFile } from 'node:fs/promises';
import { request } from 'node:http';
import { connect } from 'node:net';
import { join } from 'node:path';
import { checkPrefixes, configOf, envPrefixOf } from './runtime.ts';
import { startAtrium, type RunningAtrium } from './serve.ts';
import { makeHost, removeHosts } from './test-host.ts';

// The example chamber of docs/SPEC.md, *The runtime API*, word for word: it uses
// every service, so one fixture shows them working together.
const example = `import { readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { Chamber } from 'atrium';

let file = '';
let note = '';

export default {
  async start(atrium) {
    file = join(atrium.dataDir, 'note.txt');
    note = await readFile(file, 'utf8').catch(() => atrium.config.GREETING ?? 'hello');
  },
  async stop() {
    await writeFile(file, note);
  },
  async fetch(request, { user }) {
    if (request.method === 'POST') note = await request.text();
    return new Response(\`\${note}, \${user?.name ?? 'whoever you are'}\\n\`);
  },
} satisfies Chamber;
`;

// Writes what happened to it into its data folder, which must already exist
// when start runs: the write fails otherwise.
const recorder = (name: string, startFails = false, stopFails = false): string => `import { existsSync } from 'node:fs';
import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';

let dir = '';
const events: string[] = [];

export default {
  async start(atrium: { dataDir: string; config: Record<string, string> }) {
    dir = atrium.dataDir;
    events.push('start, folder there: ' + existsSync(dir));
    await writeFile(join(dir, 'started'), '${name}');
    ${startFails ? "throw new Error('no database');" : ''}
  },
  async stop() {
    events.push('stop');
    await writeFile(join(dir, 'events.json'), JSON.stringify(events));
    ${stopFails ? "throw new Error('stuck');" : ''}
  },
  fetch(request: Request, context: { user: { name: string } }) {
    events.push('fetch by ' + context.user.name);
    return Response.json({ dir, events });
  },
};
`;

const get = (port: number, hostname: string, body?: string): Promise<string> =>
  new Promise((resolve, reject) => {
    const sent = request(
      { host: '127.0.0.1', port, method: body === undefined ? 'GET' : 'POST', headers: { host: hostname } },
      (response) => {
        let text = '';
        response.setEncoding('utf8');
        response.on('data', (chunk) => { text += chunk; });
        response.on('end', () => resolve(text));
      },
    );
    sent.on('error', reject);
    sent.end(body);
  });

const running: RunningAtrium[] = [];
let host: string;

before(async () => {
  host = await makeHost([{ name: 'notes', dependencies: { atrium: 'workspace:*' }, source: example }]);
});

// A chamber's module is imported once per process, so its state outlives a
// close; a test that counts a recorder's events has a host of its own.
const recorders = (): Promise<string> => makeHost([
  { name: 'first', dependencies: {}, source: recorder('first') },
  { name: '@scope/second', dependencies: {}, source: recorder('second') },
]);

after(async () => {
  await Promise.all(running.map((atrium) => atrium.close()));
  await removeHosts();
});

const start = async (hostRoot: string, env: NodeJS.ProcessEnv = {}, dataRoot?: string): Promise<RunningAtrium> => {
  const atrium = await startAtrium(hostRoot, { domain: 'test.local', login: 'stand-in', port: 0, env, dataRoot });
  running.push(atrium);
  return atrium;
};

test('a chamber reads the setting given to Atrium for it, and no other', () => {
  const env = {
    NOTES_GREETING: 'hi',
    NOTES_: 'no name',
    FIRST_GREETING: 'not for notes',
    GREETING: 'not prefixed',
    ATRIUM_DOMAIN: 'example.net',
    ATRIUM_ADDRESS: '0.0.0.0',
    ATRIUM_STOP_WAIT: '1',
  };
  assert.equal(envPrefixOf('notes'), 'NOTES_');
  assert.equal(envPrefixOf('@scope/my-app'), 'MY_APP_');
  assert.deepEqual(configOf(env, 'NOTES_'), { GREETING: 'hi' });
  assert.ok(Object.isFrozen(configOf(env, 'NOTES_')));
  // A chamber named atrium-ish cannot read Atrium's own settings.
  assert.deepEqual(configOf(env, 'ATRIUM_'), {});
});

test('two chambers whose prefixes overlap are refused, naming both', () => {
  assert.throws(() => checkPrefixes(['my', '@scope/my-app']), {
    message: 'chambers my and @scope/my-app would share settings: variables named MY_APP_… also begin MY_',
  });
  assert.throws(() => checkPrefixes(['my-app', 'my_app']), /would share settings/);
  assert.doesNotThrow(() => checkPrefixes(['notes', 'first', 'second']));
});

test('the example chamber gets its setting, its folder, its start and stop, and the user', async () => {
  const first = await start(host, { NOTES_GREETING: 'hi' });
  assert.equal(await get(first.port, 'notes.test.local'), 'hi, local\n');
  assert.equal(await get(first.port, 'notes.test.local', 'kept'), 'kept, local\n');
  await first.close();
  assert.equal(await readFile(join(host, 'data', 'notes', 'note.txt'), 'utf8'), 'kept');
  // Started again, it reads back what its stop saved, not the setting.
  const second = await start(host, { NOTES_GREETING: 'hi' });
  assert.equal(await get(second.port, 'notes.test.local'), 'kept, local\n');
  await second.close();
});

test('each chamber has its own data folder, made before its start', async () => {
  const own = await recorders();
  const atrium = await start(own, {}, join(own, 'elsewhere'));
  const first = JSON.parse(await get(atrium.port, 'first.test.local'));
  const second = JSON.parse(await get(atrium.port, 'second.test.local'));
  assert.equal(first.dir, join(own, 'elsewhere', 'first'));
  assert.equal(second.dir, join(own, 'elsewhere', 'second'));
  assert.deepEqual(first.events, ['start, folder there: true', 'fetch by local']);
  assert.equal(await readFile(join(second.dir, 'started'), 'utf8'), 'second');
  await atrium.close();
});

test('start runs before the first request and stop on shutdown, for every chamber, once', async () => {
  const own = await recorders();
  const dataRoot = join(own, 'data');
  const atrium = await start(own);
  await get(atrium.port, 'first.test.local');
  await Promise.all([atrium.close(), atrium.close()]);
  for (const name of ['first', 'second']) {
    const events = JSON.parse(await readFile(join(dataRoot, name, 'events.json'), 'utf8'));
    assert.deepEqual(events.filter((event: string) => event === 'stop'), ['stop'], name);
    assert.equal(events[0], 'start, folder there: true', name);
  }
  const first = JSON.parse(await readFile(join(dataRoot, 'first', 'events.json'), 'utf8'));
  assert.deepEqual(first, ['start, folder there: true', 'fetch by local', 'stop']);
});

test('a chamber whose start fails is named, and the ones started before it are stopped', async () => {
  const failing = await makeHost([
    { name: 'before', dependencies: {}, source: recorder('before') },
    { name: 'failing', dependencies: {}, source: recorder('failing', true) },
    { name: 'after', dependencies: {}, source: recorder('after') },
  ]);
  await assert.rejects(startAtrium(failing, { domain: 'test.local', login: 'stand-in', port: 0 }), (error: Error) => {
    assert.equal(error.message, 'chamber failing failed to start');
    assert.equal((error.cause as Error).message, 'no database');
    return true;
  });
  const stopped = JSON.parse(await readFile(join(failing, 'data', 'before', 'events.json'), 'utf8'));
  assert.deepEqual(stopped, ['start, folder there: true', 'stop']);
  // The one after it was never started.
  await assert.rejects(readFile(join(failing, 'data', 'after', 'started')), { code: 'ENOENT' });
});

test('a chamber whose stop fails does not keep the others from stopping', async () => {
  const stuck = await makeHost([
    { name: 'steady', dependencies: {}, source: recorder('steady') },
    { name: 'stuck', dependencies: {}, source: recorder('stuck', false, true) },
  ]);
  const atrium = await start(stuck);
  await atrium.close();
  // Stopped last-started first: stuck, then steady, which still ran.
  const steady = JSON.parse(await readFile(join(stuck, 'data', 'steady', 'events.json'), 'utf8'));
  assert.deepEqual(steady, ['start, folder there: true', 'stop']);
});

test('the example chamber type-checks against the API it imports from atrium', async () => {
  const dir = join(host, 'chambers', 'notes');
  await writeFile(join(dir, 'tsconfig.json'), JSON.stringify({
    compilerOptions: {
      target: 'esnext',
      module: 'nodenext',
      strict: true,
      noEmit: true,
      allowImportingTsExtensions: true,
      types: ['node'],
      typeRoots: [join(import.meta.dirname, '..', 'node_modules', '@types')],
    },
    files: ['chamber.ts'],
  }));
  const tsc = join(import.meta.dirname, '..', 'node_modules', '.bin', 'tsc');
  const result = spawnSync(tsc, ['-p', dir], { encoding: 'utf8' });
  assert.equal(`${result.stdout}${result.stderr}`, '');
  assert.equal(result.status, 0);
});

test('closing waits for a request in flight to be answered before the chamber stops', async () => {
  const slow = `import { appendFileSync } from 'node:fs';
import { join } from 'node:path';
let dir = '';
const log = (line: string) => appendFileSync(join(dir, 'log'), line + '\\n');
export default {
  start(atrium: { dataDir: string }) { dir = atrium.dataDir; log('start'); },
  stop() { log('stop'); },
  async fetch() {
    log('fetch begins');
    await new Promise((resolve) => setTimeout(resolve, 300));
    log('fetch ends');
    return new Response('answered');
  },
};
`;
  const own = await makeHost([{ name: 'slow', dependencies: {}, source: slow }]);
  const atrium = await start(own);
  const answer = get(atrium.port, 'slow.test.local');
  await new Promise((resolve) => setTimeout(resolve, 100));
  const closed = Promise.all([atrium.close(), atrium.close()]);
  // Once closing has begun, a new connection reaches no chamber.
  await assert.rejects(get(atrium.port, 'slow.test.local'), { code: 'ECONNREFUSED' });
  assert.equal(await answer, 'answered');
  await closed;
  assert.equal(await readFile(join(own, 'data', 'slow', 'log'), 'utf8'), 'start\nfetch begins\nfetch ends\nstop\n');
});


// A chamber that logs what happens to it. `/forever` answers with a body that
// never ends, `/never` does not answer at all, anything else answers after 300 ms.
const lingering = `import { appendFileSync } from 'node:fs';
import { join } from 'node:path';
let dir = '';
const log = (line: string) => appendFileSync(join(dir, 'log'), line + '\\n');
export default {
  start(atrium: { dataDir: string }) { dir = atrium.dataDir; log('start'); },
  stop() { log('stop'); },
  async fetch(request: Request) {
    const path = new URL(request.url).pathname;
    log('fetch ' + path);
    if (path === '/never') return new Promise<Response>(() => {});
    if (path === '/forever') {
      let timer: NodeJS.Timeout | undefined;
      return new Response(new ReadableStream({
        start(controller) { timer = setInterval(() => controller.enqueue(new TextEncoder().encode('tick\\n')), 50); },
        cancel() { clearInterval(timer); log('cancelled'); },
      }));
    }
    await new Promise((resolve) => setTimeout(resolve, 300));
    log('answered');
    return new Response('answered');
  },
};
`;

// Asks for a path on a connection of its own and gives what has arrived so far.
const listen = async (port: number, path: string): Promise<{ text: () => string; end: () => void }> => {
  const socket = connect(port, '127.0.0.1');
  let text = '';
  socket.setEncoding('utf8');
  socket.on('data', (chunk: string) => { text += chunk; });
  socket.on('error', () => {});
  socket.write(`GET ${path} HTTP/1.1\r\nHost: lingering.test.local\r\n\r\n`);
  await new Promise((resolve) => setTimeout(resolve, 150));
  return { text: () => text, end: () => socket.destroy() };
};

const startWithLimit = async (stopWaitMs: number): Promise<{ atrium: RunningAtrium; log: () => Promise<string> }> => {
  const own = await makeHost([{ name: 'lingering', dependencies: {}, source: lingering }]);
  const atrium = await startAtrium(own, { domain: 'test.local', login: 'stand-in', port: 0, stopWaitMs });
  running.push(atrium);
  return { atrium, log: () => readFile(join(own, 'data', 'lingering', 'log'), 'utf8') };
};

test('given a limit, closing cuts a response that never ends, and the chamber hears of it before its stop', async () => {
  const { atrium, log } = await startWithLimit(200);
  const client = await listen(atrium.port, '/forever');
  assert.match(client.text(), /tick/);
  const began = Date.now();
  await atrium.close();
  assert.ok(Date.now() - began < 1500, `closing took ${Date.now() - began} ms`);
  assert.equal(await log(), 'start\nfetch /forever\ncancelled\nstop\n');
  client.end();
});

test('given a limit, a request answered within it is waited for as before', async () => {
  const { atrium, log } = await startWithLimit(5000);
  const answer = get(atrium.port, 'lingering.test.local');
  await new Promise((resolve) => setTimeout(resolve, 100));
  const began = Date.now();
  await atrium.close();
  assert.ok(Date.now() - began < 1500, `closing took ${Date.now() - began} ms`);
  assert.equal(await answer, 'answered');
  assert.equal(await log(), 'start\nfetch /\nanswered\nstop\n');
});

test('given a limit, a chamber that never answers is left after it, and its stop still runs', async () => {
  const { atrium, log } = await startWithLimit(200);
  const client = await listen(atrium.port, '/never');
  await atrium.close();
  assert.equal(await log(), 'start\nfetch /never\nstop\n');
  client.end();
});
