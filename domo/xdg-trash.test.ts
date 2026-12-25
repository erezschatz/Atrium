import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdir, mkdtemp, readdir, readFile, readlink, rm, symlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { xdgTrash } from './xdg-trash.ts';

const home = await mkdtemp(join(tmpdir(), 'domo-trash-'));
after(() => rm(home, { recursive: true, force: true }));
const trash = join(home, '.local', 'share', 'Trash');

test('a file goes to the trash with a note of where it was; a second of its name beside it', async () => {
  const path = join(home, 'a 100% note.txt');
  for (const content of ['first', 'second']) {
    await writeFile(path, content);
    await xdgTrash(path, home);
  }
  assert.deepEqual(await readdir(home), ['.local']);
  assert.equal(await readFile(join(trash, 'files', 'a 100% note.txt'), 'utf8'), 'first');
  assert.equal(await readFile(join(trash, 'files', 'a 100% note.txt.1'), 'utf8'), 'second');
  const note = await readFile(join(trash, 'info', 'a 100% note.txt.1.trashinfo'), 'utf8');
  assert.match(note, /^\[Trash Info\]\nPath=\/.*\/a%20100%25%20note\.txt\nDeletionDate=\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\n$/);
});

test('a folder goes whole, and a link goes alone', async () => {
  await mkdir(join(home, 'folder'));
  await writeFile(join(home, 'folder', 'inner.txt'), 'inner');
  await symlink('folder', join(home, 'link'));
  await xdgTrash(join(home, 'link'), home);
  assert.equal(await readlink(join(trash, 'files', 'link')), 'folder');
  assert.equal(await readFile(join(home, 'folder', 'inner.txt'), 'utf8'), 'inner');
  await xdgTrash(join(home, 'folder'), home);
  assert.equal(await readFile(join(trash, 'files', 'folder', 'inner.txt'), 'utf8'), 'inner');
});

test('a file in the trash without a note is not replaced', async () => {
  await writeFile(join(trash, 'files', 'stray'), 'old');
  await writeFile(join(home, 'stray'), 'new');
  await xdgTrash(join(home, 'stray'), home);
  assert.equal(await readFile(join(trash, 'files', 'stray'), 'utf8'), 'old');
  assert.equal(await readFile(join(trash, 'files', 'stray.1'), 'utf8'), 'new');
});

test('what is not there is refused, and leaves no note', async () => {
  await assert.rejects(xdgTrash(join(home, 'missing'), home), /ENOENT/);
  assert.equal((await readdir(join(trash, 'info'))).includes('missing.trashinfo'), false);
});
