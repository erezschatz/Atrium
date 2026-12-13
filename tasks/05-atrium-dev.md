# `atrium dev`

## Context

From the kickoff of 2026-12-09 (the decision "Atrium is a runtime: chambers call it, and
run under it everywhere" in task 00). In Deno Atrium a chamber was run alone while it was
written and first met Atrium at deployment. Here a chamber is run under Atrium on the
machine it is written on. The promise and the boxes first said "in an app's own folder";
the maintainer changed that on 2026-12-12, before any of this was built (the first
decision below).

**Promise** — In my host's folder I type one command and my apps run under Atrium on my
machine, with no login in the way, and restart when I change a file.

**Acceptance**

- [x] Claude: a test runs the command in a fixture host's folder and shows a chamber answering on a local address, with the identity service returning a stand-in
- [x] Claude: a test shows the chamber's own declared dependencies resolved without anything added to Atrium
- [x] Claude: a test shows a change to a chamber file picked up without restarting by hand
- [x] Claude: `README.md` and `docs/SPEC.md` say how a chamber is developed: in a host, where the command is typed, and that a chamber has no install of its own
- [x] Maintainer: on the Mac, in a host's folder that lists a fixture chamber, the command starts it; a browser shows it; an edit to its page shows after a reload

## Decisions

### 2026-12-12 · A chamber is developed in a host; `atrium dev` is typed there

**Decision** — As D7 in everything but where a chamber is run while it is written. A
chamber is handed Atrium's services as well as being called by it, has no server code of
its own, and runs under Atrium on every machine; there is no mode in which it runs
without Atrium. What changes: a chamber is always a member of a host, on the machine it
is written on as on the server. `atrium dev` is typed in the host's folder, not the
chamber's: it is the host's own start, with a stand-in identity and a restart when a
file changes, and it mounts every chamber the host lists. A chamber has no install and
no lockfile of its own; its dependencies, its tests and its type check use the host's
install.
**Rejected** — `atrium dev` in the chamber's own folder, mounting it from there (D7 as
written): a second way of mounting, the `atrium` command on the machine's `PATH`, the
types written into the chamber as a file, and dependency versions that can differ
between the chamber's lockfile and the host's. `atrium dev` writing a hidden host around
the chamber and installing it at every start. Atrium published as a package, to a
registry or by a git tag, so that a chamber could depend on it alone. Carried from D7:
Deno Atrium's contract, where a chamber was a `fetch` handler and Atrium only called it;
a runtime API that stays optional so that a chamber can also run alone.
**Why** — The maintainer chose it on 2026-12-12, from the three ways Claude put: "that's
what the original 'vision' was all about, not running 'atrium dev' from the 'chamber'".
On a chamber that cannot be run alone: "that's like 'you can't run express on its own'";
a wrapper can be written if one is ever wanted. "In the chamber's directory" in D7 and
in this task's first promise was not the maintainer's wording. With one way of mounting,
the machine a chamber is written on and the server do run the same code, on one
lockfile, which D7 claimed and a chamber mounted from its own folder would not have
given. Not yet tried: that a restart on change sees an edit in a chamber's folder
through the host's link.
Supersedes: D7

### 2026-12-12 · A host points at the checkouts the work is done in

**Decision** — On the machine chambers are written on, the host's `pnpm-workspace.yaml`
names the development checkouts themselves, such as `~/dev/Atrium` and `~/dev/Dentro`.
The host's install owns their `node_modules`, and stays the only install they have. D17
and D34 stand as written.
**Rejected** — The host holding copies of its own (clones or git worktrees beside it),
which keeps the checkouts' own installs and shows a change only once it is committed and
pulled. `link:` dependencies in place of a workspace, which gives each chamber its own
lockfile and its own copy of every shared package, and so gives up the one tree of D6.
**Why** — Follows from the decision above. A host's install replaces each member's
`node_modules` (found in task 02), so a checkout serves one install at a time; that is a
cost only where a checkout also has an install of its own, and now none does. For the
same reason D34's `atrium` among a chamber's development dependencies holds: as
`workspace:*` it installs only inside a host (tried alone on 2026-12-12 with pnpm
10.25.0, the install stops with `ERR_PNPM_WORKSPACE_PKG_NOT_FOUND`), and inside a host
is the only place a chamber is installed. Open: whether the server's host uses the same
layout or checkouts of its own (phase 2), and whether the host folder becomes a
repository, since its lockfile now fixes every chamber's versions.

### 2026-12-12 · `atrium dev` watches folders itself and starts a new process

**Decision** — `atrium dev` runs the plain command as a child process and watches, with
`fs.watch`, each chamber's own folder, Atrium's `src` and `bin`, and the host's
`package.json`. A change stops the child with `SIGTERM`, so the chambers' `stop` runs,
and starts another. Paths under `node_modules` and `.git` are not counted. A start that
fails is left stopped until the next change.
**Rejected** — `node --watch`, which watches only the modules a program imported: a
file a chamber reads at its start, and a chamber that failed to load and so imported
nothing, would not be watched. `node --watch-path` on the chambers' folders, which
cannot leave out `.git`, where a mere `git status` writes. Importing the changed chamber
again inside the running process, which is "updating a chamber while Atrium keeps
running" and not in scope (D11).
**Why** — Claude's. The promise is a restart "when I change a file", any file of a
chamber. A new process is what a start on the server is, so nothing of the old chamber
survives into the new one. The cost is a chamber that writes into its own folder, which
would start itself again; `dataDir` is where a chamber writes, and the spec says so.

### 2026-12-12 · `atrium dev` listens on port 8000

**Decision** — Under `atrium dev`, `ATRIUM_PORT` defaults to 8000; set, it is used as it
is. The plain command keeps 80, or 443 with a certificate.
**Rejected** — 80, the plain command's default.
**Why** — The maintainer took 8000 when Claude asked on 2026-12-12. Port 80 is a
browser's default and right for a server; on the machine chambers are written on, other
things want it.

### 2026-12-12 · The child runs in its own process group

**Decision** — `atrium dev` starts the child detached, in a process group of its own,
and passes `SIGINT` and `SIGTERM` on to it; `SIGHUP` (the terminal closed) is passed on
as `SIGTERM`. `atrium dev` exits with the child's exit code.
**Rejected** — The child in the same group. A Ctrl-C in a terminal goes to every process
of the group, so the child would get it once from the terminal and once passed on, and
it takes a second signal to mean "end at once" (D37): the chambers' `stop` would be cut
short on every Ctrl-C. Not passing `SIGINT` on, which leaves `kill -INT` of `atrium dev`
with a child that never stops.
**Why** — Claude's. The child gets each signal once, so the first Ctrl-C stops the
chambers and the second ends a stop that hangs, as for the plain command. The cost: if
`atrium dev` itself is killed with `SIGKILL`, the child is left running and holds the
port until it is stopped by hand.

### 2026-12-12 · The command refuses an argument it does not know

**Decision** — `atrium` takes no argument or `dev`. Anything else stops it with
`atrium: unknown arguments: …` and exit 1.
**Rejected** — Ignoring arguments, as before `dev` existed.
**Why** — Claude's. With one argument that means something, a mistyped one (`atrium
dve`) would otherwise start the plain command on port 80 without a word.

### 2026-12-12 · Every workspace member the host depends on is watched, chamber or not

**Decision** — `atrium dev` watches the folder of each of the host's `dependencies` whose
link in the host's `node_modules` leads outside any `node_modules`, which is what a
workspace member is; Atrium's own folder is left to its `src` and `bin`. It does not ask
whether the package is a chamber. The host's `package.json` is watched through the
host's folder, without its subfolders and for that one name. This replaces "each
chamber's own folder" in the watcher's decision above; the rest of it stands.
**Rejected** — Watching the folders `findChambers` gives, as first built: finding out
that a package is a chamber means reading its `package.json`, so one saved broken, or
one dependency not installed, left every chamber unwatched. Keeping the folders of the
last start that worked, which has none when the first start fails. Watching the host's
`package.json` as a file, which is lost when the file is deleted and written again.
Watching the host's lockfile or `node_modules` so that an install starts Atrium.
**Why** — Claude's, in answer to the first item of the review below. A workspace member
that is not a chamber is the maintainer's own code that a chamber imports, so a change
to it is a change to what runs. An install is left unwatched because it rewrites
`node_modules` in many steps, and Atrium started in the middle of one would fail; the
spec says to save a file or start `atrium dev` again.

## What was done

- `src/dev.ts` (new): `runDev`, which `atrium dev` calls in a host's folder. It starts
  `bin/atrium.ts` as a child process in the host's folder, with `ATRIUM_PORT` 8000
  unless set (`devEnv`), watches the folders named in the decision above, and on a
  change waits 100 ms, prints `atrium dev: <file> changed, starting again`, stops the
  child with `SIGTERM`, waits for its exit and starts another. The watch list is made
  again at each start, so a chamber added to the host is watched from the start that
  mounts it. A child that exits on its own with an error prints `atrium dev: stopped;
  waiting for a change`. Signals as in the decision "The child runs in its own process
  group".
- `bin/atrium.ts`: `atrium dev` hands over to `runDev`; any other argument is refused.
  With no argument the command does what it did.
- `src/dev.test.ts` (new), against the installed command in one fixture host whose
  chamber depends on `ms` 2.1.3: the chamber answers with the stand-in's name and a
  value from `ms`, and the host's copy of Atrium names no `ms`; a rewritten chamber file
  is answered from without anything being started by hand, and the replaced chamber's
  `stop` ran; a chamber file that does not parse prints the waiting line, and the next
  change serves again; a file written under the chamber's `.git` and `node_modules`
  prints nothing in a second; `SIGTERM` to `atrium dev` runs the chamber's `stop` and
  exits 0; the default port; the refused argument.
- `docs/SPEC.md`: the `atrium dev` paragraph rewritten for a host, a new paragraph
  *Developing a chamber*, the port's default under `dev`, the two rows of the file
  table, and the note on a checkout's install. `README.md`: how a chamber is run while
  it is written.
- Not built, because nothing would read it yet: anything that marks a run as `dev` for
  the login. Until task 07 every request's user is the stand-in under both commands;
  task 07 has to keep it so under `atrium dev`.
- Not tried by a test (the list was shorter before the review below, which found it
  so): Ctrl-C from a terminal, which needs one and is in the maintainer's box; the
  port 8000 on the running command, where the tests set `ATRIUM_PORT` to 0 and only
  `devEnv` is asked; a chamber added to the host while `atrium dev` runs.
- Checked: `pnpm run typecheck` and `pnpm test`, run by the reader named below, who
  reports what they printed in the review.

**For the maintainer's box.** In a host that lists a chamber (the two files of
`docs/SPEC.md`, *What a chamber is*, with `pnpm install` run in it): `pnpm exec atrium
dev`. It should print `mounted <name> … at http://<name>.localhost:8000/` and `listening
on port 8000`; the browser shows the chamber at that address. Change the chamber's
page or code and save: the terminal prints `atrium dev: <file> changed, starting again`
and the two lines again, and a reload shows the change. One Ctrl-C ends it and returns
the prompt.

Reviewed by: the `unities:validator` subagent, 2026-12-12 (first read; it sent the change back, see the review below)

## Review · 2026-12-12

By the `unities:validator` subagent, reading the staged diff cold under
`docs/reviewer.md`. It ran `pnpm run typecheck` (no errors) and `pnpm test` (61 tests,
61 pass, 0 fail). It found the four ticked boxes to hold in the code path and nothing in
the diff unasked. Its verdict was to send the change back, for these four.

### After a host that cannot be read, the chambers' folders are no longer watched

**Found** — `src/dev.ts`, `watchedFolders`: when `findChambers` threw (a dependency's
`package.json` that does not parse, a dependency not installed), only Atrium's source
and the host's `package.json` stayed watched, so the save that repaired a chamber's
`package.json` started nothing, and neither did an edit to any other chamber.

**Done when**

- [x] a chamber's `package.json` is saved unparseable, then saved correct → the second save prints `atrium dev: … changed, starting again` and the chamber answers
- [x] one chamber's `package.json` is unparseable and a file of another chamber of the host is saved → Atrium is started again
- [x] a dependency named in the host's `package.json` is not installed, and a file of a chamber that mounted at the start before is saved → Atrium is started again
- [x] a dependency named in the host's `package.json` is not installed, then installed → Atrium starts again, or `docs/SPEC.md` names what has to be saved for it to start
- [x] a `chamber.ts` that does not parse is saved, then saved correct → the waiting line, then the chamber answers (as now)
- [x] a file is written under a chamber's `node_modules` or `.git` → nothing is printed and nothing starts (as now)

**Not asked** — watching the host's `node_modules` or the whole host folder; a dependency; any change to how the plain command mounts.

### A watch that cannot be set ends `atrium dev` with a stack trace

**Found** — `src/dev.ts`: `watch` of the host's `package.json` threw `ENOENT` in a
folder that is no host, which Node printed as a stack trace; the same throw during a
restart was an unhandled rejection that ended the process.

**Done when**

- [x] `atrium dev` is typed in a folder with no `package.json` → one line saying the folder is not a host, as the plain command prints, and no stack trace
- [x] a watched folder or the host's `package.json` is missing at the moment of a restart → what is wrong is printed and the next change to something still watched starts Atrium again
- [x] `atrium dev` is typed in a host that mounts → as now

**Not asked** — creating a `package.json`; retrying on a timer; a change to the plain command's messages.

### A signal during a restart cuts the chambers' `stop` short

**Found** — `src/dev.ts`: a restart sends the child `SIGTERM` and waits. A signal to
`atrium dev` in that wait was passed on to the same child as its second, so it printed
`atrium: stopped before every chamber had stopped` and both exited 1.

**Done when**

- [x] a first `SIGINT` or `SIGTERM` reaches `atrium dev` while a restart waits for the old child to exit → that child's chambers finish their `stop`, no new child is started, and `atrium dev` exits 0
- [x] a second signal after that → the child ends at once and `atrium dev` exits 1
- [x] a signal with no restart under way → the chambers stop and `atrium dev` exits 0 (as now)
- [x] a signal while `atrium dev` is stopped and waiting for a change → exit 0 (as now)

**Not asked** — a timeout on a chamber's `stop`; a change to the child's own signal handling in `bin/atrium.ts`.

### The record points at the wrong decision and understates what is untested

**Found** — `## What was done` above: "Signals as in the third decision" named the
watcher's decision, and "Not tried by a test" named only Ctrl-C.

**Done when**

- [x] the record's sentence on signals is read → it names the decision that is about signals
- [x] a behaviour of `src/dev.ts` that no test exercises is looked up in the record → it is named under "Not tried by a test"; any other has a test that fails when the behaviour is removed

**Not asked** — a terminal emulation to test Ctrl-C; a rewrite of the decisions.

The reader also noted, outside this task: `tasks/06-dentro-as-a-chamber.md` still says
"`atrium dev` in a Dentro checkout", which the first decision here has changed. And of
the tests: a save whose second file event came more than 100 ms after the first would
start Atrium twice, which could have failed the `node_modules` and `.git` test by
timing.

## What was done

In answer to the review above, before the first commit of this task.

- `src/dev.ts`: the watched folders are the host's workspace dependencies (the decision
  "Every workspace member the host depends on is watched"), read without
  `findChambers`. The host's `package.json` is watched through its folder. A folder
  that cannot be watched is printed as `atrium dev: <folder> is not watched: …` and
  left out, and a restart that fails is printed, not thrown. `runDev` reads the host's
  `package.json` once before anything else, and `bin/atrium.ts` prints a failure of
  that as `atrium: <folder> has no package.json: run atrium in a host's folder`, exit 1.
  A first signal that arrives while a restart is taking the child down is not passed
  on, since that child already has its `SIGTERM`; a second one is.
- `src/dev.test.ts`: the fixture host has a second chamber, and each test may start
  `atrium dev` anew. New tests: a chamber's `package.json` saved broken, another
  chamber's file saved, then the repair; a dependency's link taken out of the host's
  `node_modules`, a chamber saved twice, then the link put back; the host's
  `package.json` deleted and written again; a change to Atrium's own `src`; `SIGTERM`,
  `SIGINT` and `SIGHUP`, each ending with the chamber's `stop` run and exit 0; a
  `SIGTERM` while a change is replacing a chamber whose `stop` takes 1.5 s (exit 0, the
  stop finished, nothing started); a second signal during a 5 s stop (exit 1, the
  child's line printed); `atrium dev` in an empty folder. The `node_modules` and `.git`
  test now asks that no line names those files, not that nothing at all is printed.
- `docs/SPEC.md`: what counts as a chamber's folder, what an install does not do, the
  folder that is no host, and the signal during a change.
- The record above: the two corrections of the review's fourth item.
- Not done here: `tasks/06-dentro-as-a-chamber.md` still says "`atrium dev` in a Dentro
  checkout". It is that task's context, to be reworded when that task is taken up.
- Still not tried by a test: a watched folder that vanishes between two starts (the
  line `… is not watched`), which was read, not run.
- Checked: `pnpm run typecheck` and `pnpm test`, run by the second reader named below.

Reviewed by: a second `unities:validator` subagent, 2026-12-12, which had not seen the first read (it sent the change back once more, see the second review below)

## Review · 2026-12-12, second read

By a second `unities:validator` subagent, reading the whole staged diff cold. It ran
`pnpm run typecheck` (no errors) and `pnpm test` (68 tests, 68 pass, 0 fail). It found
acceptance boxes 1 to 4 to hold and fifteen of the first review's seventeen lines to
hold. The two it did not: "a watched folder or the host's `package.json` is missing at
the moment of a restart" (its second item here) and "a behaviour of `src/dev.ts` that
no test exercises is looked up in the record" (its first). Its three items:

### The record still understates what no test exercises

**Found** — the second `## What was done`: four behaviours of `src/dev.ts` could be
removed with every test passing, and none was named as not tried: the second signal
after a first one held back during a restart; the host's folder watched for
`package.json` alone; Atrium's folder left to its `src` and `bin`; a restart that
fails being printed.

**Done when**

- [x] a first signal arrives while a restart waits for the old child, then a second → each is either shown by a test that fails when the second is not passed on, or named under "Not tried by a test"
- [x] a file other than `package.json` is written directly in the host's folder → a test shows nothing starts, or the record names it as not tried
- [x] a file of Atrium's folder outside `src` and `bin` is saved → a test shows nothing starts, or the record names it as not tried
- [x] a restart that throws → a test shows the line printed and the next change starting Atrium, or the record names it as not tried
- [x] the behaviours that have tests now (the three signals, the held-back first signal, the broken and repaired `package.json`, the missing dependency, the host's `package.json` deleted and rewritten, Atrium's `src`) → still tested, unchanged

**Not asked** — a terminal emulation for Ctrl-C; a test of the debounce's timing; a rewrite of the decisions.

### The host's folder missing at a restart ends `atrium dev` with a stack trace

**Found** — `src/dev.ts`: the child had an `exit` listener and no `error` listener, so
a `spawn` that fails (the host's folder gone) was an unhandled `error` event; the same
for a watcher that reports an error after it was set, which would end `atrium dev` and
leave its child holding the port. Read, not run.

**Done when**

- [x] the host's folder is missing when a restart begins → one line says what is wrong, no stack trace, and `atrium dev` either waits for a change to something still watched or ends with exit 1
- [x] a watcher reports an error after it was set → one line says which folder is no longer watched, and `atrium dev` and its child keep running
- [x] a chamber's folder is missing at a restart → the child's `dependency … is not installed` line and the waiting line; the next save of a watched file starts Atrium (as now)
- [x] the host's `package.json` is missing at a restart → the child's line, the waiting line, and the file written again starts Atrium (as now)
- [x] a host that mounts → as now

**Not asked** — retrying on a timer; recreating a folder; a change to the plain command's messages.

### A host `package.json` that does not parse ends `atrium dev` at its start; the spec says it waits

**Found** — `src/dev.ts` with `bin/atrium.ts`: `readHost` rethrows a parse error, so
`atrium dev` typed in a host whose `package.json` does not parse printed the parser's
line and exited 1, where the same file saved broken while it runs is waited for and
`docs/SPEC.md` says it waits.

**Done when**

- [x] `atrium dev` is typed in a host whose `package.json` does not parse → it waits for the next change as the spec says, or the spec and the record say it ends with the parser's line and exit 1
- [x] `atrium dev` is typed in a folder with no `package.json` → the one line and exit 1 (as now)
- [x] the host's `package.json` is saved unparseable while `atrium dev` runs, then repaired → the child's line, the waiting line, then Atrium starts (as now)

**Not asked** — a change to `readHost` or to the plain command's message; validating the `package.json` beyond parsing it.

The reader's notes on the tests: `exists()` had no limit, so a `stop` that never began
would hang the run instead of failing it; the replace-and-signal test depends on the
signal arriving within the chamber's 1.5 s stop.

## What was done

In answer to the second review, still before the first commit of this task.

- `src/dev.ts`: a child that cannot be started prints `atrium dev: Atrium could not be
  started: …` and the waiting line, and ends `atrium dev` with exit 1 only if a signal
  had already asked it to stop. A watcher that reports an error prints `atrium dev:
  <folder> is no longer watched: …` and is closed. Started in a host whose
  `package.json` does not parse, `atrium dev` goes on: the child prints the parser's
  line, and the save that repairs the file starts Atrium. A missing `package.json`
  still ends it with the one line.
- `src/dev.test.ts`: a `SIGTERM` held back during a change, then a `SIGINT`, ends with
  exit 1, the child's line and the 5 s stop unfinished; `atrium dev` started on a
  broken host `package.json` waits and serves after the repair; a file beside the
  host's `package.json` and one in Atrium's folder outside `src` and `bin` are named in
  no line. `exists()` gives up after 20 s.
- Not tried by a test, all of it read and not run: a restart that throws (its line,
  and that the next change still starts Atrium); a child that cannot be started; a
  watcher's error; a watched folder that vanishes between two starts.
- Checked: `pnpm run typecheck` and `pnpm test`, by the reader named below, who also
  read these fixes against the second review's lines.

Reviewed by: the second `unities:validator` subagent, 2026-12-12, reading these fixes against its own items: every line of both reviews and acceptance boxes 1 to 4 hold; `pnpm run typecheck` printed no errors and `pnpm test` printed 70 tests, 70 pass, 0 fail

## Decisions

### 2026-12-12 · `atrium dev` takes a free port, once per run

**Decision** — With no `ATRIUM_PORT`, `atrium dev` asks the system for a free port when
it starts, and gives that port to every start of Atrium in that run. `ATRIUM_PORT`, set,
is used as it is. No port number is written into Atrium for `atrium dev`.
**Rejected** — 8000 as the default (D42). `ATRIUM_PORT=0` handed to each start, which
gives a new port at every saved file and takes the open page away. Refusing to start
without `ATRIUM_PORT`.
**Why** — The maintainer, on 2026-12-12: for development "keep it open and random", and
where a port matters it is configured. D42's reason was wrong about the choice: 8000 and
80 were the only two Claude offered, the maintainer picked between them without
preferring either, and neither was asked for. A fixed number can be taken by something
else on the machine; a free one cannot. The port is taken once because the browser has
the page open at that address. The costs, both in the spec: the address differs from
one run to the next, and a page's own storage in the browser is kept per port. Between
the system giving the port and Atrium listening on it, something else could take it;
Atrium then says the port is in use and waits for the next change.
Supersedes: D42

## What was done

- `src/dev.ts`: `freePort` listens on port 0, reads the port the system gave and lets
  it go; `runDev` asks for one when `ATRIUM_PORT` is not set and gives it to every
  child. `devPort` and the number 8000 are gone.
- `src/dev.test.ts`: started without `ATRIUM_PORT`, `atrium dev` serves the chamber, and
  after a changed file serves it on the same port, which is not 80; `devEnv` keeps a
  set `ATRIUM_PORT`. The test of the default of 8000 is removed.
- `docs/SPEC.md` and `README.md`: the port under `atrium dev`, and what a port that
  changes between runs costs.
- For the maintainer's box, in place of what the first section says of port 8000: the
  `mounted` lines name the port, and it is the same after a change.
- Checked: `pnpm run typecheck` and `pnpm test`, by the reader named below.

Reviewed by: a third `unities:validator` subagent, 2026-12-12, reading the staged diff cold: all five questions hold; `pnpm run typecheck` printed no errors and `pnpm test` printed 71 tests, 71 pass, 0 fail. It noted that the test would also pass with a fixed port other than 80; that no number is written in is shown by reading `src/dev.ts`

## What was done

The maintainer's check for box 5, on the Mac, reported in the chat on 2026-12-13; box 5
ticked from it.

- The steps Claude gave: a host folder `~/atrium-host` whose `pnpm-workspace.yaml` lists
  `../dev/Atrium` and a chamber `hello` that answers `first`; `pnpm install`, then
  `pnpm exec atrium dev`; open the address of the `mounted` line in a browser and see
  `first`; change the chamber to answer `second` and save, see `starting again` and the
  same port; reload and see `second`; Ctrl-C once and get the prompt back. The answer
  asked for was "it works" or what was seen instead.
- The report: "it works". It names no step, port or browser, and the record claims none
  of them one by one.
- Read by Claude afterwards: `~/atrium-host/hello/chamber.ts` answers `second`;
  `~/atrium-host` has a `pnpm-lock.yaml` and a `data` folder; no `atrium.ts` process was
  running; this repository's `node_modules/typescript` linked into `~/atrium-host`, and
  Claude ran `pnpm install --force` here to put the repository's own install back.
- Ctrl-C from a real terminal was on the first record's list of what no test tries; the
  report covers it only as part of "it works".

- `~/atrium-host` has been removed since: it was there when Claude read the lines
  above, and gone when the reader looked later the same day, 2026-12-13. Claude did not
  remove it. A reader will not find it, and what Claude read in it rests on Claude's
  word.

The change is this file and `docs/PLAN.md`; nothing in the code or the other docs was
touched.

The reader's finding, before the commit: the lines on what Claude read in `~/atrium-host`
could not be confirmed, because the folder was not there; the bullet above was added for
it. The reader had the maintainer's two words, and the message they answered, only from
Claude. It found box 5 justly ticked: the steps cover the box's three clauses and "it
works" answers the question that was put.

Reviewed by: a `unities:validator` subagent that had not seen the work, 2026-12-13, carrying out `docs/reviewer.md` against the staged diff: recommendation merge, once the record says the host folder is gone; `pnpm run typecheck` printed no errors and `pnpm test` printed 71 tests, 71 pass, 0 fail.
