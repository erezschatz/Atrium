#!/usr/bin/env node
import { meetsFloor, nodeFloor } from '../src/node-version.ts';
import { readServeOptions, startAtrium, type RunningAtrium } from '../src/serve.ts';

// Run in a host's folder: mounts every chamber the host declares and serves each
// on its hostname until stopped.

if (!meetsFloor(process.version)) {
  console.error(`Atrium needs Node ${nodeFloor} or newer; this is ${process.version}.`);
  process.exit(1);
}

// Atrium owns the signals, so no chamber installs its own. The first SIGINT or
// SIGTERM stops Atrium: the server closes, then each chamber's stop runs. One
// that arrives while the chambers are starting is kept until they have started,
// so that the started ones are stopped too. A second signal ends the process at
// once, for a stop that hangs.
let atrium: RunningAtrium | undefined;
let stopping = false;

const shutdown = async (running: RunningAtrium): Promise<void> => {
  try {
    await running.close();
  } catch (error) {
    // Each chamber's stop has still run; closing the server is what failed.
    console.error(`atrium: ${error instanceof Error ? error.message : String(error)}`);
    process.exit(1);
  }
  process.exit(0);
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

try {
  atrium = await startAtrium(process.cwd(), await readServeOptions(process.env));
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
console.log(`listening on port ${atrium.port}`);
