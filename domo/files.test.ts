import { after, beforeEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { chmod, lstat, mkdir, mkdtemp, readdir, readFile, readlink, rm, symlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { copyInto, listFolder, makeFolder, moveInto, renameTo } from './files.ts';

// from/{note.txt, .hidden, folder/{inner.txt, link -> inner.txt}} and to/

const root = await mkdtemp(join(tmpdir(), 'domo-files-'));
after(() => rm(root, { recursive: true, force: true }));
const [from, to] = [join(root, 'from'), join(root, 'to')];

beforeEach(async () => {
  await rm(from, { recursive: true, force: true });
  await rm(to, { recursive: true, force: true });
  await mkdir(join(from, 'folder'), { recursive: true });
  await mkdir(to);
  await writeFile(join(from, 'note.txt'), 'note');
  await writeFile(join(from, '.hidden'), '');
  await writeFile(join(from, 'folder', 'inner.txt'), 'inner');
  await symlink('inner.txt', join(from, 'folder', 'link'));
});

const text = (...path: string[]): Promise<string> => readFile(join(...path), 'utf8');

test('a folder is listed with folders first, then by name', async () => {
  await writeFile(join(from, 'a.txt'), '12345');
  const entries = await listFolder(from);
  assert.deepEqual(entries.map(({ name, isDir, isFile, size }) => [name, isDir, isFile, size]), [
    ['folder', true, false, null], ['.hidden', false, true, 0], ['a.txt', false, true, 5], ['note.txt', false, true, 4],
  ]);
  assert.ok((entries[2].mtime ?? 0) > 0);
  await symlink('nowhere', join(to, 'broken'));
  assert.deepEqual(await listFolder(to), [{ name: 'broken', isDir: false, isFile: false, size: null, mtime: null }]);
  await assert.rejects(listFolder(join(root, 'missing')), /ENOENT/);
  await assert.rejects(listFolder('from'), /from is not a whole path/);
});

test('a file, a folder and a link are copied, and the originals stay', async () => {
  await copyInto(join(from, 'note.txt'), to);
  await copyInto(join(from, 'folder/'), to);
  assert.equal(await text(to, 'note.txt'), 'note');
  assert.equal(await text(from, 'note.txt'), 'note');
  assert.equal(await text(to, 'folder', 'inner.txt'), 'inner');
  assert.equal(await readlink(join(to, 'folder', 'link')), 'inner.txt');
  await copyInto(join(from, 'folder', 'link'), to);
  assert.equal(await readlink(join(to, 'link')), 'inner.txt');
});

test('a file and a folder are moved, and are gone from where they were', async () => {
  await moveInto(join(from, 'note.txt'), to);
  await moveInto(join(from, 'folder'), to);
  assert.equal(await text(to, 'note.txt'), 'note');
  assert.equal(await text(to, 'folder', 'inner.txt'), 'inner');
  assert.deepEqual(await readdir(from), ['.hidden']);
});

const otherDisk = async (): Promise<void> => {
  throw Object.assign(new Error('EXDEV: cross-device link not permitted'), { code: 'EXDEV' });
};

test('a move to another disk copies the whole of it and then removes it', async () => {
  await moveInto(join(from, 'folder'), to, otherDisk);
  assert.equal(await text(to, 'folder', 'inner.txt'), 'inner');
  assert.equal(await readlink(join(to, 'folder', 'link')), 'inner.txt');
  assert.deepEqual((await readdir(from)).sort(), ['.hidden', 'note.txt']);
});

test('a move to another disk that fails half-way removes its half and keeps the original', async () => {
  await chmod(join(from, 'folder', 'inner.txt'), 0o000);
  await assert.rejects(moveInto(join(from, 'folder'), to, otherDisk), /Not everything could be copied.*Permission denied/);
  assert.deepEqual(await readdir(to), []);
  assert.deepEqual((await readdir(join(from, 'folder'))).sort(), ['inner.txt', 'link']);
});

test('nothing is replaced: a name that is taken is refused, and both files stay as they are', async () => {
  await writeFile(join(to, 'note.txt'), 'other');
  await mkdir(join(to, 'folder'));
  const taken = /already exists/;
  await assert.rejects(copyInto(join(from, 'note.txt'), to), taken);
  await assert.rejects(moveInto(join(from, 'note.txt'), to), taken);
  await assert.rejects(copyInto(join(from, 'folder'), to), taken);
  await assert.rejects(moveInto(join(from, 'folder'), to), taken);
  await assert.rejects(copyInto(join(from, 'note.txt'), from), taken);
  await assert.rejects(renameTo(join(from, 'note.txt'), '.hidden'), taken);
  await assert.rejects(makeFolder(from, 'note.txt'), taken);
  assert.equal(await text(to, 'note.txt'), 'other');
  assert.equal(await text(from, 'note.txt'), 'note');
  assert.deepEqual(await readdir(join(to, 'folder')), []);
});

test('a folder does not go into itself, by a link either; into one of a longer name it does', async () => {
  await symlink(join(from, 'folder'), join(to, 'back'));
  await mkdir(join(from, 'folder', 'deeper'));
  for (const folder of [join(from, 'folder'), join(from, 'folder', 'deeper'), join(to, 'back')]) {
    await assert.rejects(moveInto(join(from, 'folder'), folder), /cannot be put into itself/);
    await assert.rejects(copyInto(join(from, 'folder'), folder), /cannot be put into itself/);
  }
  await mkdir(join(from, 'folder-2'));
  await moveInto(join(from, 'folder'), join(from, 'folder-2'));
  assert.equal(await text(from, 'folder-2', 'folder', 'inner.txt'), 'inner');
});

test('a file is renamed, in its letters\' case too, and only to a name', async () => {
  await renameTo(join(from, 'note.txt'), 'Note.txt');
  assert.ok((await readdir(from)).includes('Note.txt'));
  await renameTo(join(from, 'Note.txt'), 'else.txt');
  assert.equal(await text(from, 'else.txt'), 'note');
  for (const name of ['../up.txt', '..', '.', 'a\\b']) {
    await assert.rejects(renameTo(join(from, 'else.txt'), name), /cannot be a file's name/);
    await assert.rejects(makeFolder(from, name), /cannot be a file's name/);
  }
});

test('a folder is made', async () => {
  await makeFolder(to, 'new one');
  assert.ok((await lstat(join(to, 'new one'))).isDirectory());
});

test('two things of one name put into a folder at once: one arrives whole, the other is refused and stays', async () => {
  const other = join(root, 'other');
  for (let round = 0; round < 50; round += 1) {
    for (const [name, inside] of [['same', ''], ['same folder', 'inner.txt']]) {
      for (const [put, removes] of [
        [(path: string) => moveInto(path, to), true],
        [(path: string) => moveInto(path, to, otherDisk), true],
        [(path: string) => copyInto(path, to), false],
      ] as [(path: string) => Promise<void>, boolean][]) {
        await rm(other, { recursive: true, force: true });
        await mkdir(other);
        await rm(to, { recursive: true, force: true });
        await mkdir(to);
        for (const folder of [from, other]) {
          await rm(join(folder, name), { recursive: true, force: true });
          if (inside !== '') await mkdir(join(folder, name));
          await writeFile(join(folder, name, inside), folder);
        }
        const results = await Promise.allSettled([put(join(from, name)), put(join(other, name))]);
        assert.deepEqual(results.map((result) => result.status).sort(), ['fulfilled', 'rejected']);
        const [won, lost] = results[0].status === 'fulfilled' ? [from, other] : [other, from];
        assert.equal(await text(to, name, inside), won);
        assert.equal(await text(lost, name, inside), lost);
        assert.deepEqual(await readdir(to), [name]);
        assert.equal((await readdir(won)).includes(name), !removes);
      }
    }
  }
});

test('a rename or a new folder at the same moment as a copy to that name replaces nothing', async () => {
  for (let round = 0; round < 50; round += 1) {
    await rm(to, { recursive: true, force: true });
    await mkdir(to);
    await writeFile(join(to, 'mine.txt'), 'mine');
    const results = await Promise.allSettled([
      copyInto(join(from, 'note.txt'), to), renameTo(join(to, 'mine.txt'), 'note.txt'), makeFolder(to, 'NOTE.txt'),
    ]);
    assert.equal(results.filter((result) => result.status === 'fulfilled').length, 1);
    if (results[1].status === 'rejected') assert.equal(await text(to, 'mine.txt'), 'mine');
  }
});

test('nothing is put into a folder that is not there, or into a file, and none is made', async () => {
  for (const name of ['note.txt', 'folder', join('folder', 'link')]) {
    await assert.rejects(copyInto(join(from, name), join(to, 'mis', 'sing')), /ENOENT/);
    await assert.rejects(moveInto(join(from, name), join(to, 'mis', 'sing')), /ENOENT/);
    await assert.rejects(copyInto(join(from, name), join(from, '.hidden')), /is not a folder/);
  }
  assert.deepEqual(await readdir(to), []);
  await symlink(to, join(from, 'way'));
  await copyInto(join(from, 'note.txt'), join(from, 'way'));
  assert.equal(await text(to, 'note.txt'), 'note');
});

test('what is put into a folder while it goes to another disk is not lost', async () => {
  const [folder, moved] = [join(from, 'folder'), join(to, 'folder')];
  const moving = moveInto(folder, to, otherDisk);
  const meanwhile = await Promise.allSettled([
    moveInto(join(from, 'note.txt'), folder), makeFolder(folder, 'new'), renameTo(join(folder, 'inner.txt'), 'else.txt'),
  ]);
  await moving;
  // They waited, and by then the folder was gone.
  assert.deepEqual(meanwhile.map((result) => result.status), ['rejected', 'rejected', 'rejected']);
  assert.equal(await text(from, 'note.txt'), 'note');
  assert.equal(await text(moved, 'inner.txt'), 'inner');

  // Another that takes the name of what is being moved stays.
  const again = moveInto(moved, from, otherDisk);
  await Promise.all([again, makeFolder(to, 'folder')]);
  assert.deepEqual(await readdir(to), ['folder']);
  assert.equal(await text(from, 'folder', 'inner.txt'), 'inner');
});

test('a copy that fails removes its half, a read-only folder in it too, and says why it failed', async () => {
  const locked = join(from, 'folder', 'a-locked');
  await mkdir(locked);
  await writeFile(join(locked, 'kept.txt'), 'kept');
  await chmod(locked, 0o500);
  await copyInto(join(from, 'folder'), to);
  assert.equal((await lstat(join(to, 'folder', 'a-locked'))).mode & 0o777, 0o500);
  await chmod(join(to, 'folder', 'a-locked'), 0o700);
  await rm(join(to, 'folder'), { recursive: true });

  await chmod(join(from, 'folder', 'inner.txt'), 0o000);
  for (const failing of [copyInto(join(from, 'folder'), to), moveInto(join(from, 'folder'), to, otherDisk)]) {
    await assert.rejects(failing, /Not everything could be copied.*inner\.txt: Permission denied/);
    assert.deepEqual(await readdir(to), []);
    assert.equal(await text(locked, 'kept.txt'), 'kept');
  }
  await chmod(locked, 0o700);
});

test('on a Mac a copy keeps tags and resource forks, and a lock or a guard on it does not stop it', { skip: process.platform !== 'darwin' }, async () => {
  const [note, folder] = [join(from, 'note.txt'), join(from, 'folder')];
  const tag = 'com.apple.metadata:_kMDItemUserTags';
  for (const path of [note, join(folder, 'inner.txt')]) {
    execFileSync('/usr/bin/xattr', ['-w', tag, 'red', path]);
    execFileSync('/usr/bin/xattr', ['-w', 'com.apple.ResourceFork', 'fork', path]);
  }
  const kept = (path: string): string[] => execFileSync('/usr/bin/xattr', [path], { encoding: 'utf8' }).split('\n')
    .filter((name) => name === tag || name === 'com.apple.ResourceFork').sort();
  const both = ['com.apple.ResourceFork', tag];
  // As a home's Documents folder is.
  execFileSync('/bin/chmod', ['+a', 'everyone deny delete', folder]);
  execFileSync('/usr/bin/chflags', ['uchg', note]);
  try {
    await copyInto(note, to);
    await copyInto(folder, to);
  } finally {
    execFileSync('/usr/bin/chflags', ['nouchg', note]);
    execFileSync('/bin/chmod', ['-N', folder]);
  }
  assert.deepEqual([kept(join(to, 'note.txt')), kept(join(to, 'folder', 'inner.txt'))], [both, both]);
  await rm(to, { recursive: true });
  await mkdir(to);
  await moveInto(note, to, otherDisk);
  assert.deepEqual(kept(join(to, 'note.txt')), both);
});
