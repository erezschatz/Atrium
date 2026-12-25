import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { chmod, mkdir, mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { promisify } from 'node:util';
import { copyInto, moveInto } from './files.ts';

// Real second disks, as disk images, which only a Mac makes without an
// administrator. What a kind of disk cannot do shows on no stand-in.

const run = promisify(execFile);
const skip = process.platform !== 'darwin';
const root = await mkdtemp(join(tmpdir(), 'domo-disks-'));
const mounted: string[] = [];
after(async () => {
  for (const disk of mounted) await run('/usr/bin/hdiutil', ['detach', '-force', disk]);
  await rm(root, { recursive: true, force: true });
});

const disk = async (kind: string): Promise<string> => {
  const [image, mount] = [join(root, `${kind}.dmg`), join(root, kind)];
  await run('/usr/bin/hdiutil', ['create', '-size', '40m', '-fs', kind, '-volname', 'DOMO', image]);
  await run('/usr/bin/hdiutil', ['attach', '-nobrowse', '-mountpoint', mount, image]);
  mounted.push(mount);
  return mount;
};
const text = (...path: string[]): Promise<string> => readFile(join(...path), 'utf8');
const shown = async (folder: string): Promise<string[]> =>
  (await readdir(folder)).filter((name) => !name.startsWith('.')).sort();
const partials = async (folder: string): Promise<string[]> =>
  (await readdir(folder)).filter((name) => name.includes('.domo-'));
const tag = 'com.apple.metadata:_kMDItemUserTags';

for (const kind of ['ExFAT', 'MS-DOS', 'HFS+']) {
  test(`files and folders go to a disk of the kind ${kind} and back, with their tags`, { skip }, async () => {
    const stick = await disk(kind);
    const here = join(root, `here-${kind}`);
    await mkdir(join(here, 'folder', 'read-only'), { recursive: true });
    await writeFile(join(here, 'folder', 'café.txt'), 'inner');
    await writeFile(join(here, 'folder', 'read-only', 'kept.txt'), 'kept');
    await chmod(join(here, 'folder', 'read-only'), 0o500);
    await writeFile(join(here, 'note.txt'), 'note');
    await run('/usr/bin/xattr', ['-w', tag, 'red', join(here, 'note.txt')]);
    await run('/usr/bin/chflags', ['uchg', join(here, 'note.txt')]);

    await copyInto(join(here, 'note.txt'), stick);
    await copyInto(join(here, 'folder'), stick);
    assert.equal(await text(stick, 'folder', 'read-only', 'kept.txt'), 'kept');
    await rm(join(stick, 'note.txt'));
    await run('/usr/bin/chflags', ['nouchg', join(here, 'note.txt')]);
    await moveInto(join(here, 'note.txt'), stick);
    assert.deepEqual(await shown(here), ['folder']);

    await moveInto(join(stick, 'note.txt'), here);
    assert.equal(await text(here, 'note.txt'), 'note');
    assert.equal((await run('/usr/bin/xattr', ['-p', tag, join(here, 'note.txt')])).stdout.trim(), 'red');
    await mkdir(join(here, 'back'));
    await copyInto(join(stick, 'folder'), join(here, 'back'));
    assert.equal(await text(here, 'back', 'folder', 'café.txt'), 'inner');

    // One that fails leaves nothing there, and says why.
    await mkdir(join(here, 'failing', 'read-only'), { recursive: true });
    await writeFile(join(here, 'failing', 'read-only', 'k'), '');
    await chmod(join(here, 'failing', 'read-only'), 0o500);
    await writeFile(join(here, 'failing', 'secret'), '');
    await chmod(join(here, 'failing', 'secret'), 0o000);
    await assert.rejects(moveInto(join(here, 'failing'), stick), /secret: Permission denied/);
    assert.deepEqual(await shown(stick), ['folder']);
    assert.deepEqual([...await partials(stick), ...await partials(here)], []);
    await run('/bin/chmod', ['-R', 'u+rwx', here, stick]);
  });
}

test('two names that the other disk takes for one are refused, and both stay', { skip }, async () => {
  const telling = await disk('Case-sensitive APFS');
  const to = join(root, 'to');
  await mkdir(to);
  await mkdir(join(telling, 'files', 'deep'), { recursive: true });
  await writeFile(join(telling, 'files', 'deep', 'notes.txt'), 'lower');
  await writeFile(join(telling, 'files', 'deep', 'Notes.txt'), 'UPPER');
  for (const name of ['x', 'X']) {
    await mkdir(join(telling, 'folders', name), { recursive: true });
    await writeFile(join(telling, 'folders', name, 'f'), name);
  }
  for (const name of ['files', 'folders']) {
    await assert.rejects(moveInto(join(telling, name), to), /could not be copied/);
    await assert.rejects(copyInto(join(telling, name), to), /could not be copied/);
  }
  assert.deepEqual(await readdir(to), []);
  assert.deepEqual([await text(telling, 'files', 'deep', 'notes.txt'), await text(telling, 'files', 'deep', 'Notes.txt')], ['lower', 'UPPER']);
  assert.deepEqual([await text(telling, 'folders', 'x', 'f'), await text(telling, 'folders', 'X', 'f')], ['x', 'X']);
  await mkdir(join(telling, 'to'));
  await copyInto(join(telling, 'files'), join(telling, 'to'));
  assert.equal(await text(telling, 'to', 'files', 'deep', 'notes.txt'), 'lower');
});

test('what may only be added to is copied, and a failed copy of it leaves nothing', { skip }, async () => {
  const [from, to] = [join(root, 'adding'), join(root, 'added')];
  await mkdir(join(from, 'folder'), { recursive: true });
  await mkdir(to);
  await writeFile(join(from, 'folder', 'log'), 'log');
  await writeFile(join(from, 'log'), 'log');
  await run('/usr/bin/chflags', ['uappnd', join(from, 'log'), join(from, 'folder', 'log'), join(from, 'folder')]);
  try {
    await copyInto(join(from, 'log'), to);
    await copyInto(join(from, 'folder'), to);
    assert.deepEqual(await readdir(to), ['folder', 'log']);
    await run('/usr/bin/chflags', ['-R', 'nouappnd', to]);
    await rm(join(to, 'folder'), { recursive: true });
    await writeFile(join(from, 'folder', 'secret'), '', { mode: 0o000 });
    await assert.rejects(copyInto(join(from, 'folder'), to), /secret: Permission denied/);
    assert.deepEqual(await readdir(to), ['log']);
  } finally {
    await run('/usr/bin/chflags', ['-R', 'nouappnd', from, to]);
  }
});
