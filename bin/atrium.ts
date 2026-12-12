#!/usr/bin/env node
import { meetsFloor, nodeFloor } from '../src/node-version.ts';
import { readServeOptions, startAtrium } from '../src/serve.ts';

// Run in a host's folder: mounts every chamber the host declares and serves each
// on its hostname until stopped.

if (!meetsFloor(process.version)) {
  console.error(`Atrium needs Node ${nodeFloor} or newer; this is ${process.version}.`);
  process.exit(1);
}

let atrium;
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

if (atrium.chambers.length === 0) {
  console.log('No chambers: no dependency of this folder has an "atrium" field.');
}
const port = atrium.port === (atrium.scheme === 'https' ? 443 : 80) ? '' : `:${atrium.port}`;
for (const chamber of atrium.chambers) {
  console.log(`mounted ${chamber.name} from ${chamber.dir} at ${atrium.scheme}://${chamber.hostname}${port}/`);
}
console.log(`listening on port ${atrium.port}`);
