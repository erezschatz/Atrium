import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { desktopApps } from './desktop-entries.ts';
import { absolute, codeOf } from './files.ts';
import { startProgram } from './start-program.ts';
import type { System } from './system.ts';
import { xdgTrash } from './xdg-trash.ts';

// A Linux desktop. Atrium runs there as a systemd user service, outside the
// desktop's own session, which is what most of this is about.

// The compositor's variables, which the service does not have; the session
// writes them to this file when it starts (domo/README.md).
const sessionEnv = async (home: string): Promise<Record<string, string>> => {
  const text = await readFile(join(home, '.config', 'atrium', 'wayland-display'), 'utf8').catch(() => '');
  return Object.fromEntries(text.split('\n')
    .map((line) => /^([A-Za-z_]\w*)=(.*)$/.exec(line.trim()))
    .filter((match) => match !== null)
    .map((match) => [match[1], match[2]]));
};

export const linux = (home: string, env: NodeJS.ProcessEnv): System => ({
  home,
  appFolder: '/usr/bin',
  listApps: () => desktopApps(home, env),
  launch: async (appPath, filePath) => {
    const app = absolute(appPath);
    const files = filePath === undefined ? [] : [absolute(filePath)];
    // `gio` reads a desktop entry's Exec line, Terminal=true and the like.
    const [command, ...args] = app.endsWith('.desktop') ? ['gio', 'launch', app, ...files] : [app, ...files];
    const withSession = { ...env, ...await sessionEnv(home) };
    // In a scope of its own the app is not part of Atrium's service, and
    // restarting that does not end it.
    const scope = ['--user', '--scope', '--collect', '--quiet', '--slice=app.slice', '--'];
    try {
      await startProgram('systemd-run', [...scope, command, ...args], withSession);
    } catch (error) {
      if (codeOf(error) !== 'ENOENT') throw error;
      await startProgram(command, args, withSession);
    }
  },
  trash: (path) => xdgTrash(absolute(path), home),
});
