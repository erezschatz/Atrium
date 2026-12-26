import { readFile, realpath, stat } from 'node:fs/promises';
import { extname, join, resolve, sep } from 'node:path';
import { rolldown } from 'rolldown';

// A chamber's front: the folder its package.json names as `atrium.front`, served
// to the browser as it is written. A TypeScript file asked for by its own name
// is answered with that file and all it imports as one JavaScript module, so a
// page says <script type="module" src="/app.ts"> and nobody runs a build.

export type Front = (request: Request) => Promise<Response>;

const types: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.ts': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json',
  '.webmanifest': 'application/manifest+json',
  '.xml': 'application/xml',
  '.txt': 'text/plain; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
};

const refused = (status: number, text: string, headers: Record<string, string> = {}): Response =>
  new Response(`${text}\n`, { status, headers: { 'content-type': 'text/plain; charset=utf-8', ...headers } });

// Where a path really leads, links followed and each name spelled as the disk has
// it, or undefined where that is nothing inside `folder`. The Mac's disk finds
// app.ts under /APP.ts too; one file has to be known by one path.
const realIn = async (folder: string, path: string): Promise<string | undefined> => {
  try {
    const real = await realpath(path);
    return real.startsWith(folder + sep) ? real : undefined;
  } catch {
    return undefined;
  }
};

const realFileIn = async (folder: string, path: string): Promise<string | undefined> => {
  const real = await realIn(folder, path);
  return real !== undefined && (await stat(real)).isFile() ? real : undefined;
};

// The file a URL's path names in the folder, or undefined where it can name
// none. Each part is decoded by itself, so an escaped slash cannot make two of
// one; a part that begins with a dot is `..` or a hidden file such as .env.
const fileOf = (folder: string, pathname: string): string | undefined => {
  let parts: string[];
  try {
    parts = pathname.split('/').map(decodeURIComponent);
  } catch {
    return undefined;
  }
  if (parts.some((part) => part.startsWith('.') || /[/\\\0]/.test(part))) return undefined;
  return join(folder, ...parts, pathname.endsWith('/') ? 'index.html' : '');
};

const bundle = async (chamberDir: string, entry: string): Promise<string> => {
  const build = await rolldown({
    input: entry,
    cwd: chamberDir,
    platform: 'browser',
    // A package that is not found is only a warning to the bundler, which leaves
    // the import for the browser to fail on. Here it is an error, said by name.
    onLog: (level, log, handle) => handle(log.code === 'UNRESOLVED_IMPORT' ? 'error' : level, log),
  });
  try {
    // One file, whatever is imported on demand: a second one would need a URL.
    const { output } = await build.generate({ format: 'es', codeSplitting: false });
    return output[0].code;
  } finally {
    await build.close();
  }
};

export const frontOf = async (chamber: string, chamberDir: string, atriumField: unknown): Promise<Front | undefined> => {
  const named = (atriumField as { front?: unknown }).front;
  if (named === undefined) return undefined;
  // The whole package is not a front: it would serve the chamber's server code.
  const folder = typeof named === 'string' ? await realIn(chamberDir, resolve(chamberDir, named)) : undefined;
  if (folder === undefined || !(await stat(folder)).isDirectory()) {
    throw new Error(`chamber ${chamber}'s "atrium.front" is ${JSON.stringify(named)}, which is not a folder inside ${chamberDir}`);
  }

  // Each bundle is made once per process: `atrium dev` starts a new one at every
  // change. One that failed is not kept, so that the next request tries again.
  const bundles = new Map<string, Promise<string>>();
  const bundled = (entry: string): Promise<string> => {
    const kept = bundles.get(entry);
    if (kept !== undefined) return kept;
    const made = bundle(chamberDir, entry);
    bundles.set(entry, made);
    made.catch(() => bundles.delete(entry));
    return made;
  };

  return async (request) => {
    if (request.method !== 'GET' && request.method !== 'HEAD') {
      return refused(405, 'Method not allowed', { allow: 'GET, HEAD' });
    }
    const asked = fileOf(folder, new URL(request.url).pathname);
    let file = asked === undefined ? undefined : await realFileIn(folder, asked);
    if (file === undefined) {
      // A page the front's own code makes from the address. Only a page: a
      // missing script answered with HTML would fail further from its cause.
      const isPage = (request.headers.get('accept') ?? '').includes('text/html');
      if (isPage) file = await realFileIn(folder, join(folder, 'index.html'));
      if (file === undefined) return refused(404, 'Not found');
    }
    const extension = extname(file).toLowerCase();
    const content = extension === '.ts' ? await bundled(file) : await readFile(file);
    return new Response(content, {
      headers: { 'content-type': types[extension] ?? 'application/octet-stream', 'cache-control': 'no-cache' },
    });
  };
};
