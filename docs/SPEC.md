# Atrium — specification

When this file and the code disagree, fix one of them in the same commit.

Written 2026-12-09 at kickoff (`tasks/00-skeleton-and-documentation.md`) and kept true
since. What runs today is described as it runs: the runtime and its API, `atrium dev`,
Dentro as a chamber (tasks 02 to 06, and the fixes of tasks 11 to 16), the login (task
07), Domo (task 08), and chambers' fronts (task 09). What is still to be built says so
and names its task. Each open point names the task that settles it, or is a line of `docs/PLAN.md`
under *Not in scope*.

## Why this project exists

The maintainer runs a number of small web apps of their own. Run separately, each owns a server, a
port, a login and its own copy of the same libraries. Atrium is the thing that runs them
together, and the idea behind it, in the maintainer's words:

> a runtime that imports applications like you import libraries

Importing a chamber (an app) means **one process and one dependency tree**.

There was an Atrium before this one, on Deno (`docs/DENO-ATRIUM.md`). It is replaced for
two reasons.

1. **Deno is ending.** In October 2026 the Deno company's team joined Cloudflare. The
   runtime gets about a year of bug-fix and security releases, after which Deno-led
   development stops (announcement: deno.com/blog/cloudflare; The Register, 2026-10-16).
2. **It was a host, not a runtime.** By the maintainer's own assessment the Deno version "wasn't
   really a runtime as much as a multi-tenant host": chambers were symlinked in, their
   dependencies were added by hand "from inside" Atrium, and nothing in a chamber ever
   called Atrium.

So this is a rewrite to the idea, not a port of the code. Code size is not a criterion.

There is no urgency. The outer bound is the end of Deno's releases, about October 2027.

## Scope

**Phase 1** ends with Atrium running on the Mac: the runtime, its `dev` command, Dentro
as the first real chamber, login, Domo, and fronts bundled by the runtime. It closes with
a local final run (`tasks/10-final-run.md`).

Explicitly not phase 1 (each is a `Not in scope:` line in a decision, listed in
`docs/PLAN.md`):

- deploying to the server, and retiring Deno Atrium there (phase 2);
- a browser-side runtime API (front code asking Atrium who the person is, or to store
  something);
- mounting or updating a chamber while Atrium keeps running;
- turning Yubin, Bract and Boxing-Clever into chambers (each in its own repository,
  after task 06);
- Lar, the launcher and the desktop's start page as a part of its own (task 20). *Domo*
  names the file manager; until there is a Lar, it carries the launcher too.

Which apps are chambers: Boxing-Clever, Dentro, Yubin, Bract. Mandy is not one and never
was. Turning an app into a chamber is work in that app's own repository. Dentro's is
part of phase 1, as the first real chamber; the others follow it.

## What a chamber is

A chamber is a **package**. It has a `package.json` with a name and its own declared
dependencies, and it exports what Atrium mounts. Atrium never keeps a list of what its
chambers need.

All chambers and Atrium are installed by **one install with one lockfile**, into one
process: a pnpm workspace whose root is a **host** (task 02, which proved it for
TypeScript chambers).

**The host.** A folder of the maintainer's, not the Atrium repository, plays the part of the
program that imports libraries. Its `package.json` lists `atrium` and each chamber as
dependencies (`workspace:*`); its `pnpm-workspace.yaml` points at their folders, which
may sit anywhere, such as `~/dev/Atrium` and `~/dev/Dentro`, by paths relative to the
host (pnpm does not resolve an absolute one); its `pnpm-lock.yaml` is the one lockfile.
`pnpm install` and then `pnpm exec atrium` in that folder start Atrium.

On the Mac the host names the checkouts the work is done in, Atrium's included. On the
server, Atrium is to be a clone of its repository, updated by pulling, with nothing
pushed from it and no install but the host's; how the server's host holds its chambers
is phase 2's (`docs/PLAN.md`, *Not in scope*). The host's folder is not a repository: its
lockfile, the only file that fixes the versions of a chamber's dependencies, is kept on
the Mac alone, and a host made again resolves them anew (task 17).

```
~/atrium-host/
  package.json          dependencies: { "atrium": "workspace:*", "dentro": "workspace:*" }
  pnpm-workspace.yaml   packages: [ "../dev/Atrium", "../dev/Dentro" ]
  pnpm-lock.yaml
```

**What a chamber's package says.** An `atrium` field in its `package.json` (an object,
often empty; an array, `null` or a string does not count) marks it as a chamber. It can
hold `public` (*What is public*, below) and `front` (*The front*, below). Its
`exports` names a TypeScript module whose default export is the chamber: as a string, or
under `"."`, `"import"`, `"node"` or `"default"`. Task 03 gives that default export its
shape.

```json
{ "name": "dentro", "type": "module", "exports": "./chamber.ts", "atrium": {},
  "dependencies": { "jsdom": "25.0.1" } }
```

**How Atrium finds them.** The chambers are the host's `dependencies` whose own
`package.json` has the `atrium` field, in the order the host lists them; nothing else is
scanned. Atrium follows each one's link in the host's `node_modules` to its folder, takes
the file its `exports` names there, and imports it into its own process. A host that is
not installed, a chamber with neither `exports` nor a front and a chamber that throws while loading each
stop the start with a line naming it; a `package.json` that does not parse, the host's
or a dependency's, stops it with a line naming that file.

**What was found** (task 02, Node 26.14.0, pnpm 12.28.0):

- Node does not strip types under `node_modules`. A workspace chamber is linked there,
  and Node follows the link to the chamber's own folder, where it does strip them. So a
  chamber has to be a workspace member, not a package installed from a registry or git.
- Two chambers that declare the same version of a package share one copy, one module
  instance in the process. A different version is a second copy, loaded beside it.
- The host's install rewrites each member's `node_modules` to point into the host's
  store, Atrium's own included. A checkout belongs to one install at a time. A
  chamber's checkout has no other (task 05, *Developing a chamber* below). Atrium's
  checkout on the Mac has one of its own as well, for its tests and type check: to take
  `~/dev/Atrium` back after a host's install, `pnpm install --force` in it; a plain
  `pnpm install` there says "Already up to date" and leaves the links pointing into the
  host (seen 2026-12-12). Before starting the host again, run its `pnpm install`. That
  is the cost of a checkout that is worked on and a member of the host at once, and it
  is the Mac's alone (task 17).
- Atrium's `prepare` script runs in the host's install too; it sets the git hook only
  where the folder has its own `.git`.

A chamber may be front-only: a package that names a front and has no `exports`. Atrium
answers for it from its front (task 09). One that has `exports` needs a `fetch`; without
it the start stops with a line naming the chamber (task 16).

## What Atrium gives a chamber

Atrium is a runtime in both directions: it calls the chamber, and the chamber calls it.
A chamber has no server code of its own.

The API starts with what the existing chambers already do for themselves, and nothing
else is added until a second chamber needs it:

| Service | What the chamber stops doing |
| --- | --- |
| Listening | owning a server, a port, TLS |
| Config | reading the environment directly |
| Lifecycle | installing its own signal handlers (`start` / `stop` hooks instead) |
| Identity and data | wrapping its own auth; choosing its own data paths |

Listening is settled by `tasks/03-serve-and-dispatch.md`, the other three by
`tasks/04-the-runtime-api.md`.

**Listening** (task 03). A chamber's default export has a `fetch` taking a Fetch API
`Request` and returning a `Response`, or a promise of one; Atrium owns the server and
calls it. Anything else on the default export is the chamber's own.

```ts
// chamber.ts
export default {
  fetch: async (request: Request): Promise<Response> => new Response('hello'),
};
```

The chamber sees the request as the browser sent it: its full URL, with the scheme the
browser used, method, headers and body. Its `Set-Cookie` headers reach the browser one
by one. A request's body is taken from the connection only as the chamber reads it.
Whatever of it the chamber has not read when its answer is sent is thrown away, as Node
does, and the connection stays usable; a read after that rejects with an error saying
so. A client that goes away mid-body makes the chamber's read reject.

`request.signal` tells the chamber that whoever asked has gone (task 15). It aborts when
the connection closes before the whole answer has gone out: the client left while the
chamber was still working or part-way through the response, a stop cut the connection
(`ATRIUM_STOP_WAIT`), or Atrium closed it because the chamber's own body stream failed.
It never aborts for a request answered in full, though the connection closes later. A
connection closed first is an ordinary event, a closed tab or a reload, and is logged in
one line with no stack: `response to <method> <hostname><path> not completed: the
connection closed first`. A body stream of the chamber's that fails on its own is a
fault, logged as `response to … broke off` with its error. A chamber may stop by
throwing what the aborted signal gave it, as `request.signal.throwIfAborted()` does and
a `fetch` of its own that was handed the signal: that is not logged as a failure, only
the one line is. Any other error it throws then is logged as its own.

If `fetch` throws, or returns something that is not a `Response`, Atrium logs it
under the chamber's name and answers 500; other requests are unaffected.

**A failure outside `fetch`** (task 14). A chamber can also throw where no call of
Atrium's is there to catch it: in a timer it set, or in a promise that nothing handles.
Such an error is printed with its stack under the chamber's name, as `chamber <name>
failed outside fetch: an uncaught exception` or `… a rejected promise that nothing
handles`, and Atrium goes on serving every chamber, that one included; the chamber is
not stopped or started again. Atrium knows whose error it is because it runs each
chamber's code, the loading of its module, its `start`, its `stop` and each `fetch`,
under the chamber's name, and Node carries that name into the timers, promises and
events the code sets going. An error that carries no chamber's name is Atrium's own, and
the state Atrium is in after it is not known: it is printed with its stack as `atrium:
an uncaught exception outside any chamber; stopping every chamber and ending` (or `a
rejected promise that nothing handles outside any chamber; …`), each chamber's `stop`
runs as it does on a signal, and the command exits 1. That stop is already under way,
so if it hangs the first signal ends Atrium at once; a stop that a signal started is
ended by a second signal. Under `atrium dev` that Atrium is
started again at the next change; under plain `atrium` nothing starts it again.

**Hostnames.** A chamber answers on `<package name>.<domain>` (for a scoped package,
the part after the `/`). The host can give any chamber a full hostname of its own:

```json
"atrium": { "hostnames": { "boxing-clever": "boxingclever.com" } }
```

in the host's `package.json`. A hostname for a dependency that is not a chamber, or two
chambers on one hostname, stops the start. The bare domain can be given like any other,
as it is to Domo. A request for a hostname that no chamber has, the bare domain included
where none has it, is answered 404 and reaches no chamber. A request whose `Host` header no URL can be made of, such as one with port
99999, is answered 400, reaches no chamber and is not logged (task 16).

**The login** (task 07). One name and password, `ATRIUM_USER` and `ATRIUM_PASS`, for
every chamber. The login page is `/login` on the bare domain, `ATRIUM_DOMAIN`; `/login`
and `/logout` there are Atrium's own, and on a chamber's hostname they are the chamber's.

- A page opened without a session (a request whose `Accept` names `text/html`) is
  sent to the login, and back to its address afterwards; one that was posted leads back
  to the chamber's front page. Any other request is answered 401 with the header
  `X-Atrium-Login-Required: 1`. Atrium adds nothing to a chamber's pages, so what a page
  left open does at a 401 is the chamber's to say. A browser sends no cookie with a CORS
  preflight, so that is a 401 too: a page of one chamber cannot make a call that needs
  one to another private chamber.
- The session is a random id in the cookie `atrium_session`, set for the domain, which
  the browser sends to every chamber under it; `HttpOnly`, `SameSite=Lax`, and `Secure`
  over https. Atrium keeps a hash of each id, its name and its end in
  `<data folder>/.atrium/sessions.json`, so a login outlives a restart.
- A session lasts seven days from its last renewal; one in use is renewed at most once
  a day. `/login` shows someone logged in a button that ends that session alone. To end
  them all, after a changed password for one, delete the file while Atrium is stopped.
  A changed `ATRIUM_USER` ends them by itself. A file that does not hold sessions stops
  the start with a line naming it.

**What is public** (task 07). Nothing is served without a login unless it is listed:

```json
"atrium": { "public": ["blog"] }
"atrium": { "public": ["/manifest.json", "/icon-192.png"] }
```

The first, in the host's `package.json`, names chambers that are public as a whole. The
second, in a chamber's, lists paths of its own served to anyone, for `GET` and `HEAD`: a
browser may ask for an app's manifest and icons without the cookie, and an app is not
installable without them. A path is compared whole, without the query. A public chamber
is still told who is asking when they have logged in. A chamber on a hostname outside
the domain, where the cookie does not reach, has to be a public one; if it is not, or
if either list names something wrong, the start stops with a line saying so.

**The front** (task 09). A chamber's front end is a folder inside its package, named in
its `package.json`, and Atrium serves it as it is written. Nobody runs a build:

```json
"atrium": { "front": "./front" }
```

```html
<script type="module" src="/app.ts"></script>
```

- A `.ts` file asked for by its name is answered as JavaScript: that file and all it
  imports, packages the chamber declares and files elsewhere in its folder included, as
  one module. Only a `.ts` file is an entry: a `.tsx` file is bundled where one imports
  it, and CSS is linked by the page. Enums, namespaces and parameter properties work
  here; decorators only with `experimentalDecorators` in the chamber's `tsconfig.json`,
  without which they reach the browser as they are. A package that asks for
  `process.env.NODE_ENV` is told `development`, under `atrium` too.
- Any other file is sent as it is. A path that ends in a slash is the `index.html` of
  that folder. What is not there is answered with the front's own `index.html` if a page
  was asked for (a request whose `Accept` names `text/html`), so that front code can
  make pages from addresses, and with 404 if not. Any method but `GET` and `HEAD` is a
  405.
- A path with a part that begins with a dot is never served, nor anything outside the
  front, a link that leads out of it included, but for what a `.ts` file in it imports. A front that is not a folder inside the
  package stops the start with a line naming it.
- A chamber with handlers of its own sees every request first and hands on what it likes:
  `atrium.front(request)`, from what its `start` is given. A front-only chamber has no
  code at all.
- The login and `atrium.public` hold for a front as for anything else a chamber serves.
- A bundle is made when first asked for and kept until Atrium stops; other files are read
  at every request. `atrium dev` starts again at a change, so there a reload shows it;
  under `atrium` a changed `.ts` file shows after a restart.
- A front that does not bundle, for a package not found or a line that does not parse, is
  a 500, logged under the chamber's name with the file and the place. Types are not
  checked: that is the chamber's own `tsc`, with the browser's types in its settings.

**The runtime API** (task 04). Atrium hands each chamber its own services; a chamber
imports nothing from Atrium but types, `import type { Chamber } from 'atrium'`, from
`src/api.ts`, and lists `atrium` among its development dependencies for them. This
chamber uses all of it:

```ts
// chamber.ts
import { readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { Chamber } from 'atrium';

let file = '';
let note = '';

export default {
  async start(atrium) {
    file = join(atrium.dataDir, 'note.txt');
    note = await readFile(file, 'utf8').catch(() => atrium.config.GREETING ?? 'hello');
  },
  async stop() {
    await writeFile(file, note);
  },
  async fetch(request, { user }) {
    if (request.method === 'POST') note = await request.text();
    return new Response(`${note}, ${user?.name ?? 'whoever you are'}\n`);
  },
} satisfies Chamber;
```

| Name | What it is |
| --- | --- |
| `Chamber` | the default export's shape: `start` and `stop`, both optional, and `fetch` |
| `start(atrium)` | called once per chamber, in the host's order, before Atrium listens. One that throws stops the start with `chamber <name> failed to start`, and the chambers already started are stopped |
| `stop()` | called once per chamber when Atrium shuts down (Ctrl-C, `SIGTERM`, or `SIGHUP` from a closed terminal), last-started first: after the server has stopped taking requests and every request already given to a chamber has been answered, its body sent. One that throws is logged by name and the others still stop. A signal while the chambers are starting is kept until they have started, then they are stopped; a second signal ends Atrium at once, for a `stop` or a response that hangs. With `ATRIUM_STOP_WAIT` set, as it is under `atrium dev`, the wait for answers has a limit, under plain `atrium` too, and a chamber whose body stream is cut hears its `cancel` before its `stop` if it comes within 100 ms of the cut |
| `Atrium` | what `start` is given: `name`, `config`, `dataDir` and, where it names one, `front`, for this chamber only, and `chambers` |
| `chambers` | every chamber mounted, this one included, in the host's order: `{ name, hostname }`, the package name and where it answers (task 08) |
| `config` | the environment variables named after the chamber, the prefix taken off: `NOTES_GREETING` is `config.GREETING` for `notes`. The prefix is the package name after any `/`, upper-cased, with every character other than a letter or digit made `_`, then `_`: `@scope/my-app` reads `MY_APP_`. Atrium's own settings below never appear. Two chambers whose prefixes overlap (`MY_` and `MY_APP_`) stop the start |
| `front(request)` | answers from the chamber's front (*The front*, above); there only when its `package.json` names one (task 09) |
| `dataDir` | the chamber's own folder, `<data folder>/<package name after any />`, made before `start` |
| `fetch(request, { user })` | the request and who made it, a `User`; `undefined` only where Atrium serves someone who has not logged in: a public chamber or a public path |
| `User` | `{ name }`: the name that logged in, or under `atrium dev` the stand-in, named `local` |

A chamber's module is imported once per process: state it keeps at module level lasts
across a `close` and a new start in the same process, as in the tests. The command
starts once per process.

**Atrium's own settings,** from the environment, under Deno Atrium's names
(`ATRIUM_ADDRESS`, `ATRIUM_DATA` and `ATRIUM_STOP_WAIT` are new here; its
`ATRIUM_SECRET` is no longer read):

| Variable | Default | What it is |
| --- | --- | --- |
| `ATRIUM_DOMAIN` | `atrium.localhost` | the domain chambers' default hostnames hang from; every name under `localhost` resolves to this machine without any setup. Plain `localhost` can be set, but Firefox and Chromium do not share a cookie across its subdomains, so there a login does not reach the chambers (task 07) |
| `ATRIUM_PASS` | none: without it `atrium` does not start | the password of the login; `atrium dev` needs none |
| `ATRIUM_USER` | `admin` | the name that logs in, and the one chambers are given |
| `CERT_PATH`, `KEY_PATH` | unset | a certificate and key in PEM: given both, Atrium serves HTTPS; given neither, plain HTTP |
| `ATRIUM_PORT` | 443 with a certificate, 80 without; a free one under `atrium dev` | the one port Atrium listens on, in digits only (`1e3` stops the start); `0` picks a free one at every start |
| `ATRIUM_ADDRESS` | `127.0.0.1` | the IP address of the one interface Atrium listens on (task 12). By default that is the loopback, under `atrium` and `atrium dev` alike: only this machine reaches a chamber. `0.0.0.0` is every IPv4 interface, `::` every interface; a name, `localhost` included, stops the start |
| `ATRIUM_STOP_WAIT` | unset; `1` under `atrium dev` | how many seconds a stop waits for requests not yet answered (task 13). Unset, it waits for all of them, and a response that never ends holds the stop until a second signal. Set, the connections of those still unanswered when it has passed are cut, with a line saying how many, and the chambers are then stopped. A request still unanswered then, slow or never to be answered, is no longer waited for, so its chamber's `stop` can run while that `fetch` is pending. `0` cuts at once; only spaces counts as unset |
| `ATRIUM_DATA` | `data` in the host's folder | the folder that holds each chamber's data folder, and Atrium's own, `.atrium`, with the sessions; a relative path is taken from where Atrium is started |

Each of these set to an empty string counts as not set, as a shell's `ATRIUM_PORT=`
leaves it, and takes its default (task 16); `atrium dev` reads them the same way.

Behind a proxy that ends TLS (plain HTTP), the first value of `X-Forwarded-Proto` decides
whether the chamber sees `https`; only `https` counts. Over Atrium's own TLS the chamber
always sees `https`. The `Host` header names the chamber; `X-Forwarded-Host` is not read,
so the proxy has to pass `Host` through. A proxy on the same machine reaches Atrium on
the loopback; one on another machine, or a server where Atrium holds the certificate
itself, needs `ATRIUM_ADDRESS` set.

**`atrium dev`** (task 05). A chamber runs under Atrium everywhere, including on the
machine it is written on, and always as a member of a host; there is no mode in which a
chamber runs without Atrium. In the host's folder, `pnpm exec atrium dev` is the host's
own start, kept running while the chambers are written:

- it mounts and serves every chamber the host lists, as `atrium` does, at
  `http://<name>.atrium.localhost:<port>/`. With no `ATRIUM_PORT` the port is a free one the
  system gives: taken once, printed in the `mounted` lines, and kept each time Atrium
  is started again, so the open page stays where it is. It differs from one run of
  `atrium dev` to the next, and a browser keeps a page's own storage (`localStorage`, a
  service worker) per port, so a chamber that needs those kept sets `ATRIUM_PORT`;
- it starts Atrium again, as a new process, whenever a file changes in a chamber's
  folder, in Atrium's `src` or `bin`, or the host's `package.json`; the chambers being
  replaced are stopped first. A response still open then, such as an event stream or a
  long download, is waited for one second and cut (`ATRIUM_STOP_WAIT`, which
  `atrium dev` sets to `1` unless it is set already), so an open tab does not hold a
  restart; the page has to ask again. A chamber's folder here is the folder of any dependency of
  the host that is a workspace member, chamber or not, so one whose `package.json` was
  saved broken is still watched. Changes under `node_modules` and `.git`, and to a
  `.DS_Store` the Finder writes, are not counted. A chamber that writes into its own folder would start itself again, so it
  writes into its `dataDir`;
- a chamber that fails to load, or anything else that stops the start, is printed and
  `atrium dev` waits for the next change. An install changes nothing that is watched:
  after `pnpm install` for a dependency that was missing, save a watched file or start
  `atrium dev` again. Typed in a folder with no `package.json`, it says so and ends;
- Ctrl-C stops the chambers and then Atrium, as for `atrium`; a second one ends a stop
  that hangs. One that arrives while a change is replacing the chambers lets their stop
  finish and starts nothing;
- nobody logs in: every request's user is the stand-in, on public chambers and paths
  too, so what a chamber does for someone not logged in shows only under `atrium`. With
  `ATRIUM_ADDRESS` set, a chamber under `atrium dev` is open to anyone on that network,
  as the stand-in. `atrium dev` starts its child as `atrium --stand-in`, which is the
  plain command without the login.

**Domo** (task 08). Atrium's dashboard, in `domo/`: the chambers, a file manager with two
panels, and a launcher for the apps of the machine Atrium runs on. It is a package of its
own and a chamber like any other; nothing in `src/` or `bin/` knows of it. A host lists
it and gives it the bare domain:

```
package.json          dependencies: { …, "domo": "workspace:*" }
                      "atrium": { "hostnames": { "domo": "atrium.localhost" } }
pnpm-workspace.yaml   packages: [ …, "../dev/Atrium/domo" ]
```

The hostname is the host's `ATRIUM_DOMAIN`, written out. The file manager reaches every
file the account running Atrium can, and replaces none: a name that is taken is refused.
A copy, and so a move to another disk, keeps a file's content, tags and date of change,
but not its creation date. Of locked and hidden, on a Mac:

- the copied file or folder itself loses its lock on any disk, and on an ExFAT or FAT one
  is no longer hidden either;
- what is inside a copied folder keeps both, but on an ExFAT or FAT disk a folder in it
  loses its lock;
- a file or folder that also has a flag which the disk refuses, or which only the system
  may set, loses both.

On a disk with no place for a file's tags, such as a USB stick's, macOS keeps those of `x`
in a hidden file `._x`. A folder copied from there to a disk that has the place comes
without those files, its tags where they belong.

When a FAT disk fills up under a copy, macOS may keep an empty hidden folder, `.domo-…`,
of the copy that was refused, and a small `._.domo-…` beside it.

Domo does something only when its own page asks, by the request's `Origin`, since under
`atrium dev` nobody logs in and a page of any site could send the request. Its API and
the setup of a Linux desktop: `domo/README.md`.

**Developing a chamber.** On that machine the host's `pnpm-workspace.yaml` names the
checkouts the work is done in, such as `../dev/Dentro`. A chamber has no install and no
lockfile of its own: the host's install is the only one its checkout has, and its tests
and its type check run on it. Where a chamber's CI runs, since a chamber installs only
in a host, is phase 2's (`docs/PLAN.md`, *Not in scope*). For the types of the runtime
API it lists `atrium` among its development dependencies as `workspace:*`, which
installs only inside a host.

What an app on Deno changes to become a chamber, from Dentro's conversion:
`docs/deno-app-to-chamber.md` (task 06).

## Architecture (intended)

```
node:http / node:https → dispatch by hostname → Request → login and session → chamber handler → Response
```

Each chamber answers on its own hostname, as in Deno Atrium; the maintainer kept that in
choosing how hostnames are given (task 03). The browser isolates
storage, cookies and service workers per origin, so a hostname per chamber keeps
chambers out of each other's browser state.

`src/` holds the runtime and `bin/` its command, each test beside its unit as
`<name>.test.ts` (task 01 kept the layout of task 00's working defaults). `domo/` is the
one chamber kept here (task 08); its files are in its own README.

| File | What it is |
| --- | --- |
| `bin/atrium.ts` | the `atrium` command: in a host's folder, checks the Node floor, mounts and starts the chambers, serves them, and on `SIGINT`, `SIGTERM` or `SIGHUP` closes the server and stops them. Prints a chamber's error that nothing caught and goes on; stops the chambers and exits 1 on one of Atrium's own. `atrium dev` hands over to `src/dev.ts`, which starts `atrium --stand-in`; any other argument is refused |
| `src/dev.ts` | `atrium dev`: runs the command as a child process, watches the folders of the host's workspace dependencies, Atrium's source and the host's `package.json`, and starts the child again on a change; passes signals on to it |
| `src/api.ts` | the runtime API a chamber imports, types only: `Chamber`, `Atrium`, `RequestContext`, `User`; the package's `exports` |
| `src/chambers.ts` | finds the host's chambers and imports them (`findChambers`, `mountChambers`); answers from the front for one that has no `exports`; refuses a chamber with `exports` and no `fetch`, or a `start` or `stop` that is not a function |
| `src/front.ts` | serves a chamber's front: its files, its TypeScript bundled, and its index page for any other page |
| `src/runtime.ts` | each chamber's services: its `config`, its data folder, starting and stopping, and the stand-in user |
| `src/login.ts` | the login: its own pages' answers, the cookie, and who is let through to a chamber or turned away |
| `src/login-page.ts` | the HTML of the login's two pages |
| `src/sessions.ts` | the sessions and the file they are kept in |
| `src/access.ts` | what is public, from the host's and the chambers' `atrium.public`, and the refusal of a chamber the login cannot reach |
| `src/faults.ts` | which chamber's code is running (`asChamber`, `chamberRunning`), kept by Node across timers and promises, so that an error nothing caught can be put to its chamber |
| `src/hostnames.ts` | gives each chamber its hostname from the domain and the host's `atrium.hostnames` |
| `src/http.ts` | the conversions between `node:http` and the Fetch API's `Request` and `Response` |
| `src/serve.ts` | Atrium's settings from the environment, the one server, and dispatch by hostname |
| `src/node-version.ts` | the Node floor, read from `engines` in `package.json`, and the check of a version against it |
| `src/test-host.ts` | for tests only: writes a host with fixture chambers in a temporary folder and runs `pnpm install` in it |
| `tsconfig.json` | settings of the type check only, among them where `atrium` is found for `domo/`, which has no install here; Node never reads it |

## Stack

No dependency is added without a row here.

| Dependency | What it replaces | Why |
| --- | --- | --- |
| Node 26 or newer | Deno | Decided at kickoff: Node, not Deno or Bun. Runs TypeScript directly by stripping types. The floor is task 01's decision. |
| pnpm, one workspace | Deno's import map plus symlinked chambers | One install and one lockfile is the "single dependency tree"; pnpm links workspace packages from their own directories. Proven by task 02 for TypeScript chambers. |
| TypeScript as Node runs it (erasable syntax only) | a build step | No enums, namespaces or constructor parameter properties, since Node strips types and does not transform. A working default (task 00, last decision). |
| `rolldown` 1 | `Deno.bundle`; a build step in each chamber | Task 09: bundles a chamber's TypeScript front for the browser, inside Atrium's process. Atrium's one runtime dependency; it installs in a host with no build script to approve. |
| `node:test` | a test framework | Task 01: the runner Node ships; no dependency. |
| `typescript` 7 (dev only) | — | Task 01: the type check, `tsc` with `noEmit` and `erasableSyntaxOnly`. Never runs in Atrium; Node only strips types and checks nothing. |
| `@types/node` 26 (dev only) | — | Task 01: the types of the `node:` built-ins, for the type check. |
| `node:` built-ins for the core | an HTTP framework in Atrium itself | Carried from Deno Atrium, whose core used only built-ins; a working default (task 00, last decision). A chamber may use any router it declares. |

The Unities tooling (`.claude/hooks/`, `scripts/`) uses only `node:` built-ins.

## Development and verification

Claude writes the code, the tests, the doc line and the record, runs the tests and
reports what they printed. The maintainer runs Atrium on the Mac and says whether it works. Detail
in `CLAUDE.md`, *Division of labour*.
