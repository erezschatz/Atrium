import { test } from 'node:test';
import assert from 'node:assert/strict';
import { checkReachable, isUnder, publicChambersOf, publicPathsOf } from './access.ts';

const chambers = [{ name: 'dentro' }, { name: '@example/blog' }];

test('the host names its public chambers; without that, none is', () => {
  assert.deepEqual(publicChambersOf({}, chambers), new Set());
  assert.deepEqual(publicChambersOf({ atrium: { hostnames: {} } }, chambers), new Set());
  assert.deepEqual(publicChambersOf({ atrium: { public: ['@example/blog'] } }, chambers), new Set(['@example/blog']));
  assert.throws(() => publicChambersOf({ atrium: { public: ['blog'] } }, chambers), /names blog, which is not one of its chambers/);
  assert.throws(() => publicChambersOf({ atrium: { public: true } }, chambers), /must be a list of chamber names/);
});

test('a chamber lists its public paths, each written as a URL has it', () => {
  assert.deepEqual(publicPathsOf('dentro', {}), new Set());
  assert.deepEqual(publicPathsOf('dentro', { public: ['/manifest.json', '/icons/a%20b.png'] }), new Set(['/manifest.json', '/icons/a%20b.png']));
  assert.throws(() => publicPathsOf('dentro', { public: '/manifest.json' }), /chamber dentro's "atrium.public" must be a list of paths/);
  for (const path of ['manifest.json', '', '/a?b', '/a#b', '/a b', '/x/../y', '//other/x', 3]) {
    assert.throws(() => publicPathsOf('dentro', { public: [path] }), /which is not a path such as/, String(path));
  }
});

test('a chamber the login cannot reach has to be a public one', () => {
  const routes = new Map([['dentro.example.net', { name: 'dentro' }], ['blog.org', { name: 'blog' }]]);
  assert.doesNotThrow(() => checkReachable(routes, 'example.net', new Set(['blog'])));
  assert.throws(() => checkReachable(routes, 'example.net', new Set()), /^Error: chamber blog answers on blog\.org, which the login for example\.net does not reach/);
});

test('a hostname is under a domain only at a dot', () => {
  assert.equal(isUnder('example.net', 'example.net'), true);
  assert.equal(isUnder('a.b.example.net', 'example.net'), true);
  assert.equal(isUnder('badexample.net', 'example.net'), false);
  assert.equal(isUnder('example.net.evil.com', 'example.net'), false);
});
