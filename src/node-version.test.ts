import { test } from 'node:test';
import assert from 'node:assert/strict';
import { meetsFloor, nodeFloor } from './node-version.ts';

test('the floor is the one package.json declares', () => {
  assert.equal(nodeFloor, '26');
});

test('the Node running these tests meets the floor', () => {
  assert.equal(meetsFloor(process.version), true);
});

test('versions are compared by number, not as text', () => {
  assert.equal(meetsFloor('v26.0.0', '26'), true);
  assert.equal(meetsFloor('v26.14.0', '26.9'), true);
  assert.equal(meetsFloor('v100.0.0', '26'), true);
  assert.equal(meetsFloor('v25.9.9', '26'), false);
  assert.equal(meetsFloor('v9.0.0', '26'), false);
  assert.equal(meetsFloor('v26.1.0', '26.1.1'), false);
});
