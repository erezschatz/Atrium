import type { Atrium } from 'atrium';
import { configIn, type DomoConfig } from './config.ts';
import { copyInto, listFolder, makeFolder, moveInto, oneAtATime, renameTo } from './files.ts';
import type { System } from './system.ts';

// What the page asks of Domo, under /api/. Every answer is JSON; a failure is
// { error } with a status that says so.

export type Api = (request: Request) => Promise<Response>;

const json = (data: unknown, status = 200): Response => Response.json(data, { status });

// Said to the page as it is: the person's to put right.
class Refusal extends Error {
  status: number;
  constructor(message: string, status = 400) {
    super(message);
    this.status = status;
  }
}

const bodyOf = async (request: Request): Promise<Record<string, unknown>> => {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    throw new Refusal('Invalid JSON body');
  }
  if (typeof body !== 'object' || body === null) throw new Refusal('Invalid JSON body');
  return body as Record<string, unknown>;
};

const field = (body: Record<string, unknown>, name: string): string => {
  const value = body[name];
  if (typeof value !== 'string' || value === '') throw new Refusal(`${name} is required`);
  return value;
};

// Domo moves files and starts programs, and under `atrium dev` nobody logs in, so
// a page of any other site could ask it to: a browser sends such a request, and
// only hides the answer. It does say which site the page is of, in Origin, and a
// page cannot change that. Chambers are other origins too.
const isOwnPage = (request: Request): boolean =>
  request.headers.get('origin') === new URL(request.url).origin;

export const apiFor = (atrium: Atrium, system: System): Api => {
  const config = configIn(atrium.dataDir, system.appFolder);
  const others = atrium.chambers.filter((chamber) => chamber.name !== atrium.name);

  type Route = (request: Request, url: URL) => Promise<unknown>;
  const folderAsked = (url: URL): string => url.searchParams.get('path') ?? system.home;
  const done = { ok: true };

  const routes: Record<string, Route> = {
    'GET chambers': async () => others,
    'GET home': async () => ({ home: system.home }),
    'GET desktop-apps': () => system.listApps(),
    'GET files': async (_request, url) => {
      const path = folderAsked(url);
      return { path, entries: (await listFolder(path)).filter((entry) => !entry.name.startsWith('.')) };
    },
    // With the hidden ones, for choosing a program.
    'GET files-all': async (_request, url) => {
      const path = folderAsked(url);
      return { path, entries: await listFolder(path) };
    },
    'GET config': () => config.read(),
    'PUT config': async (request) => {
      await config.write(await bodyOf(request) as DomoConfig);
      return done;
    },
    'POST exec': async (request) => {
      const body = await bodyOf(request);
      const filePath = body.filePath === undefined || body.filePath === null ? undefined : field(body, 'filePath');
      await system.launch(field(body, 'appPath'), filePath);
      return done;
    },
    'POST trash': async (request) => {
      const path = field(await bodyOf(request), 'filePath');
      await oneAtATime(() => system.trash(path));
      return done;
    },
    'POST copy': async (request) => {
      const body = await bodyOf(request);
      await copyInto(field(body, 'filePath'), field(body, 'destDir'));
      return done;
    },
    'POST move': async (request) => {
      const body = await bodyOf(request);
      await moveInto(field(body, 'filePath'), field(body, 'destDir'));
      return done;
    },
    'POST mkdir': async (request) => {
      const body = await bodyOf(request);
      await makeFolder(field(body, 'dirPath'), field(body, 'name'));
      return done;
    },
    'POST rename': async (request) => {
      const body = await bodyOf(request);
      await renameTo(field(body, 'filePath'), field(body, 'newName'));
      return done;
    },
  };

  return async (request) => {
    const url = new URL(request.url);
    const name = `${request.method} ${url.pathname.slice('/api/'.length)}`;
    if (!Object.hasOwn(routes, name)) return json({ error: 'Not found' }, 404);
    if (request.method !== 'GET' && !isOwnPage(request)) {
      return json({ error: 'Only Domo\'s own page may ask for this' }, 403);
    }
    try {
      return json(await routes[name](request, url));
    } catch (error) {
      // A folder that cannot be read, a name that is taken: said on the page.
      return json({ error: error instanceof Error ? error.message : String(error) }, error instanceof Refusal ? error.status : 400);
    }
  };
};
