import { readFile, rename, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

// What the person set up in Domo: the apps in the sidebar, and which of them
// opens which kind of file. Kept in Domo's own data folder.

export type DomoConfig = {
  apps: { id: string; name: string; path: string }[];
  // From a file's extension, with its dot, to an app's id.
  associations: Record<string, string>;
  defaultAppPath?: string;
};

const isStrings = (value: unknown): boolean =>
  typeof value === 'object' && value !== null && Object.values(value).every((part) => typeof part === 'string');

const isConfig = (value: unknown): value is DomoConfig => {
  if (typeof value !== 'object' || value === null) return false;
  const { apps, associations, defaultAppPath } = value as Partial<Record<keyof DomoConfig, unknown>>;
  return Array.isArray(apps)
    && apps.every((app) => isStrings(app) && ['id', 'name', 'path'].every((key) => key in app))
    && isStrings(associations) && !Array.isArray(associations)
    && (defaultAppPath === undefined || typeof defaultAppPath === 'string');
};

export const configIn = (dataDir: string, appFolder: string) => {
  const file = join(dataDir, 'config.json');
  return {
    read: async (): Promise<DomoConfig> => {
      let text: string;
      try {
        text = await readFile(file, 'utf8');
      } catch (error) {
        if (error instanceof Error && 'code' in error && error.code === 'ENOENT') {
          return { apps: [], associations: {}, defaultAppPath: appFolder };
        }
        throw error;
      }
      let config: unknown;
      try {
        config = JSON.parse(text);
      } catch {
        config = undefined;
      }
      // Not taken for an empty one, which the next save would then write over it.
      if (!isConfig(config)) throw new Error(`${file} does not hold Domo's settings; mend it or delete it`);
      return { defaultAppPath: appFolder, ...config };
    },
    write: async (config: DomoConfig): Promise<void> => {
      if (!isConfig(config)) throw new Error('These are not Domo\'s settings');
      await writeFile(`${file}.new`, `${JSON.stringify(config, null, 2)}\n`);
      await rename(`${file}.new`, file);
    },
  };
};
