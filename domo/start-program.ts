import { spawn } from 'node:child_process';

// Starts a program that lives on without Atrium: in a session of its own, so
// that stopping Atrium does not stop it, and with nobody reading what it prints.
// It fails only where the program could not be started at all.
export const startProgram = (command: string, args: string[], env: NodeJS.ProcessEnv): Promise<void> =>
  new Promise((resolve, reject) => {
    const program = spawn(command, args, { env, detached: true, stdio: 'ignore' });
    program.once('error', reject);
    program.once('spawn', () => {
      program.unref();
      resolve();
    });
  });
