import { test } from 'node:test';
import assert from 'node:assert/strict';
import { assignHostnames, defaultHostname, hostnamesOf } from './hostnames.ts';

const chambers = [{ name: 'dentro' }, { name: 'yubin' }, { name: '@example/bract' }];

test('a chamber answers on <name>.<domain> by default, a scoped one on its last part', () => {
  assert.equal(defaultHostname('dentro', 'example.net'), 'dentro.example.net');
  assert.equal(defaultHostname('@example/bract', 'example.net'), 'bract.example.net');
  const routes = assignHostnames(chambers, 'example.net');
  assert.deepEqual([...routes].map(([hostname, chamber]) => [hostname, chamber.name]), [
    ['dentro.example.net', 'dentro'],
    ['yubin.example.net', 'yubin'],
    ['bract.example.net', '@example/bract'],
  ]);
});

test('the host gives a chamber a full hostname of its own; the others keep the default', () => {
  const routes = assignHostnames(chambers, 'example.net', { yubin: 'Mail.Example.org' });
  assert.equal(routes.get('mail.example.org')?.name, 'yubin');
  assert.equal(routes.get('dentro.example.net')?.name, 'dentro');
  assert.equal(routes.has('yubin.example.net'), false);
});

test('a hostname for something that is not a chamber is refused', () => {
  assert.throws(
    () => assignHostnames(chambers, 'example.net', { dentor: 'notes.example.net' }),
    new Error('the host\'s "atrium.hostnames" names dentor, which is not one of its chambers'),
  );
});

test('two chambers on one hostname are refused', () => {
  assert.throws(
    () => assignHostnames(chambers, 'example.net', { yubin: 'dentro.example.net' }),
    new Error('chambers dentro and yubin would both answer on dentro.example.net'),
  );
});

test('the host\'s hostnames are read from its atrium field, and checked', () => {
  assert.deepEqual(hostnamesOf({}), {});
  assert.deepEqual(hostnamesOf({ atrium: {} }), {});
  assert.deepEqual(hostnamesOf({ atrium: { hostnames: { yubin: 'mail.example.org' } } }), { yubin: 'mail.example.org' });
  assert.throws(() => hostnamesOf({ atrium: { hostnames: ['yubin'] } }), /must map chamber names to hostnames/);
  assert.throws(() => hostnamesOf({ atrium: { hostnames: { yubin: '' } } }), /gives yubin no hostname/);
});
