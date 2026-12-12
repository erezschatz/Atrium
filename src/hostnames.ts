import type { PackageJson } from './chambers.ts';

// Hostnames belong to the host, not to the chamber: the same chamber can answer
// on different names in different hosts. By default a chamber answers on
// <its package name>.<domain>; the host's own `atrium.hostnames` field gives any
// chamber a full hostname of its own.

export const defaultHostname = (packageName: string, domain: string): string => {
  // A scoped package, @scope/name, answers on name.<domain>.
  const name = packageName.split('/').pop() ?? packageName;
  return `${name}.${domain}`.toLowerCase();
};

export const hostnamesOf = (host: PackageJson): Record<string, string> => {
  const field = host.atrium;
  if (field === undefined) return {};
  const hostnames = typeof field === 'object' && field !== null ? (field as { hostnames?: unknown }).hostnames : undefined;
  if (hostnames === undefined) return {};
  if (typeof hostnames !== 'object' || hostnames === null || Array.isArray(hostnames)) {
    throw new Error('the host\'s "atrium.hostnames" must map chamber names to hostnames');
  }
  for (const [name, hostname] of Object.entries(hostnames)) {
    if (typeof hostname !== 'string' || hostname === '') {
      throw new Error(`the host's "atrium.hostnames" gives ${name} no hostname`);
    }
  }
  return hostnames as Record<string, string>;
};

export const assignHostnames = <Chamber extends { name: string }>(
  chambers: Chamber[],
  domain: string,
  hostnames: Record<string, string> = {},
): Map<string, Chamber> => {
  const names = new Set(chambers.map((chamber) => chamber.name));
  for (const name of Object.keys(hostnames)) {
    if (!names.has(name)) {
      throw new Error(`the host's "atrium.hostnames" names ${name}, which is not one of its chambers`);
    }
  }
  const routes = new Map<string, Chamber>();
  for (const chamber of chambers) {
    const hostname = (hostnames[chamber.name] ?? defaultHostname(chamber.name, domain)).toLowerCase();
    const taken = routes.get(hostname);
    if (taken !== undefined) {
      throw new Error(`chambers ${taken.name} and ${chamber.name} would both answer on ${hostname}`);
    }
    routes.set(hostname, chamber);
  }
  return routes;
};
