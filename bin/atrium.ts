#!/usr/bin/env node
import { runDev } from '../src/dev.ts';
import { chamberRunning } from '../src/faults.ts';
import { meetsFloor, nodeFloor } from '../src/node-version.ts';
import { readServeOptions, startAtrium, type RunningAtrium } from '../src/serve.ts';

// Run in a host's folder: mounts every chamber the host declares and serves each
// on its hostname until stopped. `atrium dev` does the same and starts again
// whenever a file changes.

if (!meetsFloor(process.version)) {
  console.error(`Atrium needs Node ${nodeFloor} or newer; this is ${process.version}.`);
  process.exit(1);
}

const args = process.argv.slice(2);
if (args.length === 1 && args[0] === 'dev') {
  // Never returns: the watchers and the child keep this process alive, and it
  // exits from its signal handlers.
  try {
    await runDev(process.cwd(), process.env);
  } catch (error) {
    console.error(`atrium: ${error instanceof Error ? error.message : String(error)}`);
    process.exit(1);
  }
  await new Promise(() => {});
}
// What `atrium dev` starts its child with: nobody logs in.
const standIn = args.length === 1 && args[0] === '--stand-in';
if (args.length > 0 && !standIn) {
  console.error(`atrium: unknown arguments: ${args.join(' ')}. Run atrium, or atrium dev, in a host's folder.`);
  process.exit(1);
}

// Atrium owns the signals, so no chamber installs its own. The first SIGINT,
// SIGTERM or SIGHUP (the terminal it runs in was closed) stops Atrium: the server closes, then each chamber's stop runs. One
// that arrives while the chambers are starting is kept until they have started,
// so that the started ones are stopped too. A second signal ends the process at
// once, for a stop that hangs.
let atrium: RunningAtrium | undefined;
let stopping = false;
// What the command exits with once the chambers have stopped: 1 after an error
// of Atrium's own.
let exitCode = 0;

const shutdown = async (running: RunningAtrium): Promise<void> => {
  try {
    await running.close();
  } catch (error) {
    // Each chamber's stop has still run; closing the server is what failed.
    console.error(`atrium: ${error instanceof Error ? error.message : String(error)}`);
    process.exit(1);
  }
  process.exit(exitCode);
};

const onSignal = (): void => {
  if (stopping) {
    console.error('atrium: stopped before every chamber had stopped');
    process.exit(1);
  }
  stopping = true;
  if (atrium !== undefined) void shutdown(atrium);
};
process.on('SIGINT', onSignal);
process.on('SIGTERM', onSignal);
process.on('SIGHUP', onSignal);

// An error thrown outside any call Atrium made, in a timer or in a promise that
// nothing handles, reaches the process. Unhandled, it would end Atrium at once,
// with no chamber's stop. One that a chamber's code set going is that chamber's
// bug, as a throw inside its fetch is: it is printed under the chamber's name
// and Atrium goes on serving. One that no chamber's code set going is Atrium's
// own, and what state Atrium is in after it is not known: the chambers are
// stopped in order and the command exits 1.
const onFault = (what: string) => (error: unknown): void => {
  const chamber = chamberRunning();
  if (chamber !== undefined) {
    console.error(`chamber ${chamber} failed outside fetch: ${what}`, error);
    return;
  }
  console.error(`atrium: ${what} outside any chamber; stopping every chamber and ending`, error);
  exitCode = 1;
  if (stopping) return;
  stopping = true;
  if (atrium !== undefined) void shutdown(atrium);
};
process.on('uncaughtException', onFault('an uncaught exception'));
process.on('unhandledRejection', onFault('a rejected promise that nothing handles'));

try {
  atrium = await startAtrium(process.cwd(), await readServeOptions(process.env, standIn));
} catch (error) {
  // A host that is not installed, a chamber that fails, a port in use: the
  // person's to fix. The message says what; the cause is kept for a chamber's own error.
  const message = error instanceof Error ? error.message : String(error);
  console.error(`atrium: ${message}`);
  if (error instanceof Error && error.cause !== undefined) console.error(error.cause);
  process.exit(1);
}

if (stopping) {
  await shutdown(atrium);
}
if (atrium.chambers.length === 0) {
  console.log('No chambers: no dependency of this folder has an "atrium" field.');
}
const port = atrium.port === (atrium.scheme === 'https' ? 443 : 80) ? '' : `:${atrium.port}`;
for (const chamber of atrium.chambers) {
  console.log(`mounted ${chamber.name} from ${chamber.dir} at ${atrium.scheme}://${chamber.hostname}${port}/`);
}
console.log(`listening on ${atrium.address} port ${atrium.port}`);
