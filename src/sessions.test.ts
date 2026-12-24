import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm, stat, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { openSessions, sessionMs } from './sessions.ts';

const folder = await mkdtemp(join(tmpdir(), 'atrium-sessions-'));
after(() => rm(folder, { recursive: true, force: true }));

const day = 24 * 60 * 60 * 1000;

test('a session is known by its id alone, lasts across a restart, and ends when ended', async () => {
  const file = join(folder, 'new', 'sessions.json');
  const sessions = await openSessions(file);
  const [one, two] = [sessions.begin('someone'), sessions.begin('someone')];
  assert.notEqual(one, two);
  assert.equal(sessions.nameOf(one), 'someone');
  assert.equal(sessions.nameOf(`${one}x`), undefined);
  assert.equal(sessions.nameOf(''), undefined);
  const again = await openSessions(file);
  assert.equal(again.nameOf(one), 'someone');
  again.end(one);
  assert.equal(again.nameOf(one), undefined);
  assert.equal(again.nameOf(two), 'someone');
  assert.equal((await openSessions(file)).nameOf(one), undefined);
});

test('the file holds no id that would log anyone in, and only its owner can read it', async () => {
  const file = join(folder, 'private', 'sessions.json');
  const id = (await openSessions(file)).begin('someone');
  assert.equal((await readFile(file, 'utf8')).includes(id), false);
  assert.equal((await stat(file)).mode & 0o777, 0o600);
});

test('a session ends after seven days, unless it was renewed, which is due after one', async () => {
  let time = 1_000_000;
  const file = join(folder, 'timed', 'sessions.json');
  const sessions = await openSessions(file, () => time);
  const [idle, used] = [sessions.begin('idle'), sessions.begin('used')];
  assert.equal(sessions.renew(used), false);
  time += day;
  assert.equal(sessions.renew(used), true);
  assert.equal(sessions.renew(used), false);
  time += sessionMs - day;
  assert.equal(sessions.nameOf(idle), undefined);
  assert.equal(sessions.renew(idle), false);
  assert.equal(sessions.nameOf(used), 'used');
  assert.equal((await openSessions(file, () => time)).nameOf(used), 'used');
  time += day;
  assert.equal(sessions.nameOf(used), undefined);
  // The next write leaves out what has ended.
  sessions.begin('another');
  assert.equal(Object.keys(JSON.parse(await readFile(file, 'utf8'))).length, 1);
});

test('a file that holds no sessions is named, not taken for an empty one', async () => {
  const file = join(folder, 'broken.json');
  for (const content of ['', '{ "a": ', '[1]', '{ "a": { "name": "x" } }', 'null']) {
    await writeFile(file, content);
    await assert.rejects(openSessions(file), new RegExp(`^Error: ${file} does not hold Atrium's sessions; delete it`), content);
  }
});
