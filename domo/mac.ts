import { execFile } from 'node:child_process';
import { readdir } from 'node:fs/promises';
import { basename, join } from 'node:path';
import { promisify } from 'node:util';
import { absolute } from './files.ts';
import { startProgram } from './start-program.ts';
import type { App, System } from './system.ts';

// macOS: its own `open` and `trash` commands do the work.

const run = promisify(execFile);

// Apps in the folder and in its plain folders, one level down, as in
// /Applications/Utilities.
const appsIn = async (folder: string, deeper = true): Promise<App[]> => {
  const entries = await readdir(folder, { withFileTypes: true }).catch(() => []);
  const found = await Promise.all(entries.map(async (entry): Promise<App[]> => {
    const path = join(folder, entry.name);
    if (entry.name.endsWith('.app')) return [{ name: basename(entry.name, '.app'), path }];
    return deeper && entry.isDirectory() ? appsIn(path, false) : [];
  }));
  return found.flat();
};

export const mac = (
  home: string,
  env: NodeJS.ProcessEnv,
  // The tests' own, so that nothing of theirs reaches the real ones.
  { open = '/usr/bin/open', trash = '/usr/bin/trash', folders = ['/Applications', '/System/Applications', join(home, 'Applications')] } = {},
): System => ({
  home,
  appFolder: '/Applications',
  listApps: async () => (await Promise.all(folders.map((folder) => appsIn(folder)))).flat()
    .sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: 'base' })),
  launch: async (appPath, filePath) => {
    const app = absolute(appPath);
    const files = filePath === undefined ? [] : [absolute(filePath)];
    if (!app.endsWith('.app')) return startProgram(app, files, env);
    // `open` hands over to the system and ends at once, saying what went wrong.
    await run(open, ['-a', app, ...files]).catch((error) => {
      throw new Error(String(error.stderr || error.message).trim());
    });
  },
  trash: async (path) => {
    const file = absolute(path);
    await run(trash, ['-s', file]).catch(() => {
      throw new Error(`macOS could not move ${file} to the Trash`);
    });
  },
});
