import { readFile, realpath } from 'node:fs/promises';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { publicPathsOf } from './access.ts';
import type { Atrium, RequestContext } from './api.ts';
import { asChamber } from './faults.ts';
import { frontOf, type Front } from './front.ts';

// A host is the folder whose package.json lists Atrium and the chambers as
// dependencies, the way a program lists libraries. A dependency is a chamber
// when its own package.json has an `atrium` field holding an object.

// What a chamber's default export must have: a handler from the Fetch API, so a
// chamber is written against Request and Response, not against node:http. Its
// full shape, start and stop included, is `Chamber` in api.ts.
export type ChamberFetch = (request: Request, context: RequestContext) => Response | Promise<Response>;

export type MountedChamber = {
  name: string;
  // The chamber's own directory, after the workspace link is followed.
  dir: string;
  // The file the chamber's package exports; none for a chamber that is a front alone.
  entry?: string;
  // The paths it serves without a login.
  publicPaths: Set<string>;
  // Serves the folder its package.json names as its front.
  front?: Front;
  // Its default export, whole; `fetch` is the part Atrium calls.
  module: unknown;
  fetch: ChamberFetch;
  start?: (atrium: Atrium) => unknown;
  stop?: () => unknown;
};

// A method of the default export, called with the export as `this`, as a method
// call on it would be.
const methodOf = (module: unknown, key: string): ((...args: never[]) => unknown) | undefined => {
  if (typeof module !== 'object' || module === null) return undefined;
  const method = (module as Record<string, unknown>)[key];
  return typeof method === 'function' ? method.bind(module) : undefined;
};

export type PackageJson = {
  name?: string;
  dependencies?: Record<string, string>;
  exports?: unknown;
  atrium?: unknown;
};

// A package.json that does not parse is named, by its real path, since JSON's
// own message (`Unexpected end of JSON input`) says nothing of which file. It
// stays a SyntaxError, which `atrium dev` waits out as a file being edited.
const readPackageJson = async (path: string): Promise<PackageJson> => {
  const text = await readFile(path, 'utf8');
  try {
    return JSON.parse(text);
  } catch (error) {
    const where = await realpath(path).catch(() => path);
    throw new SyntaxError(`${where} does not parse: ${error instanceof Error ? error.message : String(error)}`);
  }
};

const isMissing = (error: unknown): boolean =>
  error instanceof Error && 'code' in error && error.code === 'ENOENT';

const isChamber = (packageJson: PackageJson): boolean => {
  const field = packageJson.atrium;
  return typeof field === 'object' && field !== null && !Array.isArray(field);
};

// The file `exports` gives for the package itself, as an ES module import sees
// it: a string, the "." entry, or the "import", "node" or "default" condition.
// require.resolve would apply the "require" condition instead, and miss a
// chamber that exports for "import" only.
const entryOf = (exportsField: unknown): string | undefined => {
  if (typeof exportsField === 'string') return exportsField;
  if (typeof exportsField !== 'object' || exportsField === null || Array.isArray(exportsField)) {
    return undefined;
  }
  const field = exportsField as Record<string, unknown>;
  return entryOf(field['.'] ?? field.import ?? field.node ?? field.default);
};

export const readHost = async (hostRoot: string): Promise<PackageJson> => {
  try {
    return await readPackageJson(join(hostRoot, 'package.json'));
  } catch (error) {
    if (isMissing(error)) {
      throw new Error(`${hostRoot} has no package.json: run atrium in a host's folder`);
    }
    throw error;
  }
};

const readDependency = async (hostRoot: string, name: string): Promise<PackageJson> => {
  try {
    return await readPackageJson(join(hostRoot, 'node_modules', name, 'package.json'));
  } catch (error) {
    if (isMissing(error)) {
      throw new Error(`dependency ${name} is not installed in ${hostRoot}: run pnpm install`);
    }
    throw error;
  }
};

export const findChambers = async (hostRoot: string): Promise<string[]> => {
  const host = await readHost(hostRoot);
  const found: string[] = [];
  for (const name of Object.keys(host.dependencies ?? {})) {
    if (isChamber(await readDependency(hostRoot, name))) found.push(name);
  }
  return found;
};

export const mountChambers = async (hostRoot: string): Promise<MountedChamber[]> => {
  const mounted: MountedChamber[] = [];
  for (const name of await findChambers(hostRoot)) {
    // The real path leaves node_modules, which is where Node strips types.
    const dir = await realpath(join(hostRoot, 'node_modules', name));
    const packageJson = await readDependency(hostRoot, name);
    const publicPaths = publicPathsOf(name, packageJson.atrium);
    const front = await frontOf(name, dir, packageJson.atrium);
    if (packageJson.exports === undefined && front !== undefined) {
      // A front and no code of its own: Atrium answers for it.
      mounted.push({ name, dir, publicPaths, front, module: undefined, fetch: front });
      continue;
    }
    const exported = entryOf(packageJson.exports);
    if (exported === undefined) {
      throw new Error(`chamber ${name} (${dir}) exports no module: set "exports" in its package.json`);
    }
    const entry = join(dir, exported);
    let loaded: { default?: unknown };
    try {
      // As the chamber's: a timer its module sets while loading is its own.
      loaded = await asChamber(name, () => import(pathToFileURL(entry).href));
    } catch (error) {
      throw new Error(`chamber ${name} (${dir}) could not be loaded`, { cause: error });
    }
    const fetch = methodOf(loaded.default, 'fetch') as ChamberFetch | undefined;
    if (fetch === undefined) {
      throw new Error(`chamber ${name} (${dir}) has no fetch: its default export must be { fetch(request) }`);
    }
    for (const hook of ['start', 'stop']) {
      const value = (loaded.default as Record<string, unknown>)[hook];
      if (value !== undefined && typeof value !== 'function') {
        throw new Error(`chamber ${name} (${dir}) has a ${hook} that is not a function`);
      }
    }
    mounted.push({
      name,
      dir,
      entry,
      publicPaths,
      front,
      module: loaded.default,
      fetch,
      start: methodOf(loaded.default, 'start') as MountedChamber['start'],
      stop: methodOf(loaded.default, 'stop') as MountedChamber['stop'],
    });
  }
  return mounted;
};
