import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn, spawnSync, type ChildProcess } from 'node:child_process';
import { existsSync } from 'node:fs';
import { request } from 'node:http';
import { appendFile, mkdir, mkdtemp, readFile, realpath, rename, rm, writeFile } from 'node:fs/promises';
import { connect } from 'node:net';
import { networkInterfaces, tmpdir } from 'node:os';
import { join } from 'node:path';
import { devEnv, freePort, isIgnored } from './dev.ts';
import { makeHost, removeHosts } from './test-host.ts';

// `atrium dev` as a host runs it: the installed command, in the host's folder.
// One host serves every test, because each host costs an install; the tests run
// in the order written and each leaves `atrium dev` running or starts it anew.

const env = { ...process.env, ATRIUM_DOMAIN: 'test.local', ATRIUM_PORT: '0' };
const commandIn = (host: string): string => join(host, 'node_modules', '.bin', 'atrium');

// A chamber with a dependency of its own, which answers with a word, the user's
// name and something only that dependency can work out. It leaves a file when
// its stop begins and, `stopMs` later, one when its stop has finished.
const chamber = (word: string, stopMs = 0): string => `import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import ms from 'ms';
let dir = '';
export default {
  start(atrium: { dataDir: string }) { dir = atrium.dataDir; },
  async stop() {
    await writeFile(join(dir, 'stopping'), '${word}');
    await new Promise((resolve) => setTimeout(resolve, ${stopMs}));
    await writeFile(join(dir, 'stopped'), '${word}');
  },
  fetch: (_request: Request, { user }: { user: { name: string } }) =>
    new Response(\`${word} \${user.name} \${ms('2h')}\`),
};
`;

type Dev = { child: ChildProcess; lines: string[]; exit: Promise<number | null> };

let host = '';
let source = '';
let dev: Dev;
const started: ChildProcess[] = [];

const startDev = (withEnv: NodeJS.ProcessEnv = env): Dev => {
  const child = spawn(commandIn(host), ['dev'], { cwd: host, env: withEnv });
  started.push(child);
  const lines: string[] = [];
  let pending = '';
  for (const stream of [child.stdout, child.stderr]) {
    stream?.setEncoding('utf8');
    stream?.on('data', (chunk: string) => {
      pending += chunk;
      const complete = pending.split('\n');
      pending = complete.pop() ?? '';
      lines.push(...complete);
    });
  }
  return { child, lines, exit: new Promise((resolve) => child.once('exit', resolve)) };
};

before(async () => {
  host = await makeHost([
    { name: 'notes', dependencies: { ms: '2.1.3' }, source: chamber('first') },
    // On /forever its answer never ends, as an event stream's does not.
    { name: 'other', dependencies: {}, source: `let timer: NodeJS.Timeout | undefined;
export default {
  fetch: (request: Request) => new URL(request.url).pathname !== '/forever' ? new Response('other') : new Response(new ReadableStream({
    start(controller) { timer = setInterval(() => controller.enqueue(new TextEncoder().encode('tick\\n')), 50); },
    cancel() { clearInterval(timer); },
  })),
};
` },
    // A front alone, in TypeScript.
    {
      name: 'site',
      dependencies: {},
      atrium: { front: './front' },
      files: {
        'front/index.html': '<script type="module" src="/app.ts"></script>\n',
        'front/app.ts': "import { word } from './word.ts';\nconsole.log(word);\n",
        'front/word.ts': "export const word: string = 'before';\n",
      },
    },
  ]);
  source = join(host, 'chambers', 'notes', 'chamber.ts');
  dev = startDev();
});

after(async () => {
  // The command passes SIGTERM on to the Atrium it started.
  for (const child of started) child.kill('SIGTERM');
  await removeHosts();
});

const pause = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

// The port changes with every start (ATRIUM_PORT is 0), so it is read from the
// last line that names one.
const port = (): number | undefined => {
  const listening = dev.lines.map((line) => /^listening on \S+ port (\d+)$/.exec(line)).filter((match) => match !== null);
  return listening.length === 0 ? undefined : Number(listening[listening.length - 1][1]);
};

const get = (hostname: string, path = '/'): Promise<string> =>
  new Promise((resolve, reject) => {
    request({ host: '127.0.0.1', port: port(), path, headers: { host: hostname } }, (response) => {
      let body = '';
      response.setEncoding('utf8');
      response.on('data', (chunk) => { body += chunk; });
      response.on('end', () => resolve(`${response.statusCode} ${body}`));
    }).on('error', reject).end();
  });

// Asks until the chamber gives this answer; between two starts nothing listens.
const answers = async (expected: string): Promise<void> => {
  let answer = 'nothing listened';
  for (let tries = 0; tries < 400; tries += 1) {
    if (port() !== undefined) {
      try { answer = await get('notes.test.local'); } catch { answer = 'nothing listened'; }
      if (answer === expected) return;
    }
    await pause(50);
  }
  assert.fail(`the chamber answered "${answer}", not "${expected}":\n${dev.lines.join('\n')}`);
};

// Waits for a line printed at or after `from`, and gives its place.
const printed = async (wanted: RegExp, from: number): Promise<number> => {
  for (let tries = 0; tries < 400; tries += 1) {
    const at = dev.lines.findIndex((line, index) => index >= from && wanted.test(line));
    if (at !== -1) return at;
    await pause(50);
  }
  return assert.fail(`${wanted} was not printed:\n${dev.lines.join('\n')}`);
};

const waiting = /^atrium dev: stopped; waiting for a change$/;
const startingAgain = (file: string): RegExp =>
  new RegExp(`^atrium dev: .*${file.replaceAll('.', '\\.')} changed, starting again$`);

const exists = async (path: string): Promise<void> => {
  for (let tries = 0; tries < 1000; tries += 1) {
    if (existsSync(path)) return;
    await pause(20);
  }
  assert.fail(`${path} was not written:\n${dev.lines.join('\n')}`);
};

test('run in a host, atrium dev serves a chamber, its own dependency resolved and the stand-in as the user', async () => {
  await answers('200 first local 7200000');
  // The chamber's dependency is its own: Atrium's package in the host names no ms.
  const atrium = JSON.parse(await readFile(join(host, 'atrium', 'package.json'), 'utf8'));
  assert.equal('ms' in { ...atrium.dependencies, ...atrium.devDependencies }, false);
});

test('atrium dev answers on the loopback and refuses a connection to the machine\'s other addresses', async (t) => {
  await answers('200 first local 7200000');
  const others = Object.values(networkInterfaces()).flat()
    .filter((entry) => entry !== undefined && !entry.internal && entry.family === 'IPv4')
    .map((entry) => entry!.address);
  if (others.length === 0) return t.skip('this machine has no address but the loopback');
  for (const address of others) {
    const ended = await new Promise<string>((resolve) => {
      const socket = connect(port() as number, address);
      socket.setTimeout(2000, () => { socket.destroy(); resolve('no answer'); });
      socket.on('connect', () => { socket.destroy(); resolve('open'); });
      socket.on('error', (error: NodeJS.ErrnoException) => resolve(error.code ?? error.message));
    });
    assert.equal(ended, 'ECONNREFUSED', address);
  }
});

test('a change to a chamber file is picked up without starting again by hand', async () => {
  const from = dev.lines.length;
  await writeFile(source, chamber('second'));
  await answers('200 second local 7200000');
  await printed(startingAgain('chamber.ts'), from);
  // The chamber that was replaced had its stop called.
  assert.equal(await readFile(join(host, 'data', 'notes', 'stopped'), 'utf8'), 'first');
});

test('a front changed on disk is served fresh, bundle and page alike, with nothing run by hand', async () => {
  assert.match(await get('site.test.local', '/app.ts'), /^200 [^]*before/);
  const from = dev.lines.length;
  await writeFile(join(host, 'chambers', 'site', 'front', 'word.ts'), "export const word: string = 'after';\n");
  await printed(startingAgain('word.ts'), from);
  await printed(/^listening on /, from);
  const bundle = await get('site.test.local', '/app.ts');
  assert.match(bundle, /^200 [^]*after/);
  assert.doesNotMatch(bundle, /before/);
  const next = dev.lines.length;
  await writeFile(join(host, 'chambers', 'site', 'front', 'index.html'), 'a new page\n');
  await printed(startingAgain('index.html'), next);
  await printed(/^listening on /, next);
  assert.equal(await get('site.test.local'), '200 a new page\n');
});

test('a change starts Atrium again though a response that never ends is still open, after the chambers have stopped', async () => {
  await answers('200 second local 7200000');
  const marker = join(host, 'data', 'notes', 'stopped');
  await rm(marker, { force: true });
  const socket = connect(port() as number, '127.0.0.1');
  let received = '';
  socket.setEncoding('utf8');
  socket.on('data', (chunk: string) => { received += chunk; });
  socket.on('error', () => {});
  socket.write('GET /forever HTTP/1.1\r\nHost: other.test.local\r\n\r\n');
  try {
    for (let tries = 0; tries < 100 && !received.includes('tick'); tries += 1) await pause(20);
    assert.match(received, /tick/);
    const from = dev.lines.length;
    await writeFile(source, chamber('third'));
    await answers('200 third local 7200000');
    const cut = await printed(/^atrium: 1 request\(s\) not answered after 1 s; their connections are cut$/, from);
    const listening = await printed(/^listening on \S+ port \d+$/, from);
    assert.ok(cut < listening);
    // The replaced chamber's stop ran, and had finished before the new start answered.
    assert.equal(await readFile(marker, 'utf8'), 'second');
  } finally {
    // Left open, this connection would hold a stop that has no limit, and the run with it.
    socket.destroy();
  }
});

test('a chamber file that does not parse stops Atrium, and the next change starts it again', async () => {
  const from = dev.lines.length;
  await writeFile(source, 'export default {');
  await printed(waiting, from);
  await writeFile(source, chamber('third'));
  await answers('200 third local 7200000');
});

test('a chamber whose package.json is broken stays watched, and so do the other chambers', async () => {
  const packageJson = join(host, 'chambers', 'notes', 'package.json');
  const good = await readFile(packageJson, 'utf8');
  let from = dev.lines.length;
  await writeFile(packageJson, '{ "name": ');
  from = await printed(waiting, from) + 1;
  // Another chamber's file still starts Atrium again, which fails as before.
  await appendFile(join(host, 'chambers', 'other', 'chamber.ts'), '// changed\n');
  from = await printed(startingAgain('chamber.ts'), from) + 1;
  await printed(waiting, from);
  // The save that repairs the package.json is seen.
  await writeFile(packageJson, good);
  await answers('200 third local 7200000');
});

test('with a dependency of the host not installed, the chambers that are stay watched', async () => {
  const link = join(host, 'node_modules', 'other');
  const aside = join(host, 'node_modules', 'other-aside');
  let from = dev.lines.length;
  await rename(link, aside);
  await writeFile(source, chamber('fourth'));
  from = await printed(/^atrium: dependency other is not installed in /, from) + 1;
  from = await printed(waiting, from) + 1;
  await writeFile(source, chamber('fifth'));
  from = await printed(startingAgain('chamber.ts'), from) + 1;
  await printed(waiting, from);
  await rename(aside, link);
  await writeFile(source, chamber('sixth'));
  await answers('200 sixth local 7200000');
});

test('the host\'s package.json taken away stops Atrium, and put back starts it again', async () => {
  const packageJson = join(host, 'package.json');
  const good = await readFile(packageJson, 'utf8');
  let from = dev.lines.length;
  await rm(packageJson);
  from = await printed(/^atrium: .* has no package\.json: run atrium in a host's folder$/, from) + 1;
  await printed(waiting, from);
  await writeFile(packageJson, good);
  await printed(startingAgain('package.json'), from);
  await answers('200 sixth local 7200000');
});

test('a change to Atrium\'s own source starts Atrium again', async () => {
  // The Atrium that runs here is the host's copy.
  const from = dev.lines.length;
  await appendFile(join(host, 'atrium', 'src', 'api.ts'), '// changed\n');
  const at = await printed(startingAgain('api.ts'), from);
  await printed(/^listening on \S+ port \d+$/, at);
  await answers('200 sixth local 7200000');
});

test('a change under node_modules or .git, a .DS_Store, beside the host\'s package.json or in Atrium outside its source starts nothing again', async () => {
  const from = dev.lines.length;
  // What the Finder writes on opening a chamber's folder.
  await writeFile(join(host, 'chambers', 'notes', '.DS_Store'), 'x');
  await mkdir(join(host, 'chambers', 'notes', '.git'), { recursive: true });
  await writeFile(join(host, 'chambers', 'notes', '.git', 'index'), 'x');
  await writeFile(join(host, 'chambers', 'notes', 'node_modules', 'touched'), 'x');
  await writeFile(join(host, 'beside.txt'), 'x');
  await writeFile(join(host, 'atrium', 'README.md'), 'x');
  await pause(1000);
  // A late event of the test before may still start Atrium again; nothing may
  // name these five files.
  assert.deepEqual(dev.lines.slice(from).filter((line) => /node_modules|\.git|\.DS_Store|beside\.txt|README\.md/.test(line)), []);
  assert.equal(isIgnored(join('chambers', 'notes', 'node_modules', 'ms', 'index.js')), true);
  assert.equal(isIgnored(join('chambers', 'notes', '.git', 'index')), true);
  assert.equal(isIgnored(join('chambers', 'notes', '.DS_Store')), true);
  assert.equal(isIgnored(join('chambers', 'notes', 'chamber.ts')), false);
});

test('stopped with a signal, atrium dev stops the chambers and exits 0', async () => {
  const marker = join(host, 'data', 'notes', 'stopped');
  for (const signal of ['SIGTERM', 'SIGINT', 'SIGHUP'] as const) {
    await answers('200 sixth local 7200000');
    await rm(marker, { force: true });
    dev.child.kill(signal);
    assert.equal(await dev.exit, 0, signal);
    assert.equal(await readFile(marker, 'utf8'), 'sixth', signal);
    dev = startDev();
  }
});

test('a signal while a change is replacing the chambers lets their stop finish, and starts nothing', async () => {
  const data = join(host, 'data', 'notes');
  await answers('200 sixth local 7200000');
  await writeFile(source, chamber('slow', 1500));
  await answers('200 slow local 7200000');
  await rm(join(data, 'stopping'), { force: true });
  await rm(join(data, 'stopped'), { force: true });
  const from = dev.lines.length;
  // This change stops the slow chamber, whose stop takes a second and a half.
  await writeFile(source, chamber('next'));
  await exists(join(data, 'stopping'));
  dev.child.kill('SIGTERM');
  assert.equal(await dev.exit, 0);
  assert.equal(await readFile(join(data, 'stopped'), 'utf8'), 'slow');
  assert.deepEqual(dev.lines.slice(from).filter((line) => /^listening|^atrium: stopped before/.test(line)), []);
});

test('a second signal ends a stop that hangs, and atrium dev exits 1', async () => {
  const data = join(host, 'data', 'notes');
  await writeFile(source, chamber('hanging', 5000));
  dev = startDev();
  await answers('200 hanging local 7200000');
  await rm(join(data, 'stopping'), { force: true });
  await rm(join(data, 'stopped'), { force: true });
  dev.child.kill('SIGTERM');
  await exists(join(data, 'stopping'));
  dev.child.kill('SIGINT');
  assert.equal(await dev.exit, 1);
  assert.equal(existsSync(join(data, 'stopped')), false);
  assert.ok(dev.lines.includes('atrium: stopped before every chamber had stopped'));
});

test('a second signal after one held back during a change ends the stop at once, and atrium dev exits 1', async () => {
  const data = join(host, 'data', 'notes');
  dev = startDev();
  await answers('200 hanging local 7200000');
  await rm(join(data, 'stopping'), { force: true });
  await rm(join(data, 'stopped'), { force: true });
  // This change stops the hanging chamber, whose stop takes five seconds.
  await writeFile(source, chamber('last'));
  await exists(join(data, 'stopping'));
  dev.child.kill('SIGTERM');
  await pause(200);
  assert.equal(dev.child.exitCode, null);
  dev.child.kill('SIGINT');
  assert.equal(await dev.exit, 1);
  assert.equal(existsSync(join(data, 'stopped')), false);
  assert.ok(dev.lines.includes('atrium: stopped before every chamber had stopped'));
});

test('started in a host whose package.json does not parse, atrium dev waits for the save that repairs it', async () => {
  const packageJson = join(host, 'package.json');
  const good = await readFile(packageJson, 'utf8');
  await writeFile(packageJson, '{ "name": ');
  dev = startDev();
  await printed(waiting, 0);
  await writeFile(packageJson, good);
  await answers('200 last local 7200000');
  dev.child.kill('SIGTERM');
  assert.equal(await dev.exit, 0);
});

test('typed in a folder that is no host, atrium dev says so in one line', async () => {
  const empty = await realpath(await mkdtemp(join(tmpdir(), 'atrium-no-host-')));
  const result = spawnSync(commandIn(host), ['dev'], { cwd: empty, env, encoding: 'utf8' });
  await rm(empty, { recursive: true });
  assert.equal(result.status, 1);
  assert.equal(result.stdout, '');
  assert.equal(result.stderr, `atrium: ${empty} has no package.json: run atrium in a host's folder\n`);
});

test('with no ATRIUM_PORT, atrium dev takes a free port and keeps it when a change starts Atrium again', async () => {
  const { ATRIUM_PORT: _unset, ...noPort } = env;
  dev = startDev(noPort);
  await answers('200 last local 7200000');
  const first = port();
  const from = dev.lines.length;
  await writeFile(source, chamber('same port'));
  await answers('200 same port local 7200000');
  await printed(/^listening on \S+ port \d+$/, from);
  assert.equal(port(), first);
  assert.notEqual(first, 80);
  dev.child.kill('SIGTERM');
  assert.equal(await dev.exit, 0);
});

test('the port of atrium dev is ATRIUM_PORT when that is set, and otherwise one the system gives', async () => {
  assert.equal(devEnv({}, 51234).ATRIUM_PORT, '51234');
  assert.equal(devEnv({ ATRIUM_PORT: '8443' }, 51234).ATRIUM_PORT, '8443');
  // Under atrium dev a stop waits one second for open responses, unless told otherwise.
  assert.equal(devEnv({}, 51234).ATRIUM_STOP_WAIT, '1');
  assert.equal(devEnv({ ATRIUM_STOP_WAIT: '30' }, 51234).ATRIUM_STOP_WAIT, '30');
  // Empty, or only spaces for the wait, is unset to the command, and so here.
  assert.equal(devEnv({ ATRIUM_PORT: '' }, 51234).ATRIUM_PORT, '51234');
  assert.equal(devEnv({ ATRIUM_STOP_WAIT: '' }, 51234).ATRIUM_STOP_WAIT, '1');
  assert.equal(devEnv({ ATRIUM_STOP_WAIT: ' ' }, 51234).ATRIUM_STOP_WAIT, '1');
  assert.equal(devEnv({ ATRIUM_STOP_WAIT: '0' }, 51234).ATRIUM_STOP_WAIT, '0');
  const port = await freePort();
  assert.ok(Number.isInteger(port) && port > 0 && port < 65536);
});

test('an argument the command does not know stops it with a line saying so', () => {
  const result = spawnSync(commandIn(host), ['serve'], { cwd: host, env, encoding: 'utf8' });
  assert.equal(result.status, 1);
  assert.equal(result.stderr, "atrium: unknown arguments: serve. Run atrium, or atrium dev, in a host's folder.\n");
});
