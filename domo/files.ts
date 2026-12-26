import { execFile } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import type { Stats } from 'node:fs';
import { lstat, mkdir, readdir, realpath, rename, rm, stat } from 'node:fs/promises';
import { basename, dirname, isAbsolute, join, resolve, sep } from 'node:path';
import { promisify } from 'node:util';
import { removeSideFiles } from './side-files.ts';

// The file manager's work on the disk. Nothing here replaces a file: where the
// name is taken, it says so and changes nothing. A symbolic link is itself
// copied, moved or renamed, never what it points at.

export type Entry = { name: string; isDir: boolean; isFile: boolean; size: number | null; mtime: number | null };

export const codeOf = (error: unknown): unknown => (error instanceof Error && 'code' in error ? error.code : undefined);

// The path as given to the file system: whole, and without a slash at its end,
// which would follow a link.
export const absolute = (path: string): string => {
  if (!isAbsolute(path)) throw new Error(`${path} is not a whole path, from / on`);
  return resolve(path);
};

const statsOf = async (path: string): Promise<Stats | undefined> => {
  try {
    return await lstat(path);
  } catch (error) {
    if (codeOf(error) === 'ENOENT') return undefined;
    throw error;
  }
};

const refuseTaken = async (path: string): Promise<void> => {
  if (await statsOf(path) !== undefined) throw new Error(`"${basename(path)}" already exists in ${dirname(path)}`);
};

const checkName = (name: string): void => {
  if (name === '.' || name === '..' || /[/\\\0]/.test(name)) throw new Error(`"${name}" cannot be a file's name`);
};

export const listFolder = async (path: string): Promise<Entry[]> => {
  const folder = absolute(path);
  const entries = await Promise.all((await readdir(folder, { withFileTypes: true })).map(async (found) => {
    // Of a link, what it points at; one that points nowhere has neither.
    const info = await stat(join(folder, found.name)).catch(() => undefined);
    return {
      name: found.name,
      isDir: found.isDirectory(),
      isFile: found.isFile(),
      size: found.isFile() ? info?.size ?? null : null,
      mtime: info?.mtimeMs ?? null,
    };
  }));
  return entries.sort((a, b) => (a.isDir === b.isDir ? a.name.localeCompare(b.name) : a.isDir ? -1 : 1));
};

// Domo changes one thing on the disk at a time; what is asked meanwhile waits.
// Looking whether a name is free and taking it are two steps, and so are copying
// a folder to another disk and removing it here: between them another change
// would be lost.
let last: Promise<unknown> = Promise.resolve();
export const oneAtATime = <T>(work: () => Promise<T>): Promise<T> => {
  const mine = last.then(work);
  last = mine.catch(() => undefined);
  return mine;
};

// The place of something put into a folder, which has to be there: the folder's
// own path is used, whatever link led to it.
const placeIn = async (folder: string, name: string): Promise<string> => {
  const parent = await realpath(absolute(folder));
  if (!(await stat(parent)).isDirectory()) throw new Error(`${folder} is not a folder`);
  return join(parent, name);
};

const refuseIntoItself = async (source: string, target: string): Promise<void> => {
  if ((await lstat(source)).isDirectory() && target.startsWith(`${await realpath(source)}${sep}`)) {
    throw new Error('A folder cannot be put into itself');
  }
};

const run = promisify(execFile);

// A copy keeps what its original has on it: on a Mac a lock, or the rule that keeps
// a home's Documents from being removed, and either would keep Domo from renaming
// the copy or removing it. `-R` is for the whole of a copy that is to be removed.
const loosen = async (copy: string, whole: '-R' | undefined): Promise<void> => {
  const info = await statsOf(copy);
  // These commands would change what a link points at.
  if (info === undefined || info.isSymbolicLink()) return;
  const how = whole === undefined ? [] : [whole];
  const steps: [string, string][] = [];
  if (process.platform === 'darwin') steps.push(['/usr/bin/chflags', 'nouchg,nouappnd'], ['/bin/chmod', '-N']);
  // A folder that may not be written to cannot be emptied.
  if (whole !== undefined) steps.push(['/bin/chmod', 'u+w']);
  for (const [command, change] of steps) {
    // A disk that has no such thing, as a USB stick's, refuses to have it taken
    // off. What does stand in the way is said by the rename that follows.
    await run(command, [...how, change, copy], { maxBuffer: Infinity }).catch(() => undefined);
  }
};

// Refuses a copy that lacks something of its original. Where a disk takes `Notes`
// and `notes` for one name, `cp` writes the one over the other and says nothing.
const refuseIncomplete = async (source: string, copy: string): Promise<void> => {
  if (!(await lstat(source)).isDirectory()) return;
  // A disk may write an accented letter in another of its two ways.
  const there = new Map<string, number>();
  for (const name of await readdir(copy)) there.set(name.normalize(), (there.get(name.normalize()) ?? 0) + 1);
  const entries = await readdir(source, { withFileTypes: true });
  const names = new Set(entries.map((entry) => entry.name));
  for (const entry of entries) {
    const { name } = entry;
    // `._x` holds the tags of `x` on a disk that has no place for them.
    if (name.startsWith('._') && names.has(name.slice(2))) continue;
    // A socket holds nothing, and is not copied.
    if (entry.isSocket()) continue;
    const left = there.get(name.normalize()) ?? 0;
    if (left === 0) throw new Error(`"${name}" in ${source} could not be copied: that disk may take it and another name there for one`);
    there.set(name.normalize(), left - 1);
    if (entry.isDirectory()) await refuseIncomplete(join(source, name), join(copy, name));
  }
};

// What `cp` says of a flag it could not set, and of a socket, which it leaves out
// without counting that a failure.
const flagNotSet = (line: string): boolean => line.startsWith('cp: chflags: ');
const socketLeftOut = (line: string): boolean => /^cp: .* is a socket \(not copied\)\.$/.test(line);

// The system's `cp`, since Node's leaves behind a Mac file's tags and resource fork.
const copyByCp = async (source: string, copy: string): Promise<void> => {
  try {
    await run('/bin/cp', ['-a', source, copy], { maxBuffer: Infinity });
  } catch (error) {
    const { code, stderr, message } = error as { code: unknown; stderr: string; message: string };
    const said = String(stderr ?? '').split('\n').filter((line) => line !== '');
    const failures = said.filter((line) => !flagNotSet(line) && !socketLeftOut(line));
    // A Mac marks some files, such as a compressed one or one it keeps track of, with
    // flags that a USB stick has no place for, or that only the system may set. `cp`
    // sets them last, on what it has already copied, and goes on after one it cannot
    // set. Where that is all that failed, and it ran to its end, the copy is whole.
    if (code === 1 && failures.length === 0 && said.some(flagNotSet)) return;
    throw new Error(`Not everything could be copied. ${failures[0] ?? message.split('\n')[0]}`);
  }
};

// Copied beside its place under a name of its own, and put there once it is
// whole: a copy that fails leaves nothing that looks like one, and what is removed
// then is only ever this copy.
const copyWhole = async (source: string, target: string): Promise<void> => {
  const partial = join(dirname(target), `.domo-${randomUUID()}`);
  try {
    await copyByCp(source, partial);
    await refuseIncomplete(source, partial);
    await removeSideFiles(source, partial);
    await loosen(partial, undefined);
    await refuseTaken(target);
    await rename(partial, target);
  } catch (error) {
    // Why the copy failed is what is said, whatever becomes of its half.
    await loosen(partial, '-R').catch(() => undefined);
    await rm(partial, { recursive: true, force: true }).catch(() => undefined);
    throw error;
  }
};

export const copyInto = (path: string, folder: string): Promise<void> => oneAtATime(async () => {
  const source = absolute(path);
  const target = await placeIn(folder, basename(source));
  await refuseIntoItself(source, target);
  await refuseTaken(target);
  await copyWhole(source, target);
});

// `renamed` is there for the tests, which have no second disk.
export const moveInto = (path: string, folder: string, renamed = rename): Promise<void> => oneAtATime(async () => {
  const source = absolute(path);
  const target = await placeIn(folder, basename(source));
  await refuseIntoItself(source, target);
  await refuseTaken(target);
  try {
    await renamed(source, target);
  } catch (error) {
    if (codeOf(error) !== 'EXDEV') throw error;
    // Another disk: copied there whole, and only then removed here.
    await copyWhole(source, target);
    await rm(source, { recursive: true }).catch((why) => {
      throw new Error(`All of it is now in ${dirname(target)}, but the original could not be removed whole. ${why.message}`);
    });
  }
});

export const renameTo = (path: string, name: string): Promise<void> => oneAtATime(async () => {
  checkName(name);
  const source = absolute(path);
  const target = await placeIn(dirname(source), name);
  // On a disk that takes `Notes` and `notes` for one name, the name that is
  // taken can be the file's own, being written another way.
  const [from, there] = [await lstat(source), await statsOf(target)];
  const isItself = there !== undefined && there.ino === from.ino && there.dev === from.dev
    && name.toLowerCase() === basename(source).toLowerCase();
  if (!isItself) await refuseTaken(target);
  await rename(source, target);
});

export const makeFolder = (parent: string, name: string): Promise<void> => oneAtATime(async () => {
  checkName(name);
  const target = await placeIn(parent, name);
  await refuseTaken(target);
  await mkdir(target);
});
