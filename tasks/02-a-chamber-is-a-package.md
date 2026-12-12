# A chamber is a package

## Context

From the kickoff of 2026-12-09. This is the step the project stands on (the decision "A
chamber is a package that declares its own dependencies" in task 00, and its milestone).
The idea is that Atrium and its chambers are installed once, into one tree, and run in
one process, with each chamber declaring what it needs. The proposed mechanism is one
pnpm workspace. At kickoff nobody had checked that Node runs a TypeScript chamber linked
that way, or decided where chambers sit on disk and how Atrium finds them.

If the workspace does not hold, this task says so and stops, and the decision is reopened
before anything else is built.

**Promise** — I add an app to Atrium the way I add a library to a program: the app says
what it needs, I install once, and it runs inside Atrium. I never write an app's
dependencies into Atrium.

**Acceptance**

- [x] Claude: a test mounts a fixture chamber written in TypeScript, which imports a third-party package that only the chamber declares, and calls it inside Atrium's process
- [x] Claude: the same test shows one lockfile for Atrium and the fixture, and that Atrium's own `package.json` names none of the fixture's dependencies
- [x] Claude: a test with two fixture chambers that declare the same package shows how many copies are loaded, and the result is written in `docs/SPEC.md`
- [x] Claude: `docs/SPEC.md` says where chambers sit on disk, how Atrium finds them and what a chamber's package exports; each of those choices is a decision in this file
- [x] Maintainer: on the Mac, with a second chamber directory added by hand as the spec describes, one install and one start show both chambers answering

## Decisions

### 2026-12-12 · A host folder is the workspace root and the list of chambers

**Decision** — Atrium runs from a host: a folder of the maintainer's, not the Atrium repository,
whose `package.json` lists `atrium` and each chamber as `workspace:*` dependencies and
whose `pnpm-workspace.yaml` points at their folders, wherever they are. The host's
lockfile is the one lockfile. Atrium mounts the host's `dependencies` that mark
themselves as chambers, and nothing else.
**Rejected** — The Atrium repository as the workspace root, with a gitignored
`chambers/` folder of links or clones and every marked workspace package mounted.
Scanning the workspace's packages instead of reading the host's dependencies.
**Why** — The maintainer chose it on 2026-12-12, from the two layouts Claude offered, both
tried in a scratch folder first. The host's `package.json` is literally a program
importing applications as libraries, and the Atrium repository names no chamber. The
other layout keeps the list of mounted chambers as gitignored state inside Atrium, close
to Deno Atrium's `chambers.json`.

### 2026-12-12 · A chamber marks itself with an `atrium` field and exports its module

**Decision** — A package is a chamber when its `package.json` has an `atrium` field
holding an object (empty for now). Its main export (`exports`) is a TypeScript module
whose default export is the chamber; task 03 gives that its shape.
**Rejected** — No marker: importing every dependency of the host and mounting those
whose default export looks like a chamber.
**Why** — The maintainer chose it on 2026-12-12, from the two Claude offered. A field is read
without running the package's code, so a host can depend on an ordinary library without
Atrium importing it to find out.

### 2026-12-12 · Fixture hosts are written and installed by the tests

**Decision** — The tests write a host into a temporary folder, with a copy of Atrium
(`package.json`, `src`, `bin`) and the fixture chambers as its workspace members, and
run `pnpm install --prefer-offline` in it (`src/test-host.ts`), using the pnpm that runs
the tests (`npm_execpath`), and remove it afterwards. The command's tests run the `bin`
that install linked for the host. The fixtures' third-party packages
are `ms` 2.1.3 and 3.0.0-canary.1, and `left-pad` 1.3.0 as a dependency that is not a
chamber.
**Rejected** — Fixture folders committed to this repository, with a lockfile of their
own. Linking this repository itself into the fixture host instead of a copy. A fixture
host without Atrium in it.
**Why** — A committed fixture under `src/` would be type-checked against packages Atrium
does not have, and would put a chamber's dependencies into Atrium's tree, which is what
the test has to show does not happen. A host's install rewrites each member's
`node_modules`, so linking this repository would leave its own install pointing into a
temporary folder that the test then deletes; a copy is what a host holds in every way
that matters here. Without Atrium in the host, nothing would show Atrium and a chamber
under one lockfile (found by the review below). The cost: the tests need pnpm, and the
registry the first time on a machine.

### 2026-12-12 · Atrium reads a chamber's entry from `exports` itself

**Decision** — Atrium takes the chamber's entry from its `exports`: a string, or the
`"."`, `"import"`, `"node"` or `"default"` entry, in that order, followed one level down
when that is itself an object. A chamber with none of these is refused by name.
**Rejected** — `require.resolve` from the host, which applies the `"require"` condition
and misses a chamber that exports for `"import"` only. A module-resolution hook.
`import.meta.resolve` with a parent, which Node 26 has only behind a flag.
**Why** — A chamber is an ES module, so its entry is what an import would see. The plain
reading covers every form a chamber's `package.json` is likely to use, in a few lines.
Found by the review below.

### 2026-12-12 · The `atrium` command arrives now, mounting only

**Decision** — `bin/atrium.ts`, declared as the package's `bin`, is run in a host's
folder (`pnpm exec atrium`). It refuses a Node below the floor, mounts the chambers and
prints one line per chamber. It serves nothing.
**Rejected** — Leaving the command to task 03, which serves.
**Why** — The maintainer's box needs "one install and one start" in a host, and the floor check of
task 01 was waiting for a caller.

### 2026-12-12 · `prepare` sets the git hook only in a folder with its own `.git`

**Decision** — `prepare` is `test -e .git && git config core.hooksPath .githooks ||
true`.
**Rejected** — Keeping `git config core.hooksPath .githooks` as it was. Asking
`git rev-parse` whether the folder is inside a repository.
**Why** — pnpm runs a workspace member's `prepare` during the host's install. In a copy
of Atrium without `.git`, the old script exited 128 and failed the whole install (seen
in the scratch run). `git rev-parse` would also answer yes for a copy inside some other
repository, and would then set that repository's hook.

## What was done

The pnpm workspace holds, with the host layout and marker the maintainer chose. Run on the Mac
with Node 26.14.0 and pnpm 12.28.0.

**Tried first, in the session's scratch folder** (not committed): a host with two
TypeScript chambers inside it and one outside its folder, each declaring `ms`; a
TypeScript file inside a real `node_modules` folder; then a host with a copy of Atrium
as a workspace member, started with `pnpm exec atrium`. Findings, all written into
`docs/SPEC.md`: Node strips types in a linked chamber, because it follows the link out of
`node_modules`, and refuses one copied into `node_modules`
(`ERR_UNSUPPORTED_NODE_MODULES_TYPE_STRIPPING`); a chamber outside the host's folder links
and runs; the same version is one module instance, another version a second copy; the
host's install points each member's `node_modules` into the host's store, Atrium's
included; and Atrium's `prepare` failed that install, which is fixed here.

**Built.**

- `src/chambers.ts`: `findChambers` (the host's dependencies whose `atrium` field is an
  object) and `mountChambers` (follows each link, takes the entry from `exports`,
  imports it). A folder with no `package.json`, a dependency that is not installed, a
  chamber with no `exports` and a chamber that throws while loading each fail with a
  message naming it; the last keeps the chamber's own error as its cause.
- `bin/atrium.ts`, the `bin` of `package.json`: checks the floor with
  `src/node-version.ts`, mounts, prints `mounted <name> from <dir>` per chamber, or a
  line saying there are none; on a failure prints `atrium: <message>` (and the cause, if
  any) and exits 1.
- `src/test-host.ts`: the fixture host builder, with a copy of Atrium in each host.
- Tests, 13 new. `src/chambers.test.ts`: a chamber importing `ms` that only it
  declares, loaded by Atrium's code in the test's process; a non-chamber dependency and
  Atrium itself not taken for chambers; one lockfile, in the host, with importers for
  the host, Atrium and the chamber, `ms` only under the chamber's, and neither `ms` nor
  the chamber in Atrium's `package.json` or resolvable from Atrium; three chambers with
  `ms` 2.1.3, 2.1.3 and 3.0.0-canary.1 giving two copies; five forms of `exports`
  mounted; only an object in `atrium` marking a chamber; the four failures above.
  `bin/atrium.test.ts`, through the `bin` the host's install linked: two chambers
  mounted, an empty host, a dependency not installed.
- `package.json`: `bin`, and `prepare` as decided.
- Docs: `docs/SPEC.md` (*What a chamber is* rewritten with the host, the marker, the
  entry, how chambers are found, the failures and what was found; the file table);
  `README.md` (*Running chambers*); `CLAUDE.md` (Atrium runs from a host; the tests need
  pnpm).

**Checks, run by Claude.**

- `pnpm test`: 16 tests, 16 pass, 0 fail. The temporary hosts are removed afterwards
  (none left in `$TMPDIR` after a run).
- `pnpm run typecheck`: no output, exit 0.
- This repository's `node_modules` after the runs: still its own install
  (`node_modules/typescript` links to its own `.pnpm`); `core.hooksPath` still
  `.githooks`.

**Left to the maintainer** (box 5). This shows two chambers mounted and loaded; serving requests
is task 03, so "answering" here is the `mounted` line. Note that the host's install
re-points `~/dev/Atrium/node_modules` into the host; run `pnpm install` in
`~/dev/Atrium` afterwards.

```
mkdir -p ~/atrium-host-check/one ~/atrium-host-check/two && cd ~/atrium-host-check
for c in one two; do
  echo "{\"name\":\"$c\",\"type\":\"module\",\"exports\":\"./chamber.ts\",\"atrium\":{}}" > $c/package.json
  echo "export default { name: '$c' as string };" > $c/chamber.ts
done
echo '{"name":"host","private":true,"dependencies":{"atrium":"workspace:*","one":"workspace:*","two":"workspace:*"}}' > package.json
printf 'packages:\n  - ../dev/Atrium\n  - one\n  - two\n' > pnpm-workspace.yaml
pnpm install && pnpm exec atrium
```

It should print `mounted one from /Users/<name>/atrium-host-check/one` and the same for
`two`. Then `rm -rf ~/atrium-host-check` and `pnpm install` in `~/dev/Atrium`.

Claude ran these lines in the scratch folder first, with the Atrium path pointing at a
copy: with an absolute path in `pnpm-workspace.yaml` pnpm fails ("Failed to resolve
atrium@workspace:*"); with a relative one both chambers are mounted. The spec says the
paths are relative to the host.

The reader's second pass, after the fixes: every *Done when* line below and boxes 1 to 4
hold; tests 16, pass 16; type check and `compile-record.mjs --check` exit 0 with no
output. It noted one difference it found consistent with the decision: Node picks the
first matching condition in the order a package writes them, while Atrium uses a fixed
order, so a chamber whose `"node"` and `"import"` name two different files loads the
`"import"` one.

Reviewed by: a read-only Claude subagent that had not seen the work, carrying out `docs/reviewer.md` against the staged diff and this file, twice: before the fixes (its findings are the review below) and after them.

## Review · 2026-12-12

Found by a read-only Claude subagent that had not seen the work, reading the staged diff
against this file. All three items are answered in this same change.

### The test did not put Atrium under the host's lockfile

**Found** — `src/test-host.ts` built hosts without Atrium in them, so the lockfile test
only showed the chamber's lockfile, and `bin/atrium.test.ts` ran this repository's file
rather than a host's installed command. Box 2 did not hold.

**Done when**

- [x] a fixture host built by the tests → lists `atrium` as `workspace:*`, has Atrium as a workspace member, and its lockfile has importers for the host, Atrium and each chamber
- [x] that host after install → one lockfile, with the chamber's `ms` under the chamber's importer and not under Atrium's
- [x] Atrium's own `package.json` → names neither `ms` nor any fixture chamber
- [x] `atrium` started through the host's installed `bin` → prints `mounted <name> from <dir>` for each chamber
- [x] a host with no chambers → prints the "No chambers" line, exit 0

**Not asked** — committed fixture folders, a second lockfile, any dependency in Atrium's `package.json`.

### The entry was resolved with the `require` condition

**Found** — `mountChambers` used `createRequire(host).resolve(name)`, so a chamber that
exports for `"import"` only was reported as not loadable.

**Done when**

- [x] a chamber with `"exports": "./chamber.ts"` → mounted
- [x] a chamber with `"exports": { ".": "./chamber.ts" }` → mounted
- [x] a chamber with `"exports": { "import": "./chamber.ts" }` → mounted
- [x] a chamber whose entry throws → the error names the chamber, with the cause attached

**Not asked** — a loader hook, a new marker field for the entry.

### Host problems came out as raw errors, and an array counted as a marker

**Found** — `findChambers` let an uninstalled dependency or a missing `package.json`
surface as an `ENOENT` stack naming neither; `isChamber` accepted `"atrium": []`.

**Done when**

- [x] a host whose dependency is not installed → the command says which dependency is missing and to run `pnpm install`, exit 1
- [x] a folder with no `package.json` → the error says it is not a host's folder
- [x] a dependency with `"atrium": {}` → a chamber
- [x] a dependency with `"atrium": []`, `null`, a string, or no field → not a chamber
- [x] a dependency without the field, such as `left-pad` → skipped and not imported

**Not asked** — scanning workspace members, reading `devDependencies`.

## What was done

The maintainer's check for box 5, run by the maintainer on the Mac on 2026-12-12 with the commands of the
first section's *Left to the maintainer* (as Claude restated them in the chat) and pasted into the
chat; box 5 ticked from that output. This answers that *Left to the maintainer*.

- In `~/atrium-host-check`, a host with `../dev/Atrium` and two chamber folders, `one`
  and `two`, written by hand: `pnpm install` ended "Done in 92ms using pnpm v12.28.0",
  and `pnpm exec atrium` printed `mounted one from /Users/<name>/atrium-host-check/one`
  and `mounted two from /Users/<name>/atrium-host-check/two`.
- The paste shows only the last lines. Afterwards `~/dev/Atrium/node_modules/typescript`
  still linked into `~/atrium-host-check`, as the spec says a host's install does.
  Claude ran `pnpm install` in `~/dev/Atrium`; it printed "Already up to date" and
  "Done in 42ms using pnpm v12.28.0", and `readlink node_modules/typescript` still gave
  `../../../atrium-host-check/node_modules/.pnpm/typescript@7.0.2/node_modules/typescript`.
  `pnpm install --force` there printed "Done in 125ms using pnpm v12.28.0", after which
  the link is `.pnpm/typescript@7.0.2/node_modules/typescript` and `tsc -p
  tsconfig.json` printed nothing and exited 0. So the first section's clean-up step (a
  plain `pnpm install`) does not do what it says; `docs/SPEC.md` now says `--force`, for
  Atrium's checkout, the only one tried. Claude did not delete `~/atrium-host-check`;
  it was gone by the time the reader below looked.

The change is this file, `docs/SPEC.md` (that one paragraph) and `docs/PLAN.md`, whose
line for step 02 the compiler moves to "done"; nothing in the code was touched.

The reader's findings, answered before the commit: this section lacked its `Reviewed
by:` line; it said `~/atrium-host-check` was still there, which it was not; it gave the
install and type-check results without their output, now quoted; and the spec's `--force`
rule named Dentro, which was not tried, and now names Atrium only. It also noted that the
box's "answering" holds as this task defines it, the `mounted` line, since serving is
task 03.

Reviewed by: a read-only Claude subagent that had not seen the work, carrying out `docs/reviewer.md` against the staged diff and the maintainer's pasted output.

