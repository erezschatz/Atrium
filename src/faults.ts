import { AsyncLocalStorage } from 'node:async_hooks';

// Whose code is running. An error thrown in a timer, or a promise rejected with
// nothing handling it, reaches the process and not the call that set it going;
// Node keeps this context across timers, promises and events, so the command
// can still say which chamber it came from.

const running = new AsyncLocalStorage<string>();

// Runs a chamber's code, its import, start, stop or fetch, as that chamber's.
// Everything the code sets going from there carries the name.
export const asChamber = <T>(name: string, work: () => T): T => running.run(name, work);

// The chamber whose code set the current work going; undefined for Atrium's own.
export const chamberRunning = (): string | undefined => running.getStore();
