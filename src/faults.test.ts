import { test } from 'node:test';
import assert from 'node:assert/strict';
import { asChamber, chamberRunning } from './faults.ts';

const later = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

test('code run as a chamber is known by its name, and Atrium\'s own code by none', () => {
  assert.equal(chamberRunning(), undefined);
  assert.equal(asChamber('chamber-a', () => chamberRunning()), 'chamber-a');
  assert.equal(chamberRunning(), undefined);
});

test('a timer and a promise set going by a chamber still carry its name', async () => {
  const seen: (string | undefined)[] = [];
  await asChamber('chamber-a', async () => {
    setTimeout(() => seen.push(chamberRunning()), 5);
    void Promise.resolve().then(() => seen.push(chamberRunning()));
    await later(1);
    seen.push(chamberRunning());
  });
  await later(20);
  assert.deepEqual(seen, ['chamber-a', 'chamber-a', 'chamber-a']);
});

test('two chambers running at once each keep their own name', async () => {
  const seen: Record<string, string | undefined> = {};
  const work = (name: string, ms: number) => asChamber(name, async () => {
    await later(ms);
    seen[name] = chamberRunning();
  });
  await Promise.all([work('chamber-a', 10), work('chamber-b', 5)]);
  assert.deepEqual(seen, { 'chamber-a': 'chamber-a', 'chamber-b': 'chamber-b' });
});

test('after a chamber\'s code has been awaited, the caller is Atrium again', async () => {
  await asChamber('chamber-a', async () => { await later(1); });
  assert.equal(chamberRunning(), undefined);
});

test('what the chamber\'s code returns or throws passes through', () => {
  assert.equal(asChamber('chamber-a', () => 7), 7);
  assert.throws(() => asChamber('chamber-a', () => { throw new Error('as thrown'); }), /as thrown/);
});
