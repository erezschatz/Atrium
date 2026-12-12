import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { realpath, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { makeHost, removeHosts } from '../src/test-host.ts';

after(removeHosts);

// The command as a host runs it: the bin pnpm installed for the host's copy of
// Atrium, not this repository's file.
const run = (host: string) =>
  spawnSync(join(host, 'node_modules', '.bin', 'atrium'), [], { cwd: host, encoding: 'utf8' });

test('run in a host, the installed command mounts each chamber the host declares', async () => {
  const host = await makeHost([
    { name: 'chamber-a', dependencies: {}, source: 'export default {};\n' },
    { name: 'chamber-b', dependencies: {}, source: 'export default {};\n' },
  ]);
  const result = run(host);
  assert.equal(result.status, 0, result.stderr);
  const a = await realpath(join(host, 'chambers', 'chamber-a'));
  const b = await realpath(join(host, 'chambers', 'chamber-b'));
  assert.equal(result.stdout, `mounted chamber-a from ${a}\nmounted chamber-b from ${b}\n`);
});

test('run in a host with no chambers, the command says so', async () => {
  const result = run(await makeHost([]));
  assert.equal(result.status, 0, result.stderr);
  assert.equal(result.stdout, 'No chambers: no dependency of this folder has an "atrium" field.\n');
});

test('run in a host with a dependency not installed, the command says which and fails', async () => {
  const host = await makeHost([{ name: 'chamber-a', dependencies: {}, source: 'export default {};\n' }]);
  await rm(join(host, 'node_modules', 'chamber-a'));
  const result = run(host);
  assert.equal(result.status, 1);
  assert.equal(result.stdout, '');
  // The command runs with the host as its working folder, which it sees by its real path.
  const where = await realpath(host);
  assert.equal(result.stderr, `atrium: dependency chamber-a is not installed in ${where}: run pnpm install\n`);
});
