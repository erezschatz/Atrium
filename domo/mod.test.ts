import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdir, readdir, readFile, realpath, writeFile } from 'node:fs/promises';
import { request as httpRequest, type IncomingHttpHeaders } from 'node:http';
import { join } from 'node:path';
import { startAtrium, type RunningAtrium } from '../src/serve.ts';
import { makeHost, removeHosts } from '../src/test-host.ts';

// Domo as a chamber of a real host, asked over HTTP as its page asks.

let host: string;
let files: string;
let atrium: RunningAtrium;
const start = (): Promise<RunningAtrium> => startAtrium(host, { domain: 'test.local', login: 'stand-in', port: 0 });

before(async () => {
  const other = { dependencies: {}, source: "export default { fetch: () => new Response('other') };\n" };
  host = await makeHost(
    [{ name: 'notes', ...other }, { name: 'domo', dependencies: {}, source: '', folder: 'domo' }, { name: '@example/mail', ...other }],
    {},
    { hostnames: { domo: 'test.local', '@example/mail': 'post.test.local' } },
  );
  files = join(await realpath(host), 'files');
  await mkdir(join(files, 'to'), { recursive: true });
  atrium = await start();
});

after(async () => {
  await atrium.close();
  await removeHosts();
});

type Answer = { status: number; headers: IncomingHttpHeaders; text: string; json: () => any };

const ask = (path: string, method = 'GET', body?: unknown, headers: Record<string, string> = { origin: `http://test.local:${atrium.port}` }): Promise<Answer> =>
  new Promise((resolve, reject) => {
    const sent = httpRequest({
      host: '127.0.0.1', port: atrium.port, path, method, headers: { host: `test.local:${atrium.port}`, ...headers },
    }, (response) => {
      let text = '';
      response.setEncoding('utf8');
      response.on('data', (chunk) => { text += chunk; });
      response.on('end', () => resolve({ status: response.statusCode ?? 0, headers: response.headers, text, json: () => JSON.parse(text) }));
    });
    sent.on('error', reject);
    sent.end(body === undefined ? undefined : typeof body === 'string' ? body : JSON.stringify(body));
  });

test('Domo lists the other chambers, which the runtime tells every chamber alike', async () => {
  assert.deepEqual((await ask('/api/chambers')).json(), [
    { name: 'notes', hostname: 'notes.test.local' },
    { name: '@example/mail', hostname: 'post.test.local' },
  ]);
  // No file of Atrium's own knows Domo by name.
  for (const folder of ['src', 'bin']) {
    for (const name of await readdir(join(host, 'atrium', folder))) {
      if (name.endsWith('.test.ts')) continue;
      assert.doesNotMatch(await readFile(join(host, 'atrium', folder, name), 'utf8'), /domo/i, name);
    }
  }
});

test('the page is served on the bare domain, with every file it and its modules name', async () => {
  const waiting = ['/'];
  const seen = new Set<string>();
  while (waiting.length > 0) {
    const path = waiting.pop() as string;
    if (seen.has(path)) continue;
    seen.add(path);
    const answer = await ask(path);
    assert.equal(answer.status, 200, path);
    // src="/x" and href="/x" in the page, "src": "/x" in the manifest, and a module's imports.
    for (const [, named] of answer.text.matchAll(/(?:src|href|"src")(?:=|: )"(\/[\w.-]+)"/g)) waiting.push(named);
    for (const [, named] of answer.text.matchAll(/(?:from|import) "\.(\/[\w.-]+)"/g)) waiting.push(named);
  }
  const client = await readdir(join(host, 'chambers', 'domo', 'client'));
  // sw.js is asked for only by a browser that still has the old Domo's.
  assert.deepEqual([...seen].map((path) => (path === '/' ? 'index.html' : path.slice(1))).sort(), client.filter((name) => name !== 'sw.js').sort());
  assert.match(String((await ask('/')).headers['content-security-policy']), /default-src 'self'.*frame-ancestors 'none'/);
  for (const path of ['/mod.ts', '/../package.json', '/client/app.js', '/%2e%2e/mod.ts', '/nothing.js']) {
    assert.equal((await ask(path)).status, 404, path);
  }
});

test('the file manager\'s calls work on the disk, and a refusal is said', async () => {
  await writeFile(join(files, 'a.txt'), 'a');
  await writeFile(join(files, '.hidden'), '');
  const names = async (route: string): Promise<string[]> =>
    (await ask(`/api/${route}?path=${encodeURIComponent(files)}`)).json().entries.map((entry: { name: string }) => entry.name);
  assert.deepEqual(await names('files'), ['to', 'a.txt']);
  assert.deepEqual(await names('files-all'), ['to', '.hidden', 'a.txt']);

  const ok = async (route: string, body: unknown): Promise<void> => assert.deepEqual((await ask(`/api/${route}`, 'POST', body)).json(), { ok: true });
  await ok('copy', { filePath: join(files, 'a.txt'), destDir: join(files, 'to') });
  await ok('mkdir', { dirPath: files, name: 'new' });
  await ok('move', { filePath: join(files, 'a.txt'), destDir: join(files, 'new') });
  await ok('rename', { filePath: join(files, 'new', 'a.txt'), newName: 'b.txt' });
  assert.deepEqual(await readdir(join(files, 'to')), ['a.txt']);
  assert.deepEqual(await readdir(join(files, 'new')), ['b.txt']);

  const badName = await ask('/api/rename', 'POST', { filePath: join(files, 'new', 'b.txt'), newName: 'b.txt/..' });
  assert.deepEqual([badName.status, badName.json()], [400, { error: '"b.txt/.." cannot be a file\'s name' }]);
  assert.deepEqual((await ask('/api/copy', 'POST', { filePath: '/x' })).json(), { error: 'destDir is required' });
  assert.deepEqual((await ask('/api/copy', 'POST', 'not json')).json(), { error: 'Invalid JSON body' });
  assert.equal((await ask('/api/files?path=/no/such')).status, 400);
  assert.equal((await ask('/api/toString')).status, 404);
  assert.equal((await ask('/api/trash')).status, 404);
});

test('a page of another site, or of another chamber, cannot have Domo do anything', async () => {
  const wanted = { dirPath: files, name: 'planted' };
  for (const headers of [
    { origin: 'https://evil.example' }, { origin: `http://notes.test.local:${atrium.port}` }, { origin: 'null' },
    { origin: 'http://test.local:1' }, {},
  ] as Record<string, string>[]) {
    const refused = await ask('/api/mkdir', 'POST', wanted, { ...headers, 'content-type': 'text/plain' });
    assert.equal(refused.status, 403, JSON.stringify(headers));
  }
  assert.equal((await readdir(files)).includes('planted'), false);
});

test('the settings are kept in Domo\'s data folder across a restart, and a broken file is not written over', async () => {
  const fresh = (await ask('/api/config')).json();
  assert.deepEqual([fresh.apps, fresh.associations, typeof fresh.defaultAppPath], [[], {}, 'string']);
  const config = { apps: [{ id: '1', name: 'Vim', path: '/usr/bin/vim' }], associations: { '.txt': '1' }, defaultAppPath: '/usr/bin' };
  assert.equal((await ask('/api/config', 'PUT', config)).status, 200);
  await atrium.close();
  atrium = await start();
  assert.deepEqual((await ask('/api/config')).json(), config);
  for (const bad of [{}, { apps: [{}], associations: {} }, { apps: [], associations: { '.a': 1 } }, []]) {
    assert.equal((await ask('/api/config', 'PUT', bad)).status, 400, JSON.stringify(bad));
  }
  const file = join(host, 'data', 'domo', 'config.json');
  assert.deepEqual(JSON.parse(await readFile(file, 'utf8')), config);
  await writeFile(file, '{ "apps": ');
  const broken = await ask('/api/config');
  assert.equal(broken.status, 400);
  assert.match(broken.json().error, /config\.json does not hold Domo's settings/);
});
