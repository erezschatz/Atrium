import { spawnSync } from 'node:child_process';
import { cp, mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';

// Builds a host in a temporary folder and installs it, for the tests only: a copy
// of Atrium and the fixture chambers as workspace members, under one lockfile.
// The fixtures are written at test time so that their third-party packages never
// enter Atrium's own package.json, lockfile or type check. Atrium is copied, not
// linked, because a host's install rewrites each member's node_modules, and this
// repository's own must stay as its own install left it.

const atriumRoot = join(import.meta.dirname, '..');

export type FixtureChamber = {
  name: string;
  dependencies: Record<string, string>;
  // Its chamber.ts; without one the chamber has no module and no `exports`.
  source?: string;
  // Other files of the chamber, by their path in its folder.
  files?: Record<string, string>;
  // A folder of this repository to copy as the chamber, package.json and all,
  // instead of writing one from the fields here.
  folder?: string;
  // Default "./chamber.ts" and {}; set to test other forms of each field.
  exports?: unknown;
  atrium?: unknown;
};

// `pnpm test` sets npm_execpath to the pnpm that is running; a shell whose PATH
// lacks pnpm can still run the tests that way.
const pnpm = process.env.npm_execpath ?? 'pnpm';

const made: string[] = [];

export const removeHosts = async (): Promise<void> => {
  await Promise.all(made.map((root) => rm(root, { recursive: true, force: true })));
  made.length = 0;
};

const writeJson = (path: string, value: unknown): Promise<void> =>
  writeFile(path, `${JSON.stringify(value, null, 2)}\n`);

export const makeHost = async (
  chambers: FixtureChamber[],
  otherDependencies: Record<string, string> = {},
  // The host's own `atrium` field, such as { hostnames: { ... } }.
  hostAtrium?: unknown,
): Promise<string> => {
  const root = await mkdtemp(join(tmpdir(), 'atrium-host-'));
  made.push(root);
  for (const part of ['package.json', 'src', 'bin']) {
    await cp(join(atriumRoot, part), join(root, 'atrium', part), { recursive: true });
  }
  const dependencies: Record<string, string> = { atrium: 'workspace:*', ...otherDependencies };
  for (const chamber of chambers) {
    const dir = join(root, 'chambers', chamber.name);
    dependencies[chamber.name] = 'workspace:*';
    if (chamber.folder !== undefined) {
      await cp(join(atriumRoot, chamber.folder), dir, { recursive: true });
      continue;
    }
    await mkdir(dir, { recursive: true });
    await writeJson(join(dir, 'package.json'), {
      name: chamber.name,
      private: true,
      type: 'module',
      exports: 'exports' in chamber || chamber.source === undefined ? chamber.exports : './chamber.ts',
      atrium: 'atrium' in chamber ? chamber.atrium : {},
      dependencies: chamber.dependencies,
    });
    if (chamber.source !== undefined) await writeFile(join(dir, 'chamber.ts'), chamber.source);
    for (const [path, content] of Object.entries(chamber.files ?? {})) {
      await mkdir(join(dir, dirname(path)), { recursive: true });
      await writeFile(join(dir, path), content);
    }
  }
  await writeJson(join(root, 'package.json'), {
    name: 'fixture-host',
    private: true,
    type: 'module',
    dependencies,
    atrium: hostAtrium,
  });
  // A scoped chamber, @scope/name, is written to chambers/@scope/name.
  await writeFile(join(root, 'pnpm-workspace.yaml'), "packages:\n  - atrium\n  - chambers/*\n  - 'chambers/@*/*'\n");
  const install = spawnSync(pnpm, ['install', '--prefer-offline'], { cwd: root, encoding: 'utf8' });
  if (install.status !== 0) {
    throw new Error(`pnpm install failed in ${root}:\n${install.stdout}${install.stderr}${install.error ?? ''}`);
  }
  return root;
};
