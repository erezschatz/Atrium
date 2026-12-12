# The runtime API

## Context

From the kickoff of 2026-12-09 (the decisions "Atrium is a runtime" and "The runtime API
starts from what chambers already do" in task 00). Listening is task 03. This task is the
other three starting services: config, lifecycle, and identity and data. Identity here
means the chamber can ask who is making a request; the login that answers it for real is
task 07, and until then the answer is a stand-in.

The maintainer did not rule on these services one by one at the kickoff. If building them shows the
list is wrong, this task changes it by a decision.

**Promise** — My app asks Atrium for its settings, for a place to keep its data and for
who is asking, and Atrium tells it when to start and stop. The app reads no environment
variable, picks no path and installs no signal handler.

**Acceptance**

- [x] Claude: a test shows a fixture chamber reading a setting through Atrium that was given to Atrium for that chamber
- [x] Claude: a test shows each chamber given its own data directory, which exists before the chamber starts
- [x] Claude: a test shows `start` called before the first request and `stop` called on shutdown, for every chamber, and one chamber's failing `start` reported by name
- [x] Claude: a test shows a chamber asking who made a request and getting an answer
- [x] Claude: `docs/SPEC.md` documents the API a chamber imports, by name, with one example chamber

## Decisions

### 2026-12-12 · Atrium hands a chamber its services; the chamber imports only types

**Decision** — Atrium calls `start(atrium)` with the chamber's own services (`name`,
`config`, `dataDir`) and `fetch(request, { user })` with who made the request. `start` and
`stop` are optional. A chamber imports nothing from Atrium at run time: `atrium`'s
`exports` names `src/api.ts`, which holds only the types `Chamber`, `Atrium`,
`RequestContext` and `User`, and a chamber lists `atrium` among its development
dependencies for them.
**Rejected** — Functions a chamber imports and calls anywhere (`import { config } from
'atrium'`), which would have Atrium work out which chamber is calling, from one module
shared by all of them. A separate package, or a `.d.ts` file, for the types.
**Why** — The maintainer chose handing in on 2026-12-12, from the two shapes Claude
offered: a chamber can reach only its own settings and folder, and a test can hand in
its own. The types-only `exports` is Claude's: Node never loads it for a chamber, since
`import type` is erased, and the type check of the example in `docs/SPEC.md` shows it
resolves.

### 2026-12-12 · A chamber's settings are the environment variables named after it

**Decision** — A chamber's `config` holds every environment variable that starts with
its prefix, the prefix taken off: the package name after any `/`, upper-cased, every
character other than a letter or digit made `_`, then `_`. Atrium's own settings
(`ATRIUM_DOMAIN`, `ATRIUM_PORT`, `ATRIUM_DATA`, `CERT_PATH`, `KEY_PATH`) are never part
of it. Two chambers whose prefixes overlap, one beginning the other, stop the start with
both named.
**Rejected** — Settings in the host's `package.json` (`atrium.config`), which would put
secrets in a file likely committed. Both, with the environment winning. For overlapping
prefixes: the longest prefix winning, so that a variable silently belongs to one chamber
the maintainer may not have meant.
**Why** — The maintainer chose the prefixed variables on 2026-12-12, from the three Claude
offered; the server's existing variables, such as Dentro's `DENTRO_CONFIG`, keep their
names. Refusing overlap and leaving out Atrium's own variables are Claude's, so that no
variable is ever a setting of two chambers or of a chamber and Atrium both.

### 2026-12-12 · Each chamber's data folder is under the host's `data`

**Decision** — A chamber's `dataDir` is `<data folder>/<package name after any />`. The
data folder is `data` in the host's folder, or `ATRIUM_DATA` (a relative path taken from
where Atrium is started). Atrium makes the chamber's folder before its `start`.
**Rejected** — `~/.local/share/atrium/<name>`, the same for every host.
**Why** — The maintainer chose it on 2026-12-12, from the two Claude offered: a host's data
stays beside the host, and on the server `ATRIUM_DATA` moves it to wherever data is kept.
Two chambers cannot share a folder: the same name after `/` would give them the same
settings prefix, which stops the start.

### 2026-12-12 · Chambers start before Atrium listens and stop after it closes

**Decision** — Atrium starts the chambers one at a time, in the host's order, and
listens only when all have started. A `start` that throws stops the start with
`chamber <name> failed to start`, its error as the cause, after stopping the chambers
already started. On shutdown the server stops taking connections and idle ones are
closed; a request arriving on a connection still open is answered 503 and reaches no
chamber. Every request already given to a chamber is then answered, its body sent, and
only then is each chamber stopped, last-started first; a `stop` that throws is logged by
name and the rest still stop. `close` does this once however often it is called. The
command handles `SIGINT` and `SIGTERM` from its first line: the first signal closes
Atrium and exits 0 (1 if closing the server failed, after every `stop` has still run);
one that arrives while the chambers start is kept until they have started, and then
closes them the same way; a second signal exits 1 at once with `atrium: stopped before
every chamber had stopped`.
**Rejected** — Starting the chambers at once, in parallel, which makes the order of their
start and of a failure's report vary between runs. Listening first and holding requests
until the chambers have started. Leaving the started chambers running after another's
start fails, since the process then exits without their stop. Stopping as soon as the
connections are cut, while a chamber's `fetch` still runs, so that its work lands after
its `stop` (the first version of this change did that). Waiting only for `fetch` to
settle, which cut the answer off before it was sent. A drain timeout. Ignoring a second
signal, which leaves a hung `stop` killable only by `kill -9`.
**Why** — Claude's, within the maintainer's choice of handing in. A chamber's `start` is
where it opens what its requests need, so no request may arrive before it, and none
after its `stop`. Phase 1's chambers start in well under a second, so starting them one
by one costs nothing noticeable. A response that never ends (none in phase 1) holds the
close until the second signal.

### 2026-12-12 · Until the login, every request is made by the stand-in `local`

**Decision** — `user` is `{ name: 'local' }` for every request until task 07 gives the
identity of whoever logged in. `User` has only `name` until a chamber needs more.
**Rejected** — A variable naming the stand-in; the name of the account running Atrium,
which would put a real person's name into chambers' pages and the tests' output.
**Why** — Claude's. The box needs a chamber to get an answer, and task 07 replaces how
the answer is found, not its shape; a fixed name is the least to replace.

## What was done

- `src/api.ts` (new): the runtime API, types only: `Chamber`, `Atrium`,
  `RequestContext`, `User`. `package.json` gets `exports` naming it.
- `src/runtime.ts` (new): the settings prefix and `config`, the overlap check, each
  chamber's services with its data folder made, `startChambers` and `stopChambers`, and
  the stand-in user.
- `src/chambers.ts`: a mounted chamber carries its `start` and `stop`, bound to the
  default export like `fetch`; one that is there but not a function stops the mount.
  `fetch` is given a second argument.
- `src/serve.ts`: `ATRIUM_DATA` read; the services made and the chambers started before
  listening; a failed listen stops them. Each request is passed `{ user }`, and the
  requests not yet answered are tracked: `close` stops the server taking requests,
  answers 503 to one that arrives on a connection still open, waits for those answers,
  then stops the chambers, once.
- `bin/atrium.ts`: `SIGINT` and `SIGTERM` are handled from the start, as the lifecycle
  decision says: kept during start, closing Atrium after it, forcing the exit on a
  second.
- `src/test-host.ts`: the workspace also takes `chambers/@*/*`, so a fixture chamber
  can have a scoped name.
- Tests: `src/runtime.test.ts` (new, 9 tests), three in `bin/atrium.test.ts`, and the
  settings test in `src/serve.test.ts` now covers `ATRIUM_DATA`; the existing call in
  `src/chambers.test.ts` passes the context. The boxes, in order:
  1. *a chamber reads the setting given to Atrium for it, and no other* (the prefix,
     what is left out, Atrium's own settings), and *the example chamber gets its
     setting, …*, which starts Atrium with `NOTES_GREETING=hi` and gets `hi, local`.
  2. *each chamber has its own data folder, made before its start*: two chambers, one
     scoped, under a data folder given as `dataRoot`, each finding its folder there
     when its `start` ran.
  3. *start runs before the first request and stop on shutdown, for every chamber,
     once* (with `close` called twice at once); *a chamber whose start fails is named,
     and the ones started before it are stopped*; *a chamber whose stop fails does not
     keep the others from stopping*; *closing waits for a request in flight to be
     answered before the chamber stops* (`close` called twice during it, and a new
     connection then refused); and in `bin/atrium.test.ts`, *stopped with a signal,
     the command runs each chamber's stop and exits 0*, for `SIGTERM` and `SIGINT`,
     *a signal while the chambers start is kept: …* and *a second signal while the
     chambers stop ends the command at once, saying so*.
  4. The example chamber answers `<note>, local`, its `user.name`; the recorder
     chambers log `fetch by local`.
  5. `docs/SPEC.md`, *What Atrium gives a chamber*, *The runtime API*: every name, a
     table of what each is and does, and one example chamber, the same text the tests
     run and type-check (*the example chamber type-checks against the API it imports
     from atrium* runs this repository's `tsc` on it in a host where it lists
     `atrium`). That test was seen to fail when the example read `user.nam`: `Property
     'nam' does not exist on type 'User'`.
- Docs: `docs/SPEC.md` (the API, `ATRIUM_DATA` in the settings table, the file table),
  `README.md` (*Running chambers*).
- Not tested: the 503 for a request on a connection open when closing began (it needs a
  second request on a busy connection), and the exit 1 when closing the server fails,
  which Node does only for a server not listening.
- Checks, run by Claude: `pnpm test` 54 tests, 54 pass, 0 fail, twice;
  `pnpm run typecheck` exit 0. The expected log lines in the run: `chamber stuck failed
  to stop Error: stuck` (the test of a failing stop), and the two of task 03's tests.
- Found while testing: a chamber's module is imported once per process, so its
  module-level state outlives a `close` and a second start in the same process. The
  command starts once per process, so this matters only to tests; the spec says so, and
  the tests that count a chamber's events each have a host of their own.
- Not done here: nothing for the maintainer to run in a browser; this task has no box
  of the maintainer's. A chamber's repository that adopts the API, Dentro's first, does
  so in task 06.

Reviewed by: a read-only Claude subagent that had not seen the work, carrying out `docs/reviewer.md` against the staged diff, twice: its two findings are below, and its second reading found every *Done when* line held.

## Review · 2026-12-12

Found by that reader on its first reading; all five boxes held as worded. Both findings
were answered in this same change, and its second reading checked each line below
against the code and its own experiments.

### A chamber's stop runs while a request to it is still in flight

**Found** — `close` cut every connection and then stopped the chambers, while a
chamber's `fetch` was still running: a chamber logged `start`, `fetch begins`, `stop`,
`fetch ends`, so the example chamber would lose a note posted at shutdown.

**Done when**

- [x] `close` while a chamber's `fetch` is pending → that chamber's `stop` begins only after that `fetch` has settled (answered or thrown)
- [x] `close` with no request in flight → each `stop` runs at once, last-started first, as now
- [x] `close` called twice during an in-flight request → each `stop` still runs once
- [x] a request arriving after `close` began → reaches no chamber (a new connection is refused; one on a connection still open is answered 503, which the reader showed in a scratch experiment)
- [x] the decision, `src/api.ts` and the `stop()` row in `docs/SPEC.md` → say exactly which of these holds

**Not asked** — A configurable drain timeout, request queuing or retrying.

### A second signal, or one during start, ends the process without any chamber's stop

**Found** — the command installed its handlers with `process.once`, after start: a
second signal killed it mid-stop, one during start killed it before any `stop`, and a
rejected `close` became an unhandled rejection.

**Done when**

- [x] a second `SIGINT` or `SIGTERM` during shutdown → a deliberate forced exit, as the lifecycle decision says: exit 1 and a line saying so
- [x] a signal during chamber start → the chambers are stopped once started, and the command exits 0
- [x] `close` rejecting during shutdown → every chamber's `stop` has run, a line says why, and the exit is 1, as the decision says (by reading; the record names it untested)
- [x] a single signal after startup → every `stop` runs and the exit is 0, as before

**Not asked** — Handling of other signals (`SIGHUP`, `SIGQUIT`), or timeouts on `start` or `stop`.

