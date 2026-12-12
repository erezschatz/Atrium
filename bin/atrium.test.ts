import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn, spawnSync, type ChildProcess } from 'node:child_process';
import { request } from 'node:http';
import { realpath, rm } from 'node:fs/promises';
import { join } from 'node:path';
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

// Starts the command and collects what it prints until it says it is listening.
const startIn = (host: string): Promise<{ child: ChildProcess; lines: string[]; port: number }> =>
  new Promise((resolve, reject) => {
    const child = spawn(commandIn(host), [], { cwd: host, env });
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
        const listening = /^listening on port (\d+)$/.exec(line);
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
    `listening on port ${port}`,
  ]);
  assert.equal(await get(port, 'chamber-a.test.local'), '200 chamber-a answering');
  assert.equal(await get(port, 'chamber-b.test.local'), '200 chamber-b answering');
  assert.equal(await get(port, 'chamber-c.test.local'), '404 No chamber answers on chamber-c.test.local\n');
});

test('run in a host with no chambers, the command says so and still listens', async () => {
  const { lines, port } = await startIn(await makeHost([]));
  assert.deepEqual(lines, [
    'No chambers: no dependency of this folder has an "atrium" field.',
    `listening on port ${port}`,
  ]);
});

test('run in a host with a dependency not installed, the command says which and fails', async () => {
  const host = await makeHost([{ name: 'chamber-a', dependencies: {}, source: answering('chamber-a') }]);
  await rm(join(host, 'node_modules', 'chamber-a'));
  const result = spawnSync(commandIn(host), [], { cwd: host, env, encoding: 'utf8' });
  assert.equal(result.status, 1);
  assert.equal(result.stdout, '');
  // The command runs with the host as its working folder, which it sees by its real path.
  const where = await realpath(host);
  assert.equal(result.stderr, `atrium: dependency chamber-a is not installed in ${where}: run pnpm install\n`);
});

test('a port already in use stops the command with a line saying so', async () => {
  const host = await makeHost([]);
  const { port } = await startIn(host);
  const result = spawnSync(commandIn(host), [], { cwd: host, env: { ...env, ATRIUM_PORT: String(port) }, encoding: 'utf8' });
  assert.equal(result.status, 1);
  assert.match(result.stderr, new RegExp(`^atrium: listen EADDRINUSE: address already in use :::${port}\\n`));
});
