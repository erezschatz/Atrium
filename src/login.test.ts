import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile, writeFile } from 'node:fs/promises';
import { request as httpRequest, type IncomingHttpHeaders } from 'node:http';
import { join } from 'node:path';
import { startAtrium, type RunningAtrium } from './serve.ts';
import { makeHost, removeHosts } from './test-host.ts';

// The login as a browser meets it, over HTTP, before two private chambers, one
// with a public path, and two that the host makes public.

const says = (name: string): string => `export default {
  fetch: (request: Request, { user }: { user?: { name: string } }) =>
    new Response('${name} for ' + (user?.name ?? 'nobody'), { headers: { 'set-cookie': 'own=1' } }),
};
`;

type Answer = { status: number; headers: IncomingHttpHeaders; body: string };

const login = { user: 'some<one>', password: 'correct horse' };
let host: string;
let atrium: RunningAtrium;

before(async () => {
  host = await makeHost(
    [
      { name: 'one', dependencies: {}, source: says('one'), atrium: { public: ['/manifest.json'] } },
      { name: 'two', dependencies: {}, source: says('two') },
      { name: 'open', dependencies: {}, source: says('open') },
      { name: 'blog', dependencies: {}, source: says('blog') },
    ],
    {},
    { hostnames: { blog: 'blog.example.org' }, public: ['open', 'blog'] },
  );
  atrium = await startAtrium(host, { domain: 'test.local', login, port: 0 });
});

after(async () => {
  await atrium.close();
  await removeHosts();
});

const ask = (
  hostname: string,
  path = '/',
  more: { method?: string; headers?: Record<string, string>; body?: string } = {},
): Promise<Answer> =>
  new Promise((resolve, reject) => {
    const sent = httpRequest({
      host: '127.0.0.1', port: atrium.port, path, method: more.method ?? 'GET',
      headers: { host: `${hostname}:${atrium.port}`, ...more.headers },
    }, (response) => {
      let body = '';
      response.setEncoding('utf8');
      response.on('data', (chunk) => { body += chunk; });
      response.on('end', () => resolve({ status: response.statusCode ?? 0, headers: response.headers, body }));
    });
    sent.on('error', reject);
    sent.end(more.body);
  });

const page = { accept: 'text/html,application/xhtml+xml' };
const urlOf = (hostname: string, path = '/'): string => `http://${hostname}:${atrium.port}${path}`;
const loginPath = (next: string): string => `/login?next=${encodeURIComponent(next)}`;

const logIn = (path = '/login', fields: Record<string, string> = { username: login.user, password: login.password }, headers = {}): Promise<Answer> =>
  ask('test.local', path, { method: 'POST', headers, body: new URLSearchParams(fields).toString() });

const cookieOf = (answer: Answer): string => {
  const set = answer.headers['set-cookie'] ?? [];
  assert.equal(set.length, 1);
  return set[0].split(';')[0];
};

test('a page asked for without a session is sent to the login, and served after logging in', async () => {
  const turnedAway = await ask('one.test.local', '/notes?id=1', { headers: page });
  assert.equal(turnedAway.status, 303);
  assert.equal(turnedAway.headers.location, urlOf('test.local', loginPath(urlOf('one.test.local', '/notes?id=1'))));
  assert.equal(turnedAway.headers['cache-control'], 'no-store');

  const { pathname, search } = new URL(turnedAway.headers.location);
  const form = await ask('test.local', pathname + search, { headers: page });
  assert.equal(form.status, 200);
  assert.ok(form.body.includes(`action="${pathname}${search}"`), form.body);

  const loggedIn = await logIn(pathname + search);
  assert.equal(loggedIn.status, 303);
  assert.equal(loggedIn.headers.location, urlOf('one.test.local', '/notes?id=1'));
  assert.match(
    loggedIn.headers['set-cookie']?.[0] ?? '',
    /^atrium_session=[\w-]{43}; Domain=test\.local; Path=\/; HttpOnly; SameSite=Lax; Max-Age=604800$/,
  );
  const served = await ask('one.test.local', '/notes?id=1', { headers: { ...page, cookie: cookieOf(loggedIn) } });
  assert.deepEqual([served.status, served.body], [200, 'one for some<one>']);
});

test('one login is accepted by every chamber, and each is told who it is', async () => {
  const cookie = `other=x; ${cookieOf(await logIn())}`;
  assert.equal((await ask('one.test.local', '/', { headers: { cookie } })).body, 'one for some<one>');
  assert.equal((await ask('two.test.local', '/', { headers: { cookie } })).body, 'two for some<one>');
  assert.equal((await ask('open.test.local', '/', { headers: { cookie } })).body, 'open for some<one>');
});

test('what is not a page is told 401, and a page that was posted leads back to the front', async () => {
  const script = await ask('one.test.local', '/api', { headers: { accept: '*/*' } });
  assert.equal(script.status, 401);
  assert.equal(script.headers['x-atrium-login-required'], '1');
  assert.equal(script.headers.location, undefined);
  assert.equal((await ask('one.test.local', '/api')).status, 401);
  // As Firefox sends a page that a chamber's service worker sent on.
  const sentOn = await ask('one.test.local', '/', { headers: { ...page, 'sec-fetch-mode': 'same-origin', 'sec-fetch-dest': 'empty' } });
  assert.equal(sentOn.status, 303);
  const posted = await ask('one.test.local', '/save', { method: 'POST', headers: page, body: 'x' });
  assert.equal(posted.headers.location, urlOf('test.local', loginPath(urlOf('one.test.local'))));
});

test('a session that is made up, tampered with or expired is refused', async () => {
  const cookie = cookieOf(await logIn());
  const changed = cookie.slice(0, -1) + (cookie.endsWith('A') ? 'B' : 'A');
  for (const bad of ['atrium_session=', 'atrium_session=made-up', changed, cookie.replace('atrium_session', 'session')]) {
    assert.equal((await ask('one.test.local', '/', { headers: { cookie: bad } })).status, 401, bad);
  }
  // A stale cookie beside the good one does not hide it.
  assert.equal((await ask('one.test.local', '/', { headers: { cookie: `atrium_session=stale; ${cookie}` } })).status, 200);

  // Every session in the file is made to have ended, and Atrium started again.
  const again = cookieOf(await logIn());
  const file = join(host, 'data', '.atrium', 'sessions.json');
  const rewrite = async (expires: number): Promise<void> => {
    await atrium.close();
    const sessions: Record<string, { expires: number }> = JSON.parse(await readFile(file, 'utf8'));
    for (const session of Object.values(sessions)) session.expires = expires;
    await writeFile(file, JSON.stringify(sessions));
    atrium = await startAtrium(host, { domain: 'test.local', login, port: 0 });
  };
  // In use and older than a day: renewed, its cookie sent beside the chamber's own.
  await rewrite(Date.now() + 60_000);
  const renewed = await ask('one.test.local', '/', { headers: { cookie: again } });
  assert.equal(renewed.status, 200);
  assert.equal(renewed.headers['set-cookie']?.length, 2);
  assert.ok(renewed.headers['set-cookie']?.[1].startsWith(`${again}; Domain=test.local;`));
  assert.deepEqual((await ask('one.test.local', '/', { headers: { cookie: again } })).headers['set-cookie'], ['own=1']);
  await rewrite(Date.now() - 1);
  assert.equal((await ask('one.test.local', '/', { headers: { cookie: again } })).status, 401);
});

test('a session begun under another name is refused', async () => {
  const cookie = cookieOf(await logIn());
  await atrium.close();
  atrium = await startAtrium(host, { domain: 'test.local', login: { ...login, user: 'another' }, port: 0 });
  assert.equal((await ask('one.test.local', '/', { headers: { cookie } })).status, 401);
  await atrium.close();
  atrium = await startAtrium(host, { domain: 'test.local', login, port: 0 });
  assert.equal((await ask('one.test.local', '/', { headers: { cookie } })).status, 200);
});

test('a public chamber and a public path are served to anyone, and nothing else is', async () => {
  assert.equal((await ask('open.test.local', '/any')).body, 'open for nobody');
  assert.equal((await ask('blog.example.org', '/any', { method: 'POST' })).body, 'blog for nobody');
  assert.equal((await ask('one.test.local', '/manifest.json?v=2')).body, 'one for nobody');
  assert.equal((await ask('one.test.local', '/manifest.json', { method: 'HEAD' })).status, 200);
  assert.equal((await ask('one.test.local', '/manifest.json', { method: 'POST' })).status, 401);
  for (const path of ['/manifest.json/', '/Manifest.json', '/icon.png', '/sw.js']) {
    assert.equal((await ask('one.test.local', path)).status, 401, path);
  }
  assert.equal((await ask('two.test.local', '/manifest.json')).status, 401);
});

test('a wrong name or password logs nobody in', async () => {
  for (const fields of [{ username: login.user, password: 'wrong' }, { username: 'admin', password: login.password }, {}] as Record<string, string>[]) {
    const refused = await logIn('/login', fields);
    assert.equal(refused.status, 401);
    assert.equal(refused.headers['set-cookie'], undefined);
    assert.match(refused.body, /Wrong username or password/);
  }
  const tooMuch = await logIn('/login', { username: 'x'.repeat(20_000) });
  assert.equal(tooMuch.status, 413);
});

test('the login leads on only to an address of this Atrium', async () => {
  for (const next of ['https://evil.example/', 'http://test.local.evil.example/', '//evil.example', 'javascript:alert(1)', 'not a url', '']) {
    assert.equal((await logIn(loginPath(next))).headers.location, '/login', next);
    assert.equal((await ask('test.local', loginPath(next))).body.includes('evil'), false, next);
  }
});

test('someone logged in sees so on the login page, and can log out of that session alone', async () => {
  const [cookie, other] = [cookieOf(await logIn()), cookieOf(await logIn())];
  const next = urlOf('one.test.local', '/?a="><script>');
  const shown = await ask('test.local', loginPath(next), { headers: { cookie } });
  assert.equal(shown.status, 200);
  assert.match(shown.body, /Logged in as some&#60;one&#62;\./);
  assert.equal(shown.body.includes('<script'), false);
  assert.equal((await ask('test.local', '/logout', { headers: { cookie } })).status, 405);
  const loggedOut = await ask('test.local', '/logout', { method: 'POST', headers: { cookie } });
  assert.equal(loggedOut.status, 303);
  assert.match(loggedOut.headers['set-cookie']?.[0] ?? '', /^atrium_session=; Domain=test\.local; .*Max-Age=0$/);
  assert.equal((await ask('one.test.local', '/', { headers: { cookie } })).status, 401);
  assert.equal((await ask('one.test.local', '/', { headers: { cookie: other } })).status, 200);
});

test('behind a proxy that ends TLS, the login is on https and its cookie is Secure', async () => {
  const headers = { ...page, 'x-forwarded-proto': 'https', host: 'one.test.local' };
  const turnedAway = await ask('one.test.local', '/', { headers });
  assert.equal(turnedAway.headers.location, `https://test.local${loginPath('https://one.test.local/')}`);
  const loggedIn = await logIn('/login', undefined, { 'x-forwarded-proto': 'https' });
  assert.match(loggedIn.headers['set-cookie']?.[0] ?? '', /; Secure$/);
});

test('the login\'s paths are its own on the bare domain only; a chamber keeps its /login', async () => {
  const { headers } = { headers: { cookie: cookieOf(await logIn()) } };
  assert.equal((await ask('one.test.local', '/login', { headers })).body, 'one for some<one>');
  assert.equal((await ask('test.local', '/', { headers })).status, 404);
});
