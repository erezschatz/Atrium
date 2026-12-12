import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { readdir, readFile, realpath, rm } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { findChambers, mountChambers } from './chambers.ts';
import { makeHost, removeHosts } from './test-host.ts';

const atriumRoot = join(import.meta.dirname, '..');

// Each fixture chamber exports the `ms` function it was given, so the tests can
// tell whether two chambers share one copy of a package.
const chamberUsingMs = (name: string): string => `import ms from 'ms';
type Answer = { name: string; oneHour: number; ms: typeof ms; fetch: () => Response };
const answer: Answer = { name: '${name}', oneHour: ms('1h'), ms, fetch: () => new Response('${name}') };
export default answer;
`;

type Answer = { name: string; oneHour: number; ms: unknown };

const plain = 'export default { loaded: true, fetch: () => new Response() };\n';

after(removeHosts);

let one: string;
let three: string;

before(async () => {
  one = await makeHost(
    [{ name: 'chamber-a', dependencies: { ms: '2.1.3' }, source: chamberUsingMs('chamber-a') }],
    { 'left-pad': '1.3.0' },
  );
  three = await makeHost([
    { name: 'chamber-a', dependencies: { ms: '2.1.3' }, source: chamberUsingMs('chamber-a') },
    { name: 'chamber-b', dependencies: { ms: '2.1.3' }, source: chamberUsingMs('chamber-b') },
    { name: 'chamber-c', dependencies: { ms: '3.0.0-canary.1' }, source: chamberUsingMs('chamber-c') },
  ]);
});

test('a TypeScript chamber runs in this process with a package only it declares', async () => {
  const [chamber, ...rest] = await mountChambers(one);
  assert.equal(rest.length, 0);
  assert.equal(chamber.name, 'chamber-a');
  assert.equal(chamber.dir, await realpath(join(one, 'chambers', 'chamber-a')));
  assert.equal(chamber.entry, join(chamber.dir, 'chamber.ts'));
  assert.equal((chamber.module as Answer).oneHour, 3_600_000);
});

test('a dependency without an atrium field is not a chamber, nor is Atrium', async () => {
  assert.deepEqual(await findChambers(one), ['chamber-a']);
});

test('Atrium and the chamber share the host\'s one lockfile, and Atrium names none of the chamber\'s packages', async () => {
  assert.deepEqual((await readdir(one)).filter((file) => file.endsWith('.yaml')).sort(), [
    'pnpm-lock.yaml',
    'pnpm-workspace.yaml',
  ]);
  for (const member of ['atrium', join('chambers', 'chamber-a')]) {
    const files = await readdir(join(one, member));
    assert.equal(files.includes('pnpm-lock.yaml'), false, `${member} has a lockfile of its own`);
  }
  const lock = await readFile(join(one, 'pnpm-lock.yaml'), 'utf8');
  const importers = lock.slice(lock.indexOf('importers:'), lock.indexOf('\npackages:'));
  const sections = importers.split(/\n(?=  \S)/);
  const importer = (name: string): string => {
    const section = sections.find((part) => part.startsWith(`  ${name}:`));
    assert.ok(section, `the lockfile has an importer for ${name}`);
    return section;
  };
  assert.match(importer('.'), /atrium:\n\s+specifier: workspace:\*/);
  assert.match(importer('chambers/chamber-a'), /\bms:/);
  assert.doesNotMatch(importer('atrium'), /\bms:/);

  const atrium = JSON.parse(await readFile(join(atriumRoot, 'package.json'), 'utf8'));
  const named = { ...atrium.dependencies, ...atrium.devDependencies };
  assert.equal('ms' in named, false);
  assert.equal('chamber-a' in named, false);
  assert.throws(() => createRequire(join(atriumRoot, 'package.json')).resolve('ms'));
});

test('chambers that declare the same version share one copy; another version is a second copy', async () => {
  const chambers = await mountChambers(three);
  assert.deepEqual(chambers.map((chamber) => chamber.name), ['chamber-a', 'chamber-b', 'chamber-c']);
  const [a, b, c] = chambers.map((chamber) => chamber.module as Answer);
  assert.equal(a.ms, b.ms);
  assert.notEqual(a.ms, c.ms);
  const copies = (await readdir(join(three, 'node_modules', '.pnpm'))).filter((dir) => dir.startsWith('ms@'));
  assert.deepEqual(copies.sort(), ['ms@2.1.3', 'ms@3.0.0-canary.1']);
});

test('a chamber is mounted whichever form its exports take for an import', async () => {
  const host = await makeHost([
    { name: 'as-string', dependencies: {}, source: plain },
    { name: 'as-dot', dependencies: {}, source: plain, exports: { '.': './chamber.ts' } },
    { name: 'as-import', dependencies: {}, source: plain, exports: { import: './chamber.ts' } },
    { name: 'as-dot-import', dependencies: {}, source: plain, exports: { '.': { import: './chamber.ts' } } },
    { name: 'as-default', dependencies: {}, source: plain, exports: { default: './chamber.ts' } },
  ]);
  const chambers = await mountChambers(host);
  assert.deepEqual(chambers.map((chamber) => chamber.name).sort(), [
    'as-default', 'as-dot', 'as-dot-import', 'as-import', 'as-string',
  ]);
  for (const chamber of chambers) assert.equal((chamber.module as { loaded: boolean }).loaded, true);
});

test('only an object in the atrium field marks a chamber', async () => {
  const host = await makeHost([
    { name: 'marked', dependencies: {}, source: plain, atrium: { future: 'settings' } },
    { name: 'array', dependencies: {}, source: plain, atrium: [] },
    { name: 'null', dependencies: {}, source: plain, atrium: null },
    { name: 'text', dependencies: {}, source: plain, atrium: 'yes' },
    { name: 'unmarked', dependencies: {}, source: plain, atrium: undefined },
  ]);
  assert.deepEqual(await findChambers(host), ['marked']);
});

test('a chamber that fails to load is named in the error, with its cause', async () => {
  const host = await makeHost([
    { name: 'chamber-broken', dependencies: {}, source: "throw new Error('boom');\n" },
  ]);
  await assert.rejects(mountChambers(host), (error: Error) => {
    assert.match(error.message, /^chamber chamber-broken \(.+\) could not be loaded$/);
    assert.equal((error.cause as Error).message, 'boom');
    return true;
  });
});

test('a chamber is given its fetch, bound to its default export', async () => {
  const host = await makeHost([{
    name: 'bound',
    dependencies: {},
    source: `export default {
  greeting: 'hello from bound',
  fetch(request: Request): Response { return new Response(this.greeting + ' ' + new URL(request.url).pathname); },
};
`,
  }]);
  const [chamber] = await mountChambers(host);
  const response = await chamber.fetch(new Request('http://bound.test/path'), { user: { name: 'local' } });
  assert.equal(await response.text(), 'hello from bound /path');
});

test('a chamber whose default export has no fetch is named in the error', async () => {
  const sources = {
    'no-fetch': 'export default { loaded: true };\n',
    'no-default': 'export const fetch = () => new Response();\n',
    'fetch-not-function': "export default { fetch: 'yes' };\n",
  };
  for (const [name, source] of Object.entries(sources)) {
    const host = await makeHost([{ name, dependencies: {}, source }]);
    await assert.rejects(
      mountChambers(host),
      new RegExp(`^Error: chamber ${name} \\(.+\\) has no fetch: its default export must be \\{ fetch\\(request\\) \\}$`),
    );
  }
});

test('a chamber with no exports is named in the error', async () => {
  const host = await makeHost([
    { name: 'no-exports', dependencies: {}, source: plain, exports: undefined },
  ]);
  await assert.rejects(mountChambers(host), /^Error: chamber no-exports \(.+\) exports no module/);
});

test('a host whose dependencies are not installed names the missing one', async () => {
  const host = await makeHost([{ name: 'chamber-a', dependencies: {}, source: plain }]);
  await rm(join(host, 'node_modules', 'chamber-a'));
  await assert.rejects(
    findChambers(host),
    new Error(`dependency chamber-a is not installed in ${host}: run pnpm install`),
  );
});

test('a folder with no package.json is not taken for a host', async () => {
  const folder = join(await makeHost([]), 'atrium', 'src');
  await assert.rejects(
    findChambers(folder),
    new Error(`${folder} has no package.json: run atrium in a host's folder`),
  );
});
