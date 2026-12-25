import { lstat, mkdir, rename, rm, stat, writeFile } from 'node:fs/promises';
import { basename, dirname, join, relative } from 'node:path';
import { codeOf } from './files.ts';

// The trash of Linux desktops, by the freedesktop.org Trash specification: the
// file goes into `files`, and a note of where it was into `info`.

// A file on another disk than the home folder goes into a trash at the top of its
// own, since a rename cannot cross disks; its path is then noted from there.
const trashFor = async (path: string, home: string): Promise<{ trash: string; noted: string }> => {
  const { dev } = await stat(dirname(path));
  if (dev === (await stat(home)).dev) return { trash: join(home, '.local', 'share', 'Trash'), noted: path };
  let top = dirname(path);
  while (top !== '/' && (await stat(dirname(top))).dev === dev) top = dirname(top);
  return { trash: join(top, `.Trash-${process.getuid?.()}`), noted: relative(top, path) };
};

const two = (value: number): string => String(value).padStart(2, '0');

// In local time, as the specification has it.
const stamp = (date: Date): string =>
  `${date.getFullYear()}-${two(date.getMonth() + 1)}-${two(date.getDate())}`
  + `T${two(date.getHours())}:${two(date.getMinutes())}:${two(date.getSeconds())}`;

export const xdgTrash = async (path: string, home: string): Promise<void> => {
  await lstat(path);
  const { trash, noted } = await trashFor(path, home);
  const [files, info] = [join(trash, 'files'), join(trash, 'info')];
  await mkdir(files, { recursive: true, mode: 0o700 });
  await mkdir(info, { recursive: true, mode: 0o700 });
  const note = `[Trash Info]\nPath=${noted.split('/').map(encodeURIComponent).join('/')}\nDeletionDate=${stamp(new Date())}\n`;
  // Making the note takes the name: two files called alike cannot both get it.
  for (let n = 0; ; n += 1) {
    const name = n === 0 ? basename(path) : `${basename(path)}.${n}`;
    const noteFile = join(info, `${name}.trashinfo`);
    try {
      await writeFile(noteFile, note, { flag: 'wx' });
    } catch (error) {
      if (codeOf(error) === 'EEXIST') continue;
      throw error;
    }
    try {
      // Something left there without a note, which a rename would replace.
      if (await lstat(join(files, name)).then(() => true, () => false)) {
        await rm(noteFile);
        continue;
      }
      await rename(path, join(files, name));
      return;
    } catch (error) {
      await rm(noteFile, { force: true });
      throw error;
    }
  }
};
