import { readdir, readFile, stat } from 'node:fs/promises';
import { isAbsolute, join } from 'node:path';
import type { App } from './system.ts';

// The apps installed on a Linux desktop, from their `.desktop` files.

// The person's own first, then the system's. A service usually has no
// XDG_DATA_DIRS, so Flatpak's folders are named here.
const applicationFolders = (home: string, env: NodeJS.ProcessEnv): string[] => {
  const folders = [
    env.XDG_DATA_HOME || join(home, '.local', 'share'),
    join(home, '.local', 'share', 'flatpak', 'exports', 'share'),
    ...(env.XDG_DATA_DIRS || '/usr/local/share:/usr/share').split(':').filter((folder) => folder !== ''),
    '/var/lib/flatpak/exports/share',
  ];
  return [...new Set(folders)].map((folder) => join(folder, 'applications'));
};

// The [Desktop Entry] group's keys; what follows it is for other uses.
export const parseDesktopEntry = (text: string): Record<string, string> => {
  const entry: Record<string, string> = {};
  let inEntry = false;
  for (const line of text.split('\n').map((raw) => raw.trim())) {
    if (line.startsWith('[')) {
      if (inEntry) break;
      inEntry = line === '[Desktop Entry]';
    } else if (inEntry && !line.startsWith('#') && line.indexOf('=') > 0) {
      const at = line.indexOf('=');
      entry[line.slice(0, at).trim()] = line.slice(at + 1).trim();
    }
  }
  return entry;
};

const isInstalled = async (program: string, env: NodeJS.ProcessEnv): Promise<boolean> => {
  const places = isAbsolute(program) ? [program] : (env.PATH ?? '/usr/bin:/bin').split(':').map((folder) => join(folder, program));
  const found = await Promise.all(places.map((place) => stat(place).then((info) => info.isFile(), () => false)));
  return found.includes(true);
};

export const desktopApps = async (home: string, env: NodeJS.ProcessEnv): Promise<App[]> => {
  // By the entry's id, its path with dashes: the first folder to have one wins.
  const apps = new Map<string, App | undefined>();
  for (const folder of applicationFolders(home, env)) {
    const names = await readdir(folder, { recursive: true }).catch(() => []);
    for (const name of names.filter((found) => found.endsWith('.desktop'))) {
      const id = name.replaceAll('/', '-');
      if (apps.has(id)) continue;
      const path = join(folder, name);
      const entry = parseDesktopEntry(await readFile(path, 'utf8').catch(() => ''));
      const isShown = entry.Type === 'Application' && Boolean(entry.Name) && Boolean(entry.Exec)
        && entry.NoDisplay !== 'true' && entry.Hidden !== 'true'
        && (!entry.TryExec || await isInstalled(entry.TryExec, env));
      // One that is hidden still hides the system's entry of the same id.
      apps.set(id, isShown ? { name: entry.Name, path, comment: entry.Comment } : undefined);
    }
  }
  return [...apps.values()].filter((app) => app !== undefined)
    .sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: 'base' }));
};
