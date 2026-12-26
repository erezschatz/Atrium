import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { chmod, copyFile, mkdir, mkdtemp, readdir, readFile, rm, stat, utimes, writeFile } from 'node:fs/promises';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { promisify } from 'node:util';
import { deflateSync } from 'node:zlib';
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

// A file as the system keeps many of an app's: empty to look at, its content
// compressed in an attribute, and a flag (0x20) that says so.
const writeCompressed = async (path: string, content: string): Promise<void> => {
  const header = Buffer.alloc(16);
  header.write('fpmc');
  header.writeUInt32LE(3, 4);
  header.writeBigUInt64LE(BigInt(content.length), 8);
  const attribute = Buffer.concat([header, deflateSync(content)]);
  await writeFile(path, '');
  await run('/usr/bin/xattr', ['-wx', 'com.apple.decmpfs', attribute.toString('hex'), path]);
  await run('/usr/bin/chflags', ['40', path]);
  assert.equal((await run('/usr/bin/stat', ['-f', '%Xf', path])).stdout.trim(), '20');
};

for (const kind of ['ExFAT', 'MS-DOS', 'HFS+', 'APFS']) {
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

  test(`files with flags that not every disk has go to a disk of the kind ${kind}`, { skip }, async () => {
    const stick = join(root, kind);
    const here = join(root, `flags-${kind}`);
    const there = join(stick, 'flags');
    await mkdir(there);
    // 0x40 is what the system puts on a document it keeps track of; `chflags` has no name for it.
    const flags = ['compressed', '0x40', 'nodump', 'opaque', 'hidden', 'uchg', 'uappnd'];
    const makeAll = async (folder: string): Promise<void> => {
      await mkdir(folder, { recursive: true });
      for (const flag of flags) {
        if (flag === 'compressed') await writeCompressed(join(folder, flag), flag);
        else await writeFile(join(folder, flag), flag);
        await run('/usr/bin/xattr', ['-w', tag, 'red', join(folder, flag)]);
        if (flag === 'compressed') continue;
        await run('/usr/bin/chflags', [flag === '0x40' ? '100' : flag, join(folder, flag)]);
      }
    };
    const arrived = async (folder: string): Promise<void> => {
      for (const flag of flags) {
        assert.equal(await text(folder, flag), flag);
        assert.equal((await run('/usr/bin/xattr', ['-p', tag, join(folder, flag)])).stdout.trim(), 'red', flag);
      }
    };
    await makeAll(here);
    await makeAll(join(here, 'folder', 'deep'));
    await run('/usr/bin/chflags', ['opaque', join(here, 'folder')]);
    try {
      for (const flag of flags) await copyInto(join(here, flag), there);
      await copyInto(join(here, 'folder'), there);
      await arrived(there);
      await arrived(join(there, 'folder', 'deep'));

      await run('/usr/bin/chflags', ['-R', 'nouchg,nouappnd', there]);
      await rm(there, { recursive: true });
      await mkdir(there);
      // A locked original cannot be removed, which is another matter than its flags.
      await run('/usr/bin/chflags', ['-R', 'nouchg,nouappnd', here]);
      for (const flag of flags) await moveInto(join(here, flag), there);
      await moveInto(join(here, 'folder'), there);
      await arrived(there);
      await arrived(join(there, 'folder', 'deep'));
      assert.deepEqual(await readdir(here), []);

      // One of the system's own, whose flags only the system may set.
      await copyInto('/bin/ls', there);
      await run('/usr/bin/cmp', ['/bin/ls', join(there, 'ls')]);
      await run('/bin/rm', ['-f', join(there, 'ls')]);

      // A socket holds nothing: it is left out, and is no reason to refuse the rest.
      await makeAll(join(here, 'socket'));
      const server = createServer();
      await new Promise<void>((resolve) => { server.listen(join(here, 'socket', 's'), resolve); });
      try {
        await copyInto(join(here, 'socket'), there);
        await arrived(join(there, 'socket'));
        assert.equal((await readdir(join(there, 'socket'))).includes('s'), false);
        await writeFile(join(here, 'socket', 'secret'), '', { mode: 0o000 });
        await mkdir(join(there, 'again'));
        await assert.rejects(copyInto(join(here, 'socket'), join(there, 'again')), /secret: Permission denied/);
      } finally {
        await new Promise((resolve) => { server.close(resolve); });
      }

      // Another failure among these is still one.
      await makeAll(join(here, 'failing'));
      await writeFile(join(here, 'failing', 'secret'), '', { mode: 0o000 });
      for (const put of [copyInto, moveInto]) {
        await assert.rejects(put(join(here, 'failing'), there), /secret: Permission denied/);
      }
      await run('/bin/chmod', ['u+rw', join(here, 'failing', 'secret')]);
      await arrived(join(here, 'failing'));
      await writeFile(join(here, 'failing', 'large'), Buffer.alloc(60_000_000, 1));
      await assert.rejects(moveInto(join(here, 'failing'), there), /large: .*No space left on device/);
      await arrived(join(here, 'failing'));
      assert.deepEqual([...await partials(there)], []);
      assert.equal((await readdir(there)).includes('failing'), false);
    } finally {
      await run('/usr/bin/chflags', ['-R', 'nouchg,nouappnd', here, stick]).catch(() => undefined);
    }
  });
}

test('what comes back from a stick is as it was, without the files its tags were kept in', { skip }, async () => {
  const [stick, other] = [join(root, 'ExFAT'), join(root, 'MS-DOS')];
  const here = join(root, 'round');
  const tagsOf = async (path: string): Promise<string> => (await run('/usr/bin/xattr', ['-p', tag, path])).stdout.trim();
  const all = async (folder: string): Promise<string[]> => (await readdir(folder, { recursive: true })).sort();
  await mkdir(join(here, 'round trip', 'deep'), { recursive: true });
  const folder = join(here, 'round trip');
  for (const path of [join(folder, 'tagged'), join(folder, 'deep', 'tagged too')]) {
    await writeFile(path, 'content');
    await run('/usr/bin/xattr', ['-w', tag, 'red', path]);
  }
  await run('/usr/bin/xattr', ['-w', tag, 'red', join(folder, 'deep')]);
  // The person's own, by its name only.
  await writeFile(join(folder, '._alone'), 'mine');
  const before = await all(folder);
  await utimes(join(folder, 'deep'), 1_600_000_000, 1_600_000_000);

  for (const disk of [stick, other]) {
    await copyInto(folder, disk);
    assert.ok((await all(join(disk, 'round trip'))).includes('._tagged'));
  }
  const back = join(here, 'back');
  for (const [disk, put] of [[stick, copyInto], [other, copyInto], [stick, moveInto]] as const) {
    await rm(back, { recursive: true, force: true });
    await mkdir(back);
    await put(join(disk, 'round trip'), back);
    const came = join(back, 'round trip');
    assert.deepEqual(await all(came), before);
    assert.equal(await text(came, '._alone'), 'mine');
    for (const path of ['tagged', 'deep', join('deep', 'tagged too')]) assert.equal(await tagsOf(join(came, path)), 'red', path);
    assert.equal((await stat(join(came, 'deep'))).mtimeMs, 1_600_000_000_000);
  }

  // Locked on the stick: only what keeps the tags, only the file, and both.
  for (const disk of [stick, other]) {
    const locked = join(disk, 'locked');
    await mkdir(locked);
    const flagsOf = async (path: string): Promise<string> => (await run('/usr/bin/stat', ['-f', '%Sf', path])).stdout.trim();
    for (const name of ['side', 'file', 'both']) {
      await writeFile(join(locked, name), name);
      await run('/usr/bin/xattr', ['-w', tag, 'red', join(locked, name)]);
      if (name !== 'file') await run('/usr/bin/chflags', ['uchg', join(locked, `._${name}`)]);
      if (name !== 'side') await run('/usr/bin/chflags', ['uchg', join(locked, name)]);
    }
    await rm(back, { recursive: true, force: true });
    await mkdir(back);
    await copyInto(locked, back);
    const came = join(back, 'locked');
    assert.deepEqual(await all(came), ['both', 'file', 'side']);
    for (const name of ['side', 'file', 'both']) assert.equal(await tagsOf(join(came, name)), 'red', name);
    assert.deepEqual([await flagsOf(join(came, 'side')), await flagsOf(join(came, 'file')), await flagsOf(join(came, 'both'))], ['-', 'uchg', 'uchg']);
    assert.match(await flagsOf(join(locked, '._side')), /uchg/);
    assert.match(await flagsOf(join(locked, 'both')), /uchg/);
    await run('/usr/bin/chflags', ['-R', 'nouchg', came]);
    await rm(came, { recursive: true });

    // Moved, where nothing but the side file is locked.
    await run('/usr/bin/chflags', ['nouchg', join(locked, 'file'), join(locked, 'both'), join(locked, '._both')]);
    // Whether the original goes whole depends on the order it is removed in (task 22);
    // where it does not, that is said, and all of it has arrived.
    await moveInto(locked, back).catch((error) => assert.match(error.message, /^All of it is now in/));
    assert.deepEqual(await all(came), ['both', 'file', 'side']);
    assert.equal(await tagsOf(join(came, 'side')), 'red');
  }

  // From one stick to another they are still where the tags are.
  await copyInto(join(other, 'round trip'), stick);
  assert.equal(await tagsOf(join(stick, 'round trip', 'tagged')), 'red');
  // On the Mac's own disk a side file someone left is a file like any other.
  await copyFile(join(stick, 'round trip', '._tagged'), join(folder, '._tagged'));
  await rm(back, { recursive: true });
  await mkdir(back);
  await copyInto(folder, back);
  assert.ok((await all(join(back, 'round trip'))).includes('._tagged'));
});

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
