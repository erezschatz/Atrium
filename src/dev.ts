import { spawn, type ChildProcess } from 'node:child_process';
import { watch, type FSWatcher } from 'node:fs';
import { realpath } from 'node:fs/promises';
import { createServer } from 'node:net';
import { join, sep } from 'node:path';
import { readHost } from './chambers.ts';

// `atrium dev`, typed in a host's folder: the host's own start, kept running
// while its chambers are written. It runs the plain command as a child process
// and starts it again whenever a file of a chamber, of Atrium or the host's
// package.json changes. A chamber is replaced by a new process, never inside a
// running one, so a restart is what a start on the server is, but for the login:
// `--stand-in` has every request be the stand-in's.

const atriumRoot = join(import.meta.dirname, '..');
const command = join(atriumRoot, 'bin', 'atrium.ts');

// A port nothing is listening on, as the system gives one. Asked for once per
// run and handed to every start, because ATRIUM_PORT=0 would give each start a
// port of its own, and the page open in the browser would be gone at every
// saved file.
export const freePort = (): Promise<number> =>
  new Promise((resolve, reject) => {
    const probe = createServer();
    probe.once('error', reject);
    probe.listen(0, () => {
      const address = probe.address();
      probe.close(() => {
        if (address !== null && typeof address === 'object') resolve(address.port);
        else reject(new Error('the system gave no port'));
      });
    });
  });

// Whether ATRIUM_PORT is set, as the command reads it: an empty one is not.
const portGiven = (env: NodeJS.ProcessEnv): boolean => env.ATRIUM_PORT !== undefined && env.ATRIUM_PORT !== '';

// ATRIUM_PORT, when set, is used as it is, and so is ATRIUM_STOP_WAIT. Left
// unset, a stop under `atrium dev` waits one second for requests not yet
// answered and then cuts them: a change has no second signal to end a wait for
// a response that never ends, and a saved file should not wait on an open tab.
// Each counts as unset where the command would take it so: an empty
// ATRIUM_PORT, an ATRIUM_STOP_WAIT of only spaces.
export const devEnv = (env: NodeJS.ProcessEnv, port: number): NodeJS.ProcessEnv => ({
  ...env,
  ATRIUM_PORT: portGiven(env) ? env.ATRIUM_PORT : String(port),
  ATRIUM_STOP_WAIT: (env.ATRIUM_STOP_WAIT ?? '').trim() === '' ? '1' : env.ATRIUM_STOP_WAIT,
});

// An install rewrites node_modules, and git writes into .git on a mere `git
// status`; neither is a change to what runs. Nor is the .DS_Store the Finder
// writes into a folder it opens.
export const isIgnored = (file: string): boolean =>
  file.split(sep).some((part) => part === 'node_modules' || part === '.git' || part === '.DS_Store');

// What is watched besides the host's package.json: Atrium's source, and the
// folder of every dependency of the host that is linked from outside
// node_modules, which is what a workspace member is. Whether one of them is a
// chamber is not asked, because that means reading its package.json, and a
// chamber whose package.json was just saved broken must stay watched for the
// save that repairs it. A dependency that is not installed has no folder yet.
const watchedFolders = async (hostRoot: string): Promise<string[]> => {
  const folders = [join(atriumRoot, 'src'), join(atriumRoot, 'bin')];
  let names: string[] = [];
  try {
    names = Object.keys((await readHost(hostRoot)).dependencies ?? {});
  } catch {
    // The child says what is wrong with the host's package.json.
  }
  for (const name of names) {
    let folder: string;
    try {
      folder = await realpath(join(hostRoot, 'node_modules', name));
    } catch {
      continue;
    }
    // Atrium is a member too; of its folder only the source counts.
    if (folder !== atriumRoot && !isIgnored(folder)) folders.push(folder);
  }
  return folders;
};

const message = (error: unknown): string => (error instanceof Error ? error.message : String(error));

export const runDev = async (hostRoot: string, env: NodeJS.ProcessEnv): Promise<void> => {
  // A folder that is no host is said once, as the plain command says it. A
  // package.json that does not parse is a host being edited: the child says
  // what is wrong with it, and the save that repairs it is waited for, as it
  // is for one that goes missing later.
  try {
    await readHost(hostRoot);
  } catch (error) {
    if (!(error instanceof SyntaxError)) throw error;
  }

  const childEnv = devEnv(env, portGiven(env) ? 0 : await freePort());

  let child: ChildProcess | undefined;
  let watchers: FSWatcher[] = [];
  let stopping = false;
  // True while a restart is taking the child down, whose exit is then expected.
  let replacing = false;
  let timer: NodeJS.Timeout | undefined;
  // One restart at a time: each waits for the one before it.
  let last: Promise<void> = Promise.resolve();

  const alive = (running: ChildProcess | undefined): running is ChildProcess =>
    running !== undefined && running.exitCode === null && running.signalCode === null;

  const exited = (running: ChildProcess): Promise<void> =>
    new Promise((resolve) => {
      if (alive(running)) running.once('exit', () => resolve());
      else resolve();
    });

  const changed = (file: string): void => {
    if (stopping || isIgnored(file) || timer !== undefined) return;
    // An editor's save is several events; one restart answers them all.
    timer = setTimeout(() => {
      timer = undefined;
      console.log(`atrium dev: ${file} changed, starting again`);
      last = last.then(restart).catch((error) => {
        console.error(`atrium dev: ${message(error)}`);
      });
    }, 100);
  };

  // A folder that has gone is said and left out; the rest are still watched.
  const watchFolder = (folder: string, recursive: boolean, only?: string): void => {
    try {
      const watcher = watch(folder, { recursive }, (_event, file) => {
        if (file !== null && (only === undefined || file === only)) changed(join(folder, file));
      });
      // Without a listener, a watcher's error would end this process and leave
      // the child running.
      watcher.on('error', (error) => {
        console.error(`atrium dev: ${folder} is no longer watched: ${message(error)}`);
        watcher.close();
      });
      watchers.push(watcher);
    } catch (error) {
      console.error(`atrium dev: ${folder} is not watched: ${message(error)}`);
    }
  };

  const start = async (): Promise<void> => {
    for (const watcher of watchers) watcher.close();
    watchers = [];
    // The host's folder, for its package.json alone: watched by its folder so
    // that a package.json deleted and written again is still seen.
    watchFolder(hostRoot, false, 'package.json');
    for (const folder of await watchedFolders(hostRoot)) watchFolder(folder, true);
    // Its own process group, so that Ctrl-C in a terminal reaches this process
    // alone and the child gets each signal once, from here.
    const running = spawn(process.execPath, [command, '--stand-in'], {
      cwd: hostRoot,
      env: childEnv,
      stdio: ['ignore', 'inherit', 'inherit'],
      detached: true,
    });
    child = running;
    // The host's folder gone, for one: nothing was started, so there is no
    // exit to wait for.
    running.once('error', (error) => {
      console.error(`atrium dev: Atrium could not be started: ${message(error)}`);
      if (child === running) child = undefined;
      if (stopping) process.exit(1);
      console.log('atrium dev: stopped; waiting for a change');
    });
    running.once('exit', (code) => {
      if (stopping) process.exit(code ?? 1);
      // A chamber that does not load, a port in use: the child has said what.
      if (!replacing && code !== 0) console.log('atrium dev: stopped; waiting for a change');
    });
  };

  const restart = async (): Promise<void> => {
    if (stopping) return;
    if (alive(child)) {
      replacing = true;
      child.kill('SIGTERM');
      await exited(child);
      replacing = false;
    }
    if (!stopping) await start();
  };

  // The first signal is passed on, and the child stops its chambers and exits;
  // a second one is passed on too, and ends a stop that hangs. A closed
  // terminal stops the child the same way.
  const onSignal = (signal: NodeJS.Signals): void => {
    const first = !stopping;
    stopping = true;
    for (const watcher of watchers) watcher.close();
    clearTimeout(timer);
    if (!alive(child)) process.exit(0);
    // A child that a restart is taking down has had its SIGTERM and is
    // stopping its chambers; passed on, a first signal would be its second.
    if (first && replacing) return;
    child.kill(signal === 'SIGHUP' ? 'SIGTERM' : signal);
  };
  for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP'] as const) process.on(signal, onSignal);

  await start();
};
