import { createHash, randomBytes } from 'node:crypto';
import { mkdirSync, renameSync, writeFileSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { dirname } from 'node:path';

// Who is logged in. A session is a random id, which only the browser's cookie
// holds, and what Atrium keeps under it: a name and when it ends. They are kept
// in one file, so that a login outlives a restart and a session can be ended.

export const sessionMs = 7 * 24 * 60 * 60 * 1000;
// A session in use is renewed once it is a day old, not at every request, so
// the file is written at most once a day for each.
const renewAfterMs = 24 * 60 * 60 * 1000;

type Session = { name: string; expires: number };

export type Sessions = {
  // Begins a session and gives its id.
  begin: (name: string) => string;
  // The name a session was begun with; undefined when there is none or it has ended.
  nameOf: (id: string) => string | undefined;
  // Gives a session its full time again if it is due; true when it did.
  renew: (id: string) => boolean;
  end: (id: string) => void;
};

// The file holds a hash of each id, so that whoever reads it cannot log in with it.
const keyOf = (id: string): string => createHash('sha256').update(id).digest('hex');

const isSession = (value: unknown): value is Session =>
  typeof value === 'object' && value !== null
  && typeof (value as Session).name === 'string' && typeof (value as Session).expires === 'number';

const readSessions = async (file: string): Promise<Map<string, Session>> => {
  let text: string;
  try {
    text = await readFile(file, 'utf8');
  } catch (error) {
    if (error instanceof Error && 'code' in error && error.code === 'ENOENT') return new Map();
    throw error;
  }
  const unreadable = `${file} does not hold Atrium's sessions; delete it, and everyone logs in again`;
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch (error) {
    throw new Error(unreadable, { cause: error });
  }
  if (typeof parsed !== 'object' || parsed === null || !Object.values(parsed).every(isSession)) {
    throw new Error(unreadable);
  }
  return new Map(Object.entries(parsed));
};

export const openSessions = async (file: string, now: () => number = Date.now): Promise<Sessions> => {
  const sessions = await readSessions(file);

  // Written in one step and synchronously: a login is rare, and two writes can
  // then never cross. The rename leaves either the old file or the new one.
  const save = (): void => {
    for (const [key, session] of sessions) {
      if (session.expires <= now()) sessions.delete(key);
    }
    mkdirSync(dirname(file), { recursive: true, mode: 0o700 });
    writeFileSync(`${file}.new`, `${JSON.stringify(Object.fromEntries(sessions), null, 2)}\n`, { mode: 0o600 });
    renameSync(`${file}.new`, file);
  };

  const find = (id: string): Session | undefined => {
    const session = sessions.get(keyOf(id));
    return session !== undefined && session.expires > now() ? session : undefined;
  };

  return {
    begin: (name) => {
      const id = randomBytes(32).toString('base64url');
      sessions.set(keyOf(id), { name, expires: now() + sessionMs });
      save();
      return id;
    },
    nameOf: (id) => find(id)?.name,
    renew: (id) => {
      const session = find(id);
      if (session === undefined || session.expires - now() > sessionMs - renewAfterMs) return false;
      session.expires = now() + sessionMs;
      save();
      return true;
    },
    end: (id) => {
      if (sessions.delete(keyOf(id))) save();
    },
  };
};
