import { createHash, timingSafeEqual } from 'node:crypto';
import { isUnder } from './access.ts';
import type { User } from './api.ts';
import { loginPage, loggedInPage } from './login-page.ts';
import { standInUser } from './runtime.ts';
import { sessionMs, type Sessions } from './sessions.ts';

// The one login for every chamber. It is a page on the bare domain, and its
// cookie is set for that domain, so each chamber's hostname gets it too.

export type Login = { user: string; password: string };

// Whom a request comes from, undefined where nobody has logged in, and the
// cookie to send back when their session was renewed.
export type Visitor = { user: User | undefined; cookie?: string };

export type Door = {
  // Whether a request is for the login's own pages rather than for a chamber.
  isOwn: (hostname: string, target: string) => boolean;
  answer: (request: Request) => Promise<Response>;
  // Who is let through to a chamber, or the answer that turns them away. With
  // `isPublic`, everyone is.
  admit: (request: Request, isPublic: boolean) => Visitor | Response;
};

// `atrium dev`: nobody logs in, and every request is the stand-in's.
export const openDoor: Door = {
  isOwn: () => false,
  answer: () => Promise.reject(new Error('there is no login')),
  admit: () => ({ user: standInUser }),
};

const cookieName = 'atrium_session';
// More than any name, password and nothing else needs; the form can be sent by
// someone who has not logged in.
const formLimit = 10_000;

const idsIn = (request: Request): string[] =>
  (request.headers.get('cookie') ?? '').split(';')
    .map((part) => part.trim())
    .filter((part) => part.startsWith(`${cookieName}=`))
    .map((part) => part.slice(cookieName.length + 1));

// Compared as hashes, which are of one length, so that the time taken says
// nothing of how much was right.
const same = (a: string, b: string): boolean =>
  timingSafeEqual(createHash('sha256').update(a).digest(), createHash('sha256').update(b).digest());

// The form's fields, or undefined when more was sent than a login form holds.
const readForm = async (request: Request): Promise<URLSearchParams | undefined> => {
  const chunks: Uint8Array[] = [];
  let length = 0;
  for await (const chunk of request.body ?? []) {
    length += chunk.length;
    if (length > formLimit) return undefined;
    chunks.push(chunk);
  }
  return new URLSearchParams(Buffer.concat(chunks).toString('utf8'));
};

const noStore = { 'cache-control': 'no-store' };

const html = (body: string, status = 200): Response =>
  new Response(body, { status, headers: { ...noStore, 'content-type': 'text/html; charset=utf-8' } });

const text = (body: string, status: number, headers: Record<string, string> = {}): Response =>
  new Response(body, { status, headers: { ...noStore, 'content-type': 'text/plain; charset=utf-8', ...headers } });

const redirect = (location: string, cookie?: string): Response =>
  new Response(null, { status: 303, headers: { ...noStore, location, ...(cookie === undefined ? {} : { 'set-cookie': cookie }) } });

export const doorFor = (login: Login, domain: string, sessions: Sessions): Door => {
  const cookieFor = (request: Request, id: string, seconds: number): string =>
    `${cookieName}=${id}; Domain=${domain}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${seconds}`
    + (new URL(request.url).protocol === 'https:' ? '; Secure' : '');

  // The session a request carries. One begun under another ATRIUM_USER is no
  // longer anybody's.
  const sessionOf = (request: Request): string | undefined =>
    idsIn(request).find((id) => sessions.nameOf(id) === login.user);

  // Where the login is, as the browser reaches it: the request's own scheme and
  // port, which behind a proxy are not Atrium's.
  const loginUrl = (request: Request, next: string): string => {
    const url = new URL('/login', request.url);
    url.hostname = domain;
    url.searchParams.set('next', next);
    return url.href;
  };

  // Where to go after logging in, if it is an address of this Atrium's; anyone
  // can write a link to the login page with another one in it.
  const nextOf = (request: Request): string | undefined => {
    const next = new URL(request.url).searchParams.get('next') ?? '';
    if (!URL.canParse(next)) return undefined;
    const url = new URL(next);
    return /^https?:$/.test(url.protocol) && isUnder(url.hostname, domain) ? url.href : undefined;
  };

  const logIn = async (request: Request): Promise<Response> => {
    const form = await readForm(request);
    if (form === undefined) return text('Too much for a login form\n', 413);
    const userIsRight = same(form.get('username') ?? '', login.user);
    const passwordIsRight = same(form.get('password') ?? '', login.password);
    if (!userIsRight || !passwordIsRight) return html(loginPage(nextOf(request), true), 401);
    const id = sessions.begin(login.user);
    return redirect(nextOf(request) ?? '/login', cookieFor(request, id, sessionMs / 1000));
  };

  const logOut = (request: Request): Response => {
    for (const id of idsIn(request)) sessions.end(id);
    return redirect('/login', cookieFor(request, '', 0));
  };

  const answer = async (request: Request): Promise<Response> => {
    const isLogin = new URL(request.url).pathname === '/login';
    if (request.method === 'POST') return isLogin ? logIn(request) : logOut(request);
    if (!isLogin) return text('Log out with the button on /login\n', 405, { allow: 'POST' });
    if (request.method !== 'GET' && request.method !== 'HEAD') {
      return text('The login takes GET and POST\n', 405, { allow: 'GET, HEAD, POST' });
    }
    // Someone logged in is told so, not sent on to `next`: where the browser
    // keeps the cookie from the chamber's hostname, that would go round for ever.
    return html(sessionOf(request) === undefined
      ? loginPage(nextOf(request), false)
      : loggedInPage(login.user, nextOf(request)));
  };

  // A page being opened is sent to the login. Anything else, a script's fetch,
  // is told 401, since following a redirect to another hostname would only fail
  // for it. The Accept header tells the two apart; Sec-Fetch-Mode does not once
  // a chamber's service worker has sent the page's request on.
  const turnAway = (request: Request): Response => {
    const reads = request.method === 'GET' || request.method === 'HEAD';
    // An address that was posted to may answer nothing else.
    const location = loginUrl(request, reads ? request.url : new URL('/', request.url).href);
    if ((request.headers.get('accept') ?? '').includes('text/html')) return redirect(location);
    return text(`Log in first: ${location}\n`, 401, { 'x-atrium-login-required': '1' });
  };

  return {
    isOwn: (hostname, target) => hostname === domain && ['/login', '/logout'].includes(target.split('?')[0]),
    answer,
    admit: (request, isPublic) => {
      const id = sessionOf(request);
      if (id === undefined) return isPublic ? { user: undefined } : turnAway(request);
      const user = Object.freeze({ name: login.user });
      let renewed = false;
      try {
        renewed = sessions.renew(id);
      } catch (error) {
        // The session holds until its old end; the request need not fail for it.
        console.error('atrium: a session could not be renewed', error);
      }
      return renewed ? { user, cookie: cookieFor(request, id, sessionMs / 1000) } : { user };
    },
  };
};
