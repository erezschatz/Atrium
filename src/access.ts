import type { PackageJson } from './chambers.ts';

// What is served without a login. Nothing is, unless it is written down: a host
// lists the chambers that are public as a whole, and a chamber lists the paths
// of its own that a browser asks for without a cookie, such as its manifest.

const publicFieldOf = (field: unknown): unknown =>
  typeof field === 'object' && field !== null ? (field as { public?: unknown }).public : undefined;

export const publicChambersOf = (host: PackageJson, chambers: { name: string }[]): Set<string> => {
  const listed = publicFieldOf(host.atrium);
  if (listed === undefined) return new Set();
  if (!Array.isArray(listed)) {
    throw new Error('the host\'s "atrium.public" must be a list of chamber names');
  }
  for (const name of listed) {
    if (!chambers.some((chamber) => chamber.name === name)) {
      throw new Error(`the host's "atrium.public" names ${name}, which is not one of its chambers`);
    }
  }
  return new Set(listed);
};

// Each path is compared whole with a request's, so it has to be written as a
// URL has it: from the slash, with no query, `..` or unescaped space.
const isPath = (value: unknown): value is string =>
  typeof value === 'string' && value.startsWith('/')
  && URL.canParse(value, 'http://chamber') && new URL(value, 'http://chamber').href === `http://chamber${value}`
  && new URL(value, 'http://chamber').pathname === value;

export const publicPathsOf = (chamber: string, atriumField: unknown): Set<string> => {
  const listed = publicFieldOf(atriumField);
  if (listed === undefined) return new Set();
  if (!Array.isArray(listed)) {
    throw new Error(`chamber ${chamber}'s "atrium.public" must be a list of paths`);
  }
  for (const path of listed) {
    if (!isPath(path)) {
      throw new Error(`chamber ${chamber}'s "atrium.public" holds ${JSON.stringify(path)}, which is not a path such as "/manifest.json"`);
    }
  }
  return new Set(listed);
};

export const isUnder = (hostname: string, domain: string): boolean =>
  hostname === domain || hostname.endsWith(`.${domain}`);

// The login's cookie reaches the domain and what hangs from it, no further. A
// chamber elsewhere could never be logged in to, so it has to be a public one,
// and that is said rather than assumed.
export const checkReachable = (
  routes: Map<string, { name: string }>,
  domain: string,
  publicChambers: Set<string>,
): void => {
  for (const [hostname, { name }] of routes) {
    if (!isUnder(hostname, domain) && !publicChambers.has(name)) {
      throw new Error(
        `chamber ${name} answers on ${hostname}, which the login for ${domain} does not reach: `
        + `name it in the host's "atrium.public", or give it a hostname under ${domain}`,
      );
    }
  }
};
