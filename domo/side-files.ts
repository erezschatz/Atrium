import { execFile } from 'node:child_process';
import { chmod, lstat, open, readdir, rm, utimes } from 'node:fs/promises';
import { join } from 'node:path';
import { promisify } from 'node:util';

// A USB stick's disk has no place for a file's tags and other attributes, so macOS
// keeps those of `x` in a side file, `._x`. It gives them as `x`'s own to whoever
// asks, `cp` too, which then copies the side file as well, as a file like any other.
// On a disk that has the place it is a leftover, and one in an app breaks the app's
// signature.

const run = promisify(execFile);

// macOS refuses to say what attributes a `._` file has itself where it uses such files
// for others'. Nothing is written to find out: the disk may be read-only.
const isUsedForOthers = async (sideFile: string): Promise<boolean | undefined> => {
  try {
    await run('/usr/bin/xattr', [sideFile]);
    return false;
  } catch (error) {
    // Any other failure says nothing of the disk.
    return String((error as { stderr?: string }).stderr).includes('Operation not permitted') ? true : undefined;
  }
};

// How macOS begins a side file. A person's own file can be named `._x` as well.
const beginning = Buffer.concat([Buffer.from('0005160700020000', 'hex'), Buffer.from('Mac OS X')]);
const isSideFile = async (path: string): Promise<boolean> => {
  const file = await open(path);
  try {
    const { buffer } = await file.read(Buffer.alloc(beginning.length), 0, beginning.length, 0);
    return buffer.equals(beginning);
  } finally {
    await file.close();
  }
};

const sideFilesIn = async (folder: string): Promise<{ sideFiles: string[]; folders: string[] }> => {
  const entries = await readdir(folder, { withFileTypes: true });
  const names = new Set(entries.map((entry) => entry.name));
  const sideFiles: string[] = [];
  for (const entry of entries) {
    const of = entry.name.slice(2);
    if (!entry.isFile() || !entry.name.startsWith('._') || of.startsWith('._') || !names.has(of)) continue;
    if (await isSideFile(join(folder, entry.name))) sideFiles.push(entry.name);
  }
  return { sideFiles, folders: entries.filter((entry) => entry.isDirectory()).map((entry) => entry.name) };
};

const removeFrom = async (folder: string, names: string[]): Promise<void> => {
  const { mode, atime, mtime } = await lstat(folder);
  // A read-only folder has to be opened for it, and its date is not that of this.
  await chmod(folder, mode | 0o700);
  for (const name of names) {
    const path = join(folder, name);
    await rm(path).catch(async () => {
      // One that was locked on the stick is locked here too.
      await run('/usr/bin/chflags', ['nouchg,nouappnd', path]);
      await rm(path);
    });
  }
  await utimes(folder, atime, mtime);
  await chmod(folder, mode);
};

// Removes from a copied folder the side files that came from a disk that needs them
// to one that does not. Between two disks of one kind it does nothing: on a stick,
// removing `._x` would take the tags off `x`.
export const removeSideFiles = async (source: string, copy: string): Promise<void> => {
  if (process.platform !== 'darwin' || !(await lstat(source)).isDirectory()) return;
  // Asked once, of the first side file found.
  let areLeftovers: boolean | undefined;
  const walk = async (from: string, to: string): Promise<void> => {
    const { sideFiles, folders } = await sideFilesIn(from);
    if (sideFiles.length > 0) {
      areLeftovers ??= await isUsedForOthers(join(from, sideFiles[0])) === true
        && await isUsedForOthers(join(to, sideFiles[0])) === false;
      if (!areLeftovers) return;
      await removeFrom(to, sideFiles);
    }
    for (const name of folders) await walk(join(from, name), join(to, name));
  };
  await walk(source, copy);
};
