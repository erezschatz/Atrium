import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn, spawnSync, type ChildProcess } from 'node:child_process';
import { existsSync } from 'node:fs';
import { request } from 'node:http';
import { connect } from 'node:net';
import { readFile, realpath, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { stripVTControlCharacters } from 'node:util';
import { makeHost, removeHosts } from '../src/test-host.ts';

const started: ChildProcess[] = [];

after(async () => {
  for (const child of started) child.kill();
  await removeHosts();
});

// The command as a host runs it: the bin pnpm installed for the host's copy of
// Atrium, not this repository's file.
const commandIn = (host: string): string => join(host, 'node_modules', '.bin', 'atrium');
const env = { ...process.env, ATRIUM_DOMAIN: 'test.local', ATRIUM_PORT: '0' };
// These tests are of the command, not of the login, so they start it as `atrium
// dev` does; the login's own test below starts it plain.

// Starts the command and collects what it prints until it says it is listening.
const startIn = (host: string, more: NodeJS.ProcessEnv = {}, args = ['--stand-in']): Promise<{ child: ChildProcess; lines: string[]; port: number }> =>
  new Promise((resolve, reject) => {
    const child = spawn(commandIn(host), args, { cwd: host, env: { ...env, ...more } });
    started.push(child);
    const lines: string[] = [];
    let pending = '';
    child.stdout.setEncoding('utf8');
    child.stdout.on('data', (chunk: string) => {
      pending += chunk;
      const complete = pending.split('\n');
      pending = complete.pop() ?? '';
      for (const line of complete) {
        lines.push(line);
        const listening = /^listening on \S+ port (\d+)$/.exec(line);
        if (listening) resolve({ child, lines, port: Number(listening[1]) });
      }
    });
    child.on('exit', (code) => reject(new Error(`atrium exited with ${code} before listening: ${lines.join('\n')}`)));
  });

const get = (port: number, hostname: string): Promise<string> =>
  new Promise((resolve, reject) => {
    request({ host: '127.0.0.1', port, headers: { host: hostname } }, (response) => {
      let body = '';
      response.setEncoding('utf8');
      response.on('data', (chunk) => { body += chunk; });
      response.on('end', () => resolve(`${response.statusCode} ${body}`));
    }).on('error', reject).end();
  });

const answering = (name: string): string =>
  `export default { fetch: () => new Response('${name} answering') };\n`;

test('run in a host, the installed command serves each chamber on its hostname', async () => {
  const host = await makeHost([
    { name: 'chamber-a', dependencies: {}, source: answering('chamber-a') },
    { name: 'chamber-b', dependencies: {}, source: answering('chamber-b') },
  ]);
  const { lines, port } = await startIn(host);
  const a = await realpath(join(host, 'chambers', 'chamber-a'));
  const b = await realpath(join(host, 'chambers', 'chamber-b'));
  assert.deepEqual(lines, [
    `mounted chamber-a from ${a} at http://chamber-a.test.local:${port}/`,
    `mounted chamber-b from ${b} at http://chamber-b.test.local:${port}/`,
    `listening on 127.0.0.1 port ${port}`,
  ]);
  assert.equal(await get(port, 'chamber-a.test.local'), '200 chamber-a answering');
  assert.equal(await get(port, 'chamber-b.test.local'), '200 chamber-b answering');
  assert.equal(await get(port, 'chamber-c.test.local'), '404 No chamber answers on chamber-c.test.local\n');
});

test('run plain, the command serves no chamber without a login, and does not start without a password', async () => {
  const host = await makeHost([{ name: 'chamber-a', dependencies: {}, source: answering('chamber-a') }]);
  const { port } = await startIn(host, { ATRIUM_PASS: 'secret' }, []);
  assert.equal(await get(port, 'chamber-a.test.local'), '401 Log in first: http://test.local/login?next=http%3A%2F%2Fchamber-a.test.local%2F\n');
  const without = spawnSync(commandIn(host), [], { cwd: host, env: { ...env, ATRIUM_PASS: '' }, encoding: 'utf8' });
  assert.equal(without.status, 1);
  assert.equal(without.stderr, 'atrium: ATRIUM_PASS is not set: it is the password of the login. `atrium dev` needs none\n');
});

test('run in a host with no chambers, the command says so and still listens', async () => {
  const { lines, port } = await startIn(await makeHost([]));
  assert.deepEqual(lines, [
    'No chambers: no dependency of this folder has an "atrium" field.',
    `listening on 127.0.0.1 port ${port}`,
  ]);
});

test('run in a host with a dependency not installed, the command says which and fails', async () => {
  const host = await makeHost([{ name: 'chamber-a', dependencies: {}, source: answering('chamber-a') }]);
  await rm(join(host, 'node_modules', 'chamber-a'));
  const result = spawnSync(commandIn(host), ['--stand-in'], { cwd: host, env, encoding: 'utf8' });
  assert.equal(result.status, 1);
  assert.equal(result.stdout, '');
  // The command runs with the host as its working folder, which it sees by its real path.
  const where = await realpath(host);
  assert.equal(result.stderr, `atrium: dependency chamber-a is not installed in ${where}: run pnpm install\n`);
});

test('a package.json that does not parse, the host\'s or a chamber\'s, stops the command with a line naming that file', async () => {
  const host = await makeHost([{ name: 'chamber-a', dependencies: {}, source: answering('chamber-a') }]);
  const where = await realpath(host);
  for (const file of [join(where, 'package.json'), join(where, 'chambers', 'chamber-a', 'package.json')]) {
    const good = await readFile(file, 'utf8');
    await writeFile(file, '{ "name": ');
    const result = spawnSync(commandIn(host), ['--stand-in'], { cwd: host, env, encoding: 'utf8' });
    await writeFile(file, good);
    assert.equal(result.status, 1, file);
    assert.equal(result.stdout, '', file);
    // The file, then what JSON.parse said of it, on one line.
    assert.ok(result.stderr.startsWith(`atrium: ${file} does not parse: `), result.stderr);
    assert.equal(result.stderr.split('\n').length, 2, result.stderr);
  }
});

test('a port already in use stops the command with a line saying so', async () => {
  const host = await makeHost([]);
  const { port } = await startIn(host);
  const result = spawnSync(commandIn(host), ['--stand-in'], { cwd: host, env: { ...env, ATRIUM_PORT: String(port) }, encoding: 'utf8' });
  assert.equal(result.status, 1);
  assert.match(result.stderr, new RegExp(`^atrium: listen EADDRINUSE: address already in use 127\\.0\\.0\\.1:${port}\\n`));
});

test('an ATRIUM_ADDRESS that is no address stops the command with a line naming it', async () => {
  const host = await makeHost([]);
  const result = spawnSync(commandIn(host), ['--stand-in'], { cwd: host, env: { ...env, ATRIUM_ADDRESS: 'everywhere' }, encoding: 'utf8' });
  assert.equal(result.status, 1);
  assert.equal(result.stdout, '');
  assert.equal(result.stderr, 'atrium: ATRIUM_ADDRESS is not an IP address: everywhere\n');
});

test('stopped with a signal, the command runs each chamber\'s stop and exits 0', async () => {
  const stopping = `import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';
let dir = '';
export default {
  start(atrium: { dataDir: string }) { dir = atrium.dataDir; },
  async stop() { await writeFile(join(dir, 'stopped'), 'yes'); },
  fetch: () => new Response('ok'),
};
`;
  const host = await makeHost([
    { name: 'chamber-a', dependencies: {}, source: stopping },
    { name: 'chamber-b', dependencies: {}, source: stopping },
  ]);
  // SIGHUP is what a closed terminal sends.
  for (const signal of ['SIGTERM', 'SIGINT', 'SIGHUP'] as const) {
    const { child } = await startIn(host);
    const exited = new Promise<number | null>((resolve) => child.once('exit', resolve));
    child.kill(signal);
    assert.equal(await exited, 0, signal);
    for (const name of ['chamber-a', 'chamber-b']) {
      const marker = join(host, 'data', name, 'stopped');
      assert.equal(await readFile(marker, 'utf8'), 'yes', `${signal} ${name}`);
      await rm(marker);
    }
  }
});

// Waits until a chamber has written a file, so a signal is sent at a known moment.
const written = async (path: string): Promise<void> => {
  while (!existsSync(path)) await new Promise((resolve) => setTimeout(resolve, 20));
};

// Writes a file when its start begins, one when its stop begins and one when its
// stop has finished; start takes `startMs`, and stop `stopMs` before its last file.
const slowChamber = (startMs: number, stopMs: number): string => `import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';
let dir = '';
const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
export default {
  async start(atrium: { dataDir: string }) {
    dir = atrium.dataDir;
    await writeFile(join(dir, 'starting'), 'yes');
    await wait(${startMs});
  },
  async stop() {
    await writeFile(join(dir, 'stopping'), 'yes');
    await wait(${stopMs});
    await writeFile(join(dir, 'stopped'), 'yes');
  },
  fetch: () => new Response('ok'),
};
`;

test('a signal while the chambers start is kept: once started, each is stopped and the command exits 0', async () => {
  const host = await makeHost([{ name: 'chamber-a', dependencies: {}, source: slowChamber(500, 0) }]);
  const child = spawn(commandIn(host), ['--stand-in'], { cwd: host, env });
  started.push(child);
  const exited = new Promise<number | null>((resolve) => child.once('exit', resolve));
  await written(join(host, 'data', 'chamber-a', 'starting'));
  child.kill('SIGTERM');
  assert.equal(await exited, 0);
  assert.equal(await readFile(join(host, 'data', 'chamber-a', 'stopped'), 'utf8'), 'yes');
});

test('a second signal while the chambers stop ends the command at once, saying so', async () => {
  const host = await makeHost([{ name: 'chamber-a', dependencies: {}, source: slowChamber(0, 5000) }]);
  const { child } = await startIn(host);
  let stderr = '';
  child.stderr?.setEncoding('utf8');
  child.stderr?.on('data', (chunk: string) => { stderr += chunk; });
  const exited = new Promise<number | null>((resolve) => child.once('exit', resolve));
  child.kill('SIGTERM');
  await written(join(host, 'data', 'chamber-a', 'stopping'));
  child.kill('SIGINT');
  assert.equal(await exited, 1);
  assert.equal(stderr, 'atrium: stopped before every chamber had stopped\n');
  assert.equal(existsSync(join(host, 'data', 'chamber-a', 'stopped')), false);
});


// Answers with a body that never ends, as an event stream does, and leaves a
// file when its stop runs.
const streaming = `import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';
let dir = '';
let timer: NodeJS.Timeout | undefined;
export default {
  start(atrium: { dataDir: string }) { dir = atrium.dataDir; },
  async stop() { await writeFile(join(dir, 'stopped'), 'yes'); },
  fetch: () => new Response(new ReadableStream({
    start(controller) { timer = setInterval(() => controller.enqueue(new TextEncoder().encode('tick\\n')), 50); },
    cancel() { clearInterval(timer); },
  })),
};
`;

// The command with one client reading a response that never ends, and what it
// has printed on stderr.
const withOpenResponse = async (more: NodeJS.ProcessEnv) => {
  const host = await makeHost([{ name: 'chamber-a', dependencies: {}, source: streaming }]);
  const { child, port } = await startIn(host, more);
  const printed = { stderr: '' };
  child.stderr?.setEncoding('utf8');
  child.stderr?.on('data', (chunk: string) => { printed.stderr += chunk; });
  const socket = connect(port, '127.0.0.1');
  let received = '';
  socket.setEncoding('utf8');
  socket.on('data', (chunk: string) => { received += chunk; });
  socket.on('error', () => {});
  socket.write('GET / HTTP/1.1\r\nHost: chamber-a.test.local\r\n\r\n');
  while (!received.includes('tick')) await new Promise((resolve) => setTimeout(resolve, 20));
  const exited = new Promise<number | null>((resolve) => child.once('exit', resolve));
  return { child, exited, printed, socket, marker: join(host, 'data', 'chamber-a', 'stopped') };
};

test('with no ATRIUM_STOP_WAIT, a response that never ends holds the stop until a second signal', async () => {
  const { child, exited, printed, socket, marker } = await withOpenResponse({});
  try {
    child.kill('SIGTERM');
    const sooner = await Promise.race([exited, new Promise((resolve) => setTimeout(() => resolve('still stopping'), 1500))]);
    assert.equal(sooner, 'still stopping');
    assert.equal(existsSync(marker), false);
    child.kill('SIGTERM');
    assert.equal(await exited, 1);
    assert.equal(printed.stderr, 'atrium: stopped before every chamber had stopped\n');
  } finally {
    socket.destroy();
  }
});

test('with ATRIUM_STOP_WAIT, the command cuts a response that never ends after that long, stops the chambers and exits 0', async () => {
  const { child, exited, printed, socket, marker } = await withOpenResponse({ ATRIUM_STOP_WAIT: '0.5' });
  try {
    child.kill('SIGTERM');
    assert.equal(await exited, 0);
    assert.equal(await readFile(marker, 'utf8'), 'yes');
    assert.match(printed.stderr, /^atrium: 1 request\(s\) not answered after 0\.5 s; their connections are cut\n/);
  } finally {
    socket.destroy();
  }
});

// What the command printed on stderr, its colour codes taken out: with colour
// on, as FORCE_COLOR or a terminal may turn it on, Node greys the folder part of
// each path in a stack, and the code it puts there splits the path.
const stderrOf = (child: ChildProcess): { text: string } => {
  const printed = { text: '' };
  let raw = '';
  child.stderr?.setEncoding('utf8');
  child.stderr?.on('data', (chunk: string) => {
    raw += chunk;
    printed.text = stripVTControlCharacters(raw);
  });
  return printed;
};

const until = async (holds: () => boolean): Promise<void> => {
  while (!holds()) await new Promise((resolve) => setTimeout(resolve, 20));
};

// Leaves a file when its stop runs, as chamber-b below does too. It sets a timer
// while its module loads, one in its start and one in its fetch; a request for
// /import, /start or /fetch makes that one throw, once, and /reject makes the
// start's leave a promise rejected. Each fails outside any call Atrium made, so
// nothing of Atrium's is there to catch it.
const stopMarker = `import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';
let dir = '';
`;
const failingInATimer = `${stopMarker}let armed = '';
const failing = (where: string) => (): void => {
  if (armed !== where) return;
  armed = '';
  if (where === '/reject') void Promise.reject(new Error('rejected, nothing handling it'));
  else throw new Error('thrown in a timer set in ' + where);
};
const timers = [setInterval(failing('/import'), 20)];
export default {
  start(atrium: { dataDir: string }) {
    dir = atrium.dataDir;
    timers.push(setInterval(failing('/start'), 20), setInterval(failing('/reject'), 20));
  },
  async stop() {
    for (const timer of timers) clearInterval(timer);
    await writeFile(join(dir, 'stopped'), 'yes');
  },
  fetch(request: Request) {
    armed = new URL(request.url).pathname;
    if (armed === '/fetch') setTimeout(failing('/fetch'), 20);
    return new Response('armed');
  },
};
`;
const leavingAMarker = `${stopMarker}export default {
  start(atrium: { dataDir: string }) { dir = atrium.dataDir; },
  async stop() { await writeFile(join(dir, 'stopped'), 'yes'); },
  fetch: () => new Response('chamber-b answering'),
};
`;
const twoChambers = () => makeHost([
  { name: 'chamber-a', dependencies: {}, source: failingInATimer },
  { name: 'chamber-b', dependencies: {}, source: leavingAMarker },
]);

const outsideFetch = 'chamber chamber-a failed outside fetch:';
for (const [path, line, error] of [
  ['/import', `${outsideFetch} an uncaught exception`, 'Error: thrown in a timer set in /import'],
  ['/start', `${outsideFetch} an uncaught exception`, 'Error: thrown in a timer set in /start'],
  ['/fetch', `${outsideFetch} an uncaught exception`, 'Error: thrown in a timer set in /fetch'],
  ['/reject', `${outsideFetch} a rejected promise that nothing handles`, 'Error: rejected, nothing handling it'],
]) {
  test(`a chamber failing outside fetch (${path}) is printed under its name with the error's stack, and both chambers go on answering`, async () => {
    const host = await twoChambers();
    const { child, port } = await startIn(host);
    const printed = stderrOf(child);
    const exited = new Promise<number | null>((resolve) => child.once('exit', resolve));
    await new Promise<void>((resolve, reject) => {
      request({ host: '127.0.0.1', port, path, headers: { host: 'chamber-a.test.local' } }, (response) => {
        response.resume();
        response.on('end', resolve);
      }).on('error', reject).end();
    });
    await until(() => printed.text.includes('    at '));
    // The line, the error itself, and a stack that leads into the chamber's file.
    const source = join(await realpath(join(host, 'chambers', 'chamber-a')), 'chamber.ts');
    assert.ok(printed.text.startsWith(`${line} ${error}\n    at `), printed.text);
    assert.ok(printed.text.includes(source), printed.text);
    assert.equal(await get(port, 'chamber-a.test.local'), '200 armed');
    assert.equal(await get(port, 'chamber-b.test.local'), '200 chamber-b answering');
    // Still one Atrium: a signal stops both chambers and it exits 0.
    child.kill('SIGTERM');
    assert.equal(await exited, 0);
    for (const name of ['chamber-a', 'chamber-b']) {
      assert.equal(await readFile(join(host, 'data', name, 'stopped'), 'utf8'), 'yes', name);
    }
  });
}

// An error of Atrium's own cannot be had from a chamber, whose code always runs
// under its name. This module is loaded into the command's process before the
// command (node --import), so what it sets going belongs to no chamber.
const failingOutsideAnyChamber = `process.on('SIGUSR2', () => {
  if (process.env.FAULT === 'reject') void Promise.reject(new Error('rejected in no chamber'));
  else throw new Error('thrown in no chamber');
});
`;

for (const [fault, line] of [
  ['throw', 'atrium: an uncaught exception outside any chamber; stopping every chamber and ending Error: thrown in no chamber'],
  ['reject', 'atrium: a rejected promise that nothing handles outside any chamber; stopping every chamber and ending Error: rejected in no chamber'],
]) {
  test(`an error outside any chamber (${fault}) is printed with its stack, each chamber's stop runs and the command exits 1`, async () => {
    const host = await twoChambers();
    const preload = join(host, 'outside.mjs');
    await writeFile(preload, failingOutsideAnyChamber);
    const { child, port } = await startIn(host, {
      NODE_OPTIONS: `${process.env.NODE_OPTIONS ?? ''} --import=${preload}`.trim(),
      FAULT: fault,
    });
    const printed = stderrOf(child);
    const exited = new Promise<number | null>((resolve) => child.once('exit', resolve));
    assert.equal(await get(port, 'chamber-b.test.local'), '200 chamber-b answering');
    child.kill('SIGUSR2');
    assert.equal(await exited, 1);
    assert.ok(printed.text.startsWith(`${line}\n    at `), printed.text);
    assert.ok(printed.text.includes(preload), printed.text);
    for (const name of ['chamber-a', 'chamber-b']) {
      assert.equal(await readFile(join(host, 'data', name, 'stopped'), 'utf8'), 'yes', name);
    }
  });
}
