import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import type { Atrium, User } from './api.ts';
import type { MountedChamber } from './chambers.ts';
import { asChamber } from './faults.ts';

// The services Atrium gives each chamber besides listening: its settings, its
// data folder, its start and stop, and who is making a request.

// Atrium's own settings; never part of a chamber's config, whatever its name.
const atriumSettings = new Set(['ATRIUM_DOMAIN', 'ATRIUM_PORT', 'ATRIUM_ADDRESS', 'ATRIUM_DATA', 'ATRIUM_STOP_WAIT', 'ATRIUM_USER', 'ATRIUM_PASS', 'CERT_PATH', 'KEY_PATH']);

// A chamber's short name, as its default hostname uses it: @scope/name is name.
export const shortNameOf = (packageName: string): string => packageName.split('/').pop() ?? packageName;

// DENTRO_ for dentro, MY_APP_ for @scope/my-app.
export const envPrefixOf = (packageName: string): string =>
  `${shortNameOf(packageName).toUpperCase().replace(/[^A-Z0-9]/g, '_')}_`;

// When one prefix begins another, MY_ and MY_APP_, the variable MY_APP_KEY would
// be a setting of both chambers; Atrium refuses to start rather than guess.
export const checkPrefixes = (packageNames: string[]): void => {
  for (const a of packageNames) {
    for (const b of packageNames) {
      if (a !== b && envPrefixOf(a).startsWith(envPrefixOf(b))) {
        throw new Error(
          `chambers ${b} and ${a} would share settings: variables named ${envPrefixOf(a)}… also begin ${envPrefixOf(b)}`,
        );
      }
    }
  }
};

export const configOf = (env: NodeJS.ProcessEnv, prefix: string): Readonly<Record<string, string>> => {
  const config: Record<string, string> = {};
  for (const [key, value] of Object.entries(env)) {
    if (value !== undefined && key.startsWith(prefix) && key.length > prefix.length && !atriumSettings.has(key)) {
      config[key.slice(prefix.length)] = value;
    }
  }
  return Object.freeze(config);
};

// Each chamber's services; its data folder is made here, before any start.
export const servicesFor = async (
  routes: Map<string, MountedChamber>,
  env: NodeJS.ProcessEnv,
  dataRoot: string,
): Promise<Map<string, Atrium>> => {
  const chambers = [...routes.values()];
  checkPrefixes(chambers.map((chamber) => chamber.name));
  const listed = Object.freeze([...routes].map(([hostname, { name }]) => Object.freeze({ name, hostname })));
  const services = new Map<string, Atrium>();
  for (const chamber of chambers) {
    const dataDir = join(dataRoot, shortNameOf(chamber.name));
    await mkdir(dataDir, { recursive: true });
    services.set(chamber.name, Object.freeze({
      name: chamber.name,
      config: configOf(env, envPrefixOf(chamber.name)),
      dataDir,
      chambers: listed,
      ...(chamber.front === undefined ? {} : { front: chamber.front }),
    }));
  }
  return services;
};

// Every chamber is stopped, last started first; one that fails to stop is
// reported by name and does not keep the others from stopping.
export const stopChambers = async (chambers: MountedChamber[]): Promise<void> => {
  for (const chamber of [...chambers].reverse()) {
    try {
      await asChamber(chamber.name, () => chamber.stop?.());
    } catch (error) {
      console.error(`chamber ${chamber.name} failed to stop`, error);
    }
  }
};

// In the host's order. A chamber that fails to start stops the start: the ones
// already started are stopped again, and the error names the chamber.
export const startChambers = async (chambers: MountedChamber[], services: Map<string, Atrium>): Promise<void> => {
  const started: MountedChamber[] = [];
  for (const chamber of chambers) {
    try {
      await asChamber(chamber.name, () => chamber.start?.(services.get(chamber.name) as Atrium));
    } catch (error) {
      await stopChambers(started);
      throw new Error(`chamber ${chamber.name} failed to start`, { cause: error });
    }
    started.push(chamber);
  }
};

// The identity every request carries under `atrium dev`, where nobody logs in.
export const standInUser: User = Object.freeze({ name: 'local' });
