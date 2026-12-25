import { linux } from './linux.ts';
import { mac } from './mac.ts';

// What differs from one machine to another: its trash, its installed apps, and
// how one is started.

export type App = { name: string; path: string; comment?: string };

export type System = {
  home: string;
  // Where choosing a program by hand begins.
  appFolder: string;
  listApps: () => Promise<App[]>;
  launch: (appPath: string, filePath?: string) => Promise<void>;
  trash: (path: string) => Promise<void>;
};

export const systemOf = (platform: NodeJS.Platform, home: string, env: NodeJS.ProcessEnv): System =>
  platform === 'darwin' ? mac(home, env) : linux(home, env);
