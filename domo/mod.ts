import { readFile } from 'node:fs/promises';
import { homedir } from 'node:os';
import { extname, join } from 'node:path';
import type { Atrium, Chamber } from 'atrium';
import { apiFor, type Api } from './api.ts';
import { systemOf } from './system.ts';

// Domo: Atrium's dashboard. A chamber like any other, which the host puts on the
// bare domain by giving it that hostname.

const client = join(import.meta.dirname, 'client');

const types: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/manifest+json',
  '.svg': 'image/svg+xml',
};

// The page shows names of files, which anyone may have chosen: no script runs
// but Domo's own, and no other site can show the page inside its own to have its
// buttons clicked. The page sets styles in its markup, hence unsafe-inline there.
const policy = "default-src 'self'; style-src 'self' 'unsafe-inline'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'";

const notFound = (): Response => new Response('Not found\n', { status: 404, headers: { 'content-type': 'text/plain; charset=utf-8' } });

const clientFile = async (pathname: string): Promise<Response> => {
  const name = pathname === '/' ? 'index.html' : pathname.slice(1);
  // The client's folder is flat, so a name with a slash in it is none of its files.
  if (!/^[\w-]+\.\w+$/.test(name) || types[extname(name)] === undefined) return notFound();
  let content: Buffer<ArrayBuffer>;
  try {
    content = await readFile(join(client, name));
  } catch {
    return notFound();
  }
  return new Response(content, {
    headers: { 'content-type': types[extname(name)], 'cache-control': 'no-cache', 'content-security-policy': policy },
  });
};

let api: Api | undefined;

export default {
  start(atrium: Atrium) {
    api = apiFor(atrium, systemOf(process.platform, homedir(), process.env));
  },
  async fetch(request) {
    const { pathname } = new URL(request.url);
    if (pathname.startsWith('/api/') && api !== undefined) return api(request);
    if (request.method !== 'GET' && request.method !== 'HEAD') return notFound();
    return clientFile(pathname);
  },
} satisfies Chamber;
