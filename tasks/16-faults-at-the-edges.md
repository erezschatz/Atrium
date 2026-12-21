# Faults at the edges

## Context

From the review of 2026-12-19 (see `tasks/12-who-can-reach-atrium.md` for how it came
about). Small faults, each in what Atrium does with input that is wrong or unusual. The
first three were run against a fixture host; the rest were read in the code.

Run:

- `Host: alpha.test.local:99999` names a chamber once its port is taken off, and
  building the `Request` then throws on the URL. The client gets a 500 and the log says
  `chamber alpha failed`, for a request the chamber never saw.
- A chamber's `package.json` that does not parse stops the start with `Unexpected end of
  JSON input` and nothing else. The spec says a start that stops names what stopped it,
  and under `atrium dev` this line is all there is to go on.
- `ATRIUM_PORT=""` is taken as port 0, a free port, and `ATRIUM_PORT=1e3` as 1000.
  `ATRIUM_DOMAIN=""` is taken as an empty domain, while `ATRIUM_DATA=""` counts as not
  set.

Read:

- Plain `atrium` handles `SIGINT` and `SIGTERM` only; a closed terminal (`SIGHUP`) ends
  it with no chamber's `stop`. `atrium dev` passes `SIGHUP` on as `SIGTERM`. Task 04's
  review put other signals outside that fix; task 05 then handled this one for `dev`
  alone.
- `atrium dev` leaves out only `node_modules` and `.git`, so the `.DS_Store` Finder
  writes on opening a chamber's folder would start Atrium again.
- The check of the Node floor is in a `.ts` file, which a Node too old to strip types
  cannot run at all; its message can appear only on the versions between.
- `docs/SPEC.md` says a chamber may be front-only, "a package with static files and no
  handlers", while `mountChambers` refuses any chamber without `fetch`. Task 09 builds
  the front-only chamber; until then one of the two sentences is untrue.

**Promise** — When I or a browser hand Atrium something wrong, it says what is wrong and
whose it is.

**Acceptance**

- [x] Claude: a test shows a request whose `Host` header cannot make a URL answered 400, with no line in the log naming a chamber
- [x] Claude: a test shows a host's or a chamber's `package.json` that does not parse stopping the start with a line naming that file
- [x] Claude: a test shows `ATRIUM_PORT` and `ATRIUM_DOMAIN` set to an empty string treated as `ATRIUM_DATA` is, and `ATRIUM_PORT=1e3` refused
- [x] Claude: a test shows the plain command, sent `SIGHUP`, running each chamber's `stop` and exiting 0
- [x] Claude: a test shows a `.DS_Store` written in a chamber's folder under `atrium dev` starting nothing
- [x] Claude: `docs/SPEC.md` and `mountChambers` agree on a chamber with no handlers, and the record says which of the two changed
- [x] Claude: the record says what an older Node prints for `atrium`, as run on one, and whether anything was changed for it

## Decisions

### 2026-12-21 · A `Host` header no URL can be made of is answered 400 before any chamber is chosen

**Decision** — `src/serve.ts` asks, after the check for a stop under way and before the
hostname is looked up, whether `http://<Host header>/` parses as a URL. If not, the
answer is 400, `The Host header names no host: <header>`, as plain text, and nothing is
logged. A request with no `Host` header at all (HTTP/1.0) is not asked and goes on as
before.
**Rejected** — Catching the throw of `new Request` inside the chamber's branch and
answering 400 there: it would cover only a header whose hostname happens to name a
chamber, and the same header naming none would still be a 404. Logging the request: it
is the client's error, and a line per malformed request would let anyone fill the log.
**Why** — Claude's. The acceptance asks for a 400 with no line naming a chamber; asking
the header before the hostname is used makes the answer the same whichever chamber the
hostname seems to name.

### 2026-12-21 · A `package.json` that does not parse is named by its real path, and stays a `SyntaxError`

**Decision** — `readPackageJson` in `src/chambers.ts` catches what `JSON.parse` throws
and throws a `SyntaxError` of its own, `<real path of the file> does not parse: <what
JSON.parse said>`. The command prints it after `atrium: `, as it prints every error that
stops the start. A dependency's file is named in its own folder, not through the link in
the host's `node_modules`.
**Rejected** — An error class of Atrium's own for it. Naming the dependency by its
package name rather than its file. Naming the path through `node_modules`.
**Why** — Claude's. `atrium dev` already waits out a host's `package.json` that throws a
`SyntaxError` as a file still being edited (task 05); keeping the class keeps that
without a change to `src/dev.ts`. The real path is the file the person opens to repair
it, and the one `atrium dev` watches.

### 2026-12-21 · Every setting of Atrium's given as an empty string is one not given; a port is digits

**Decision** — In `readServeOptions` an empty `ATRIUM_DOMAIN`, `ATRIUM_PORT`,
`ATRIUM_ADDRESS`, `ATRIUM_DATA`, `CERT_PATH` or `KEY_PATH` is taken as not set and gets
its default; `ATRIUM_STOP_WAIT` keeps its own rule, where only spaces is not set too. A
set `ATRIUM_PORT` must be digits only, up to 65535. `devEnv` in `src/dev.ts` reads them
the same way: an empty `ATRIUM_PORT` gets the free port, and an `ATRIUM_STOP_WAIT` that
the command would take for unset gets `1`.
**Rejected** — Only `ATRIUM_PORT` and `ATRIUM_DOMAIN`, as the context names them: the
spec's sentence that an empty setting is an unset one would then be untrue of
`CERT_PATH` and `KEY_PATH`, where an empty value failed on reading a file named `''`,
and under `atrium dev` an empty `ATRIUM_PORT` would have become port 80. Taking only
spaces as unset for every setting.
**Why** — Claude's. `export ATRIUM_PORT=` in a shell, or a line left blank in a service
file, means "not this one"; one rule for all of them is the one a person can remember.
`Number()` takes `1e3`, `0x50`, `' 80'` and `''`, so a test of digits is what says the
value is a port number as written.

### 2026-12-21 · The plain command stops on `SIGHUP` as on `SIGINT`; `atrium dev` is left as it is

**Decision** — `bin/atrium.ts` gives `SIGHUP` the same handler as `SIGINT` and
`SIGTERM`: the first stops the chambers and exits 0, a second ends a stop that hangs.
`atrium dev` goes on passing `SIGHUP` to its child as `SIGTERM`.
**Rejected** — Passing `SIGHUP` on unchanged under `atrium dev` now that the child
handles it: the same stop either way, and a change to `src/dev.ts` that nothing asks for.
Other signals (`SIGQUIT`), which task 04's review set aside.
**Why** — Claude's. A closed terminal is the one case the context names, and it now
ends both commands the same way.

### 2026-12-21 · `atrium dev` leaves out a `.DS_Store`, and no other file by name

**Decision** — `isIgnored` in `src/dev.ts` also leaves out any path with a part named
`.DS_Store`.
**Rejected** — A list of other files editors and systems write (`*.swp`, `*~`,
`Thumbs.db`). Reading a chamber's `.gitignore`.
**Why** — Claude's. The Finder's file is the one the context found, written on merely
opening a folder; an editor's backup file is written on a save, when a start again is
what was wanted anyway. A `.gitignore` also leaves out files a chamber reads at start,
such as a local settings file.

### 2026-12-21 · The spec is changed, not `mountChambers`: a front-only chamber waits for task 09

**Decision** — `docs/SPEC.md` now says that a front-only chamber arrives with task 09,
and until then a chamber with no `fetch` stops the start with a line naming it, which is
what `mountChambers` does and goes on doing.
**Rejected** — `mountChambers` accepting a chamber with no `fetch` now and answering
every request to it 404: a chamber that serves nothing until task 09 gives it files to
serve, and a design for it before the task that builds it, where D9 says it gets none.
**Why** — Claude's. Task 09 decides how a chamber's static files are served, and with it
what a chamber without handlers is; until then the true sentence is the one about the
code.

### 2026-12-21 · Nothing is changed for a Node below the floor

**Decision** — The floor check stays where it is, in `bin/atrium.ts`. Run on Node 24 it
prints the floor; on a Node that cannot strip types it cannot run, and Node's own error
names the `.ts` file. Both are preceded by pnpm's warning at install, which names the
floor.
**Rejected** — A launcher in plain JavaScript, named by the `bin` of `package.json`,
that checks the floor and only then imports `bin/atrium.ts`. Setting `engine-strict` so
that the install refuses: that is a setting of the host's, not of Atrium's.
**Why** — Claude's. The Node lines that cannot strip types (before 22.18, and 23.0 to
23.5) are out of support or about to be, and whoever runs one has been told at install,
in one line, which Node Atrium wants. A launcher would be the one JavaScript file of the
runtime, a second entry to keep in step with the first, for that case alone.

### 2026-12-21 · The new tests go where the cases already are

**Decision** — The `Host` test is in `src/http.test.ts`, with that file's fixture
chamber; the settings cases are added to the settings test in `src/serve.test.ts`; the
`package.json` and `SIGHUP` tests are in `bin/atrium.test.ts`; the `.DS_Store` and
`devEnv` cases are added to their tests in `src/dev.test.ts`.
**Rejected** — A test file of this task's own; a new test in `src/serve.test.ts` for the
`Host` header.
**Why** — Claude's. `src/serve.test.ts` is already past the 400 lines at which a file is
split (task 15's decision on its tests); a dozen lines in its one settings test keep
every case of a setting in one place, while a new fixture host there would add a test of
its own. `src/http.test.ts` already reaches the server with raw sockets, which a `Host`
header of port 99999 needs.

## What was done

2026-12-21. What Atrium does with a request, a file or a setting that is wrong, and with
a closed terminal.

- `src/serve.ts`: a request whose `Host` header makes no URL is answered 400 before any
  chamber is chosen, and not logged. `readServeOptions` takes an empty string for any of
  its settings as not set; a set `ATRIUM_PORT` must be digits, up to 65535.
- `src/chambers.ts`: a `package.json` that does not parse, the host's or a
  dependency's, throws a `SyntaxError` naming the file by its real path, followed by
  what `JSON.parse` said.
- `bin/atrium.ts`: `SIGHUP` stops the chambers as `SIGINT` and `SIGTERM` do.
- `src/dev.ts`: `.DS_Store` is left out of what starts Atrium again; `devEnv`, and the
  free port, read an empty `ATRIUM_PORT` and a blank `ATRIUM_STOP_WAIT` as unset, as the
  command does.
- `docs/SPEC.md`: lines for each of these; the sentence on front-only chambers now says
  that they come with task 09 and that until then a chamber with no `fetch` stops the
  start. The spec changed; `mountChambers` did not.

Checked by tests:

- `src/http.test.ts`, a new test: `Host` headers `watching.test.local:99999` (the
  fixture chamber's own hostname), `nobody.test.local:99999` and `watching.test.local:80x`
  are each answered `400` with the line naming the header; the chamber's `fetch` never
  ran, and `console.error` was not called. `watching.test.local:8080` still reaches the
  chamber.
- `bin/atrium.test.ts`, a new test: the host's `package.json`, then the chamber's, saved
  as `{ "name": `; the installed command exits 1, prints nothing on stdout, and one line
  on stderr beginning `atrium: <that file's real path> does not parse: `. The signal
  test now sends `SIGHUP` as well as `SIGTERM` and `SIGINT`: each chamber's `stop` wrote
  its file and the command exited 0.
- `src/serve.test.ts`, the settings test: `ATRIUM_PORT` of `1e3`, `0x50`, ` 80`, `-1`
  and `65536` refused with `ATRIUM_PORT is not a port: <value>`; `''` gives port 80 and
  `'0'` port 0; an empty `ATRIUM_DOMAIN` gives `localhost`, an empty `ATRIUM_DATA` no
  data root (as before), empty `CERT_PATH` and `KEY_PATH` plain HTTP, and a
  `CERT_PATH` with an empty `KEY_PATH` the error that they go together.
- `src/dev.test.ts`: a `.DS_Store` written in a chamber's folder under a running
  `atrium dev` led to no line naming it in the second after; `isIgnored` says so of it.
  `devEnv` with an empty `ATRIUM_PORT` gives the free port, with `''` or `' '` for
  `ATRIUM_STOP_WAIT` gives `1`, and with `0` keeps `0`.

Run on an older Node, in a fixture host installed under Node 26 (downloaded builds
from nodejs.org, checked against their `SHASUMS256.txt`, deleted afterwards):

- Node 24.24.0: `atrium` and `atrium dev` each print `Atrium needs Node 26 or newer;
  this is v24.24.0.` and exit 1.
- Node 22.17.1, which does not strip types: both end before any of Atrium runs, with
  Node's `TypeError [ERR_UNKNOWN_FILE_EXTENSION]: Unknown file extension ".ts" for
  <host>/atrium/bin/atrium.ts` and its stack, exit 1.
- `pnpm install` in that host, under either: `[WARN] Unsupported engine for
  <host>/atrium: wanted: {"node":">=26"} (current: {"node":"<version>"})`, exit 0.

Nothing was changed for it (the decision above).

Not checked: a terminal actually closed on a running `atrium`. The test sends `SIGHUP`
to a command whose output goes to pipes; with a terminal gone, what the command prints
while its chambers stop goes to a closed terminal, and that was not run.

`pnpm run typecheck` printed no errors. `pnpm test` printed 103 tests, 103 pass, 0 fail.

Reviewed by: a `unities:validator` subagent that had not seen the work, 2026-12-21, reading the staged scene: no findings; all seven acceptance boxes hold in the code path (the seventh judged from the record, the downloaded Nodes having been deleted), every side effect has a decision, the Promise is kept; it ran `pnpm test` (103 tests, 103 pass, 0 fail) and `pnpm run typecheck` (no errors)
