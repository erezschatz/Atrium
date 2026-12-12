#!/usr/bin/env node
import { mountChambers } from '../src/chambers.ts';
import { meetsFloor, nodeFloor } from '../src/node-version.ts';

// Run in a host's folder: loads every chamber the host declares and says so.
// Serving them is task 03.

if (!meetsFloor(process.version)) {
  console.error(`Atrium needs Node ${nodeFloor} or newer; this is ${process.version}.`);
  process.exit(1);
}

let chambers;
try {
  chambers = await mountChambers(process.cwd());
} catch (error) {
  // A host that is not installed, or a chamber that fails, is the person's to fix:
  // the message says what, and the cause is kept for the chamber's own error.
  const message = error instanceof Error ? error.message : String(error);
  console.error(`atrium: ${message}`);
  if (error instanceof Error && error.cause !== undefined) console.error(error.cause);
  process.exit(1);
}
if (chambers.length === 0) {
  console.log('No chambers: no dependency of this folder has an "atrium" field.');
}
for (const chamber of chambers) {
  console.log(`mounted ${chamber.name} from ${chamber.dir}`);
}
