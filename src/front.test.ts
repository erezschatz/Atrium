import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { symlink, writeFile } from 'node:fs/promises';
import { request } from 'node:http';
import { join } from 'node:path';
import { mountChambers } from './chambers.ts';
import { startAtrium, type RunningAtrium } from './serve.ts';
import { makeHost, removeHosts, type FixtureChamber } from './test-host.ts';

// The front of `site`, a chamber with no module, and of `mixed`, which has
// handlers of its own and hands Atrium the rest. `ms` is declared by the chamber
// alone; the enum is TypeScript that has to be compiled, not only stripped.
const app = `import ms from 'ms';
import { greeting } from './words.ts';
import { rule } from '../shared/rule.ts';
enum Size { Small = 3 }
const later = await import('./later.ts');
export const said: string = [greeting, ms('2h'), rule, Size.Small, later.word].join(' ');
`;

const front = {
  'front/index.html': '<!doctype html><script type="module" src="/app.ts"></script>\n',
  'front/app.ts': app,
  'front/words.ts': "export const greeting: string = 'hello';\n",
  'front/later.ts': "export const word: string = 'later';\n",
  'front/style.css': 'body { color: red }\n',
  'front/a name.txt': 'spaced\n',
  'front/docs/index.html': 'the docs\n',
  'front/.env': 'SECRET=1\n',
  'front/undeclared.ts': "import x from 'never-declared';\nconsole.log(x);\n",
  'front/broken.ts': 'const a: = 3;\n',
  'front/lib/kept.ts': "export const at: string = 'first';\n",
  'front/lib/other.ts': "export const at: string = 'other';\n",
  'shared/rule.ts': "export const rule: string = 'shared';\n",
};

const chambers: FixtureChamber[] = [
  { name: 'site', dependencies: { ms: '2.1.3' }, atrium: { front: './front' }, files: front },
  {
    name: 'mixed',
    dependencies: { ms: '2.1.3' },
    atrium: { front: 'front' },
    files: front,
    source: `import type { Atrium, Chamber } from 'atrium';
let front: Atrium['front'];
export default {
  start(atrium) { front = atrium.front; },
  fetch: (request) => new URL(request.url).pathname.startsWith('/api/') ? new Response('from the handler') : front!(request),
} satisfies Chamber;
`,
  },
  {
    name: 'without',
    dependencies: {},
    source: `let given = true;
export default {
  start(atrium: object) { given = 'front' in atrium; },
  fetch: () => new Response(String(given)),
};
`,
  },
];

let host: string;
let atrium: RunningAtrium;

before(async () => {
  host = await makeHost(chambers);
  atrium = await startAtrium(host, { domain: 'test.local', port: 0, login: 'stand-in' });
});

after(async () => {
  await atrium?.close();
  await removeHosts();
});

type Answer = { status: number; type: string | undefined; body: string };

// Over node:http, which sends the path as it is written, `..` and all.
const ask = (chamber: string, path: string, accept = '*/*', method = 'GET'): Promise<Answer> =>
  new Promise((resolve, reject) => {
    request({ host: '127.0.0.1', port: atrium.port, path, method, headers: { host: `${chamber}.test.local`, accept } }, (response) => {
      let body = '';
      response.setEncoding('utf8');
      response.on('data', (chunk) => { body += chunk; });
      response.on('end', () => resolve({ status: response.statusCode ?? 0, type: response.headers['content-type'], body }));
    }).on('error', reject).end();
  });

const page = 'text/html,application/xhtml+xml,*/*;q=0.8';

for (const chamber of ['site', 'mixed']) {
  test(`the TypeScript front of ${chamber} reaches the browser as one JavaScript module that runs`, async () => {
    const answer = await ask(chamber, '/app.ts');
    assert.equal(answer.status, 200);
    assert.equal(answer.type, 'text/javascript; charset=utf-8');
    // Run as a browser would, with nothing but the answer: from a data URL no
    // import of a package or of another file could be resolved.
    const module = await import(`data:text/javascript,${encodeURIComponent(answer.body)}`);
    assert.equal(module.said, 'hello 7200000 shared 3 later');
  });

  test(`the static files of ${chamber} are served, and its index page for any other page`, async () => {
    const index = { status: 200, type: 'text/html; charset=utf-8', body: front['front/index.html'] };
    assert.deepEqual(await ask(chamber, '/', page), index);
    assert.deepEqual(await ask(chamber, '/'), index);
    assert.deepEqual(await ask(chamber, '/fighters/12?tab=1', page), index);
    assert.deepEqual(await ask(chamber, '/style.css'), { status: 200, type: 'text/css; charset=utf-8', body: 'body { color: red }\n' });
    assert.deepEqual(await ask(chamber, '/a%20name.txt'), { status: 200, type: 'text/plain; charset=utf-8', body: 'spaced\n' });
    assert.equal((await ask(chamber, '/docs/', page)).body, 'the docs\n');
    // What is not a page is said to be missing, not answered with one.
    assert.equal((await ask(chamber, '/gone.js')).status, 404);
    assert.equal((await ask(chamber, '/docs')).status, 404);
  });
}

test('a chamber with handlers of its own answers before its front does', async () => {
  assert.equal((await ask('mixed', '/api/x')).body, 'from the handler');
});

test('a chamber that names no front is given none', async () => {
  assert.equal((await ask('without', '/')).body, 'false');
});

test('nothing outside the front and nothing hidden in it is served', async () => {
  for (const path of ['/../package.json', '/%2e%2e/package.json', '/..%2fpackage.json', '/..%5cpackage.json', '/docs/..%2f..%2fpackage.json', '/.env', '/%2eenv', '/%00', '/%zz']) {
    assert.equal((await ask('site', path)).status, 404, path);
  }
});

test('a front is only read: another method is refused, and HEAD has no body', async () => {
  assert.equal((await ask('site', '/', page, 'POST')).status, 405);
  assert.deepEqual(await ask('site', '/style.css', '*/*', 'HEAD'), { status: 200, type: 'text/css; charset=utf-8', body: '' });
});

test('a front that does not bundle is a 500, logged with the file and the reason, and tried again once mended', async (t) => {
  const logged = t.mock.method(console, 'error', () => {});
  assert.equal((await ask('site', '/undeclared.ts')).status, 500);
  assert.equal((await ask('site', '/broken.ts')).status, 500);
  const [undeclared, broken] = logged.mock.calls.map((call) => call.arguments.map(String).join(' '));
  assert.match(undeclared, /chamber site failed on GET site\.test\.local\/undeclared\.ts[^]*'never-declared' in front\/undeclared\.ts/);
  assert.match(broken, /chamber site failed on GET site\.test\.local\/broken\.ts[^]*front\/broken\.ts:1:10/);
  await writeFile(join(host, 'chambers', 'site', 'front', 'broken.ts'), 'export const a: number = 3;\n');
  assert.equal((await ask('site', '/broken.ts')).status, 200);
});

test('a file has one bundle, however many ask for it at once and however they spell its name', async () => {
  const answers = await Promise.all(Array.from({ length: 10 }, () => ask('site', '/lib/kept.ts')));
  for (const answer of answers) assert.deepEqual(answer, answers[0]);
  assert.match(answers[0].body, /first/);
  // A bundle made from here on would say `second`.
  await writeFile(join(host, 'chambers', 'site', 'front', 'lib', 'kept.ts'), "export const at: string = 'second';\n");
  assert.deepEqual(await ask('site', '/lib/kept.ts'), answers[0]);
  for (const path of ['/lib/KEPT.ts', '/lib/kept.TS', '/Lib/kept.ts']) {
    const answer = await ask('site', path);
    // Only a disk that tells the spellings apart has no such file.
    if (answer.status !== 404) assert.deepEqual(answer, answers[0], path);
  }
  assert.match((await ask('site', '/lib/other.ts')).body, /other/);
});

test('a link is followed inside the front and no further', async () => {
  const folder = join(host, 'chambers', 'site', 'front');
  await symlink(join(folder, 'style.css'), join(folder, 'inside.css'));
  await symlink(join(host, 'chambers', 'site', 'package.json'), join(folder, 'outside.json'));
  await symlink(host, join(host, 'chambers', 'site', 'linked'));
  assert.equal((await ask('site', '/inside.css')).status, 200);
  assert.equal((await ask('site', '/outside.json')).status, 404);
});

test('a front that is not a folder inside the chamber stops the start with a line naming it', async () => {
  const packageJson = join(host, 'chambers', 'site', 'package.json');
  for (const named of ['.', '..', '../mixed/front', '/tmp', './linked', './gone', './front/app.ts', '', 3, null]) {
    await writeFile(packageJson, JSON.stringify({ name: 'site', type: 'module', atrium: { front: named } }));
    await assert.rejects(mountChambers(host), (error: Error) =>
      error.message.startsWith(`chamber site's "atrium.front" is ${JSON.stringify(named)}, which is not a folder inside `));
  }
});
