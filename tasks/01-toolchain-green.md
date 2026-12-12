# Toolchain green

## Context

From the kickoff of 2026-12-09 (`tasks/00-skeleton-and-documentation.md`). Before any
feature, the tools this repository depends on are shown to work on the machine where
Atrium is developed: the maintainer's Mac. The skeleton's own checks were run in a Linux
environment, not there.

**Promise** — I can clone this, install, and run the tests and the type check on my Mac
with one command each, and I know which Node it needs.

**Acceptance**

- [x] Claude: a Node version floor is written in `package.json` and `docs/SETUP.md`, with the reason for that number in this file's record
- [x] Claude: one command runs the tests and one runs the type check; both are in `CLAUDE.md`, and a first test of a first TypeScript file under `src/` passes
- [x] Claude: the source, test and manifest patterns in `.claude/hooks/unities.json` match the files this task created, or are changed in the same commit
- [x] Maintainer: on the Mac, after a fresh clone, `pnpm install`, the test command and the type-check command all finish without error; the Node and pnpm versions used are written in this file's record
- [x] Maintainer: on the Mac, `git commit` of a file added under `src/` with nothing else staged is refused by the hook

## Decisions

### 2026-12-12 · Node 26 is the floor

**Decision** — `engines.node` is `>=26`, written in `package.json` and `docs/SETUP.md`.
**Rejected** — 24 (maintenance LTS until April 2028); 22 (the version the skeleton's
checks happened to run on, in Linux).
**Why** — 26 has been the active LTS line since October 2026, it is what the Mac runs
(26.14.0), and it is the only version the tests and the type check have run on. A floor
lower than anything tested would be a claim nobody checked. Lowering it later is cheap:
a run of the tests on the older line and a new decision. The server will need 26 in
phase 2.

### 2026-12-12 · Tests on `node:test`, types checked by TypeScript 7

**Decision** — `pnpm test` is `node --test "{src,bin}/**/*.test.ts"`. `pnpm run
typecheck` is `tsc -p tsconfig.json` from `typescript` 7 as a dev dependency, with
`noEmit`, `strict` and `erasableSyntaxOnly`, so the type check also refuses the syntax
Node cannot strip (enums, namespaces, parameter properties). `@types/node` 26 is the
second dev dependency. Both have a row in the stack table of `docs/SPEC.md`.
**Rejected** — A test framework (Vitest, Jest). No type check at all, since Node only
strips types. TypeScript 6 or 5.x, the JavaScript compiler.
**Why** — `node:` built-ins first: the runner Node ships needs no dependency. The type
check is the only thing that reads the types, and `erasableSyntaxOnly` turns the code
rule in `CLAUDE.md` into a check. 7 is TypeScript's current release. The test glob is
explicit so that `pnpm test` does not also run the gate's own tests, which take about
two minutes.

### 2026-12-12 · `tsconfig.json` is a manifest to the gate; the lockfile is not

**Decision** — The `manifest` pattern in `.claude/hooks/unities.json` also matches
`tsconfig.json`, so a change to it needs a doc line and a task record. `pnpm-lock.yaml`
matches no role.
**Rejected** — Leaving `tsconfig.json` unclassified; classifying the lockfile.
**Why** — `tsconfig.json` decides what the type check accepts, which is a rule of the
code. The lockfile changes with `package.json`, which is already a manifest, or with an
update of versions within the same ranges, which is not worth a doc line.

### 2026-12-12 · The first unit is the Node floor check

**Decision** — The first file under `src/` is `node-version.ts`: the floor read from
`engines` in `package.json`, and a numeric comparison of a version against it, for the
command to call at start.
**Rejected** — A placeholder file that exists only to have a test.
**Why** — The acceptance needs a first TypeScript file with a test, and the promise is
"I know which Node it needs". This is the smallest real piece of the runtime that serves
it, and it exercises a JSON import and a `.ts` import under type stripping.

## What was done

Node floor, test command and type-check command, on the Mac (Node 26.14.0, pnpm
12.28.0 called as `~/Library/pnpm/bin/pnpm`, because this session's `PATH` lacked
`~/Library/pnpm/bin`; the maintainer's own shell has it).

- `package.json`: `engines.node` `>=26`; scripts `test` and `typecheck`; dev
  dependencies `typescript` ^7.0.2 and `@types/node` ^26.6.12. `pnpm-lock.yaml` is new.
- `tsconfig.json`: the type check only (`noEmit`, `strict`, `erasableSyntaxOnly`,
  `verbatimModuleSyntax`, `allowImportingTsExtensions`, `resolveJsonModule`,
  `module: nodenext`), over `src` and `bin`.
- `src/node-version.ts` and its test: `nodeFloor` and `meetsFloor`. Nothing calls them
  yet.
- `.claude/hooks/unities.json`: `tsconfig.json` added to the manifest pattern. The new
  files fall under the patterns as they were: `src/node-version.ts` is source,
  `src/node-version.test.ts` is test, `package.json` is manifest.
- Docs: `CLAUDE.md` (the two commands, the floor, how long `test:hooks` takes);
  `docs/SPEC.md` (stack rows for Node 26, `node:test`, `typescript`, `@types/node`; the
  file table); `docs/SETUP.md` (the toolchain rows; the Remotes section, which still
  said no remote was set; a note on pnpm 12 and `PATH`); `README.md` (setup commands).

**Checks, run by Claude on the Mac.**

- `pnpm test`: 3 tests, 3 pass, 0 fail.
- `pnpm run typecheck`: exit 0, no output.
- A probe file under `src/` with an `enum` and a string assigned to a `number`: the
  type check exits 1 with TS1294 (not allowed under `erasableSyntaxOnly`) and TS2322. A
  probe importing `./nope` without an extension: exits 1 with TS2834. Probe removed.
- A probe file `src/_probe.ts`, staged alone: `git commit` exits 1 with "Incomplete
  scene: no test change; no doc change; no task change." Probe unstaged and removed. This
  is the check of the maintainer's last box, run by Claude; the box stays the maintainer's.
- `pnpm run test:hooks` (before any change): 121 tests, 120 pass, 0 fail, 1 skipped, in
  134 s.

**Left to the maintainer.**

- Box 4: in a fresh clone on the Mac (`git clone git@github.com:erezschatz/Atrium.git
  /tmp/atrium-check && cd /tmp/atrium-check`), run `pnpm install`, `pnpm test` and
  `pnpm run typecheck`. Each should finish without error, the tests printing `pass 3`.
  Tell Claude `node --version` and `pnpm --version` for this record. (This needs the
  commit pushed first.)
- Box 5: in that clone, `echo 'export const x = 1;' > src/x.ts && git add src/x.ts && git
  commit -m probe` should be refused with "Incomplete scene".


**The reader's findings.** None: it answered all five questions of `docs/reviewer.md`
as holding, and found boxes 1 to 3 to hold in the code. It ran the tests (3 pass, 0
fail, Node 26.14.0), the type check (tsc 7.0.2, exit 0, no output) and
`compile-record.mjs --check` (exit 0, no output). It noted `target` and `types` missing
from the `tsconfig.json` list above, which is trivial, and three edits outside the
task's scope (the Remotes section, the pnpm `PATH` note, the `test:hooks` timing), each
listed here and none a choice.

Reviewed by: a read-only Claude subagent that had not seen the work, carrying out `docs/reviewer.md` against the staged diff and this file.

## What was done

The maintainer's two checks, run by the maintainer on the Mac on 2026-12-12 and pasted into the chat; boxes 4
and 5 ticked from that output.

- Fresh clone of `f8c8656` into `/tmp/atrium-check`; `pnpm install` ("Packages: +4",
  the `prepare` script ran, lockfile up to date), `pnpm test` (3 tests, 3 pass, 0 fail)
  and `pnpm run typecheck` (no output) all finished without error. Node v26.14.0, pnpm
  12.28.0.
- In that clone, `git commit` of `src/x.ts` staged alone was refused: "Incomplete scene:
  no test change; no doc change; no task change."

This answers the first section's "Left to the maintainer": both boxes there are now done, and the
commit was pushed before the maintainer ran them. The clone's `HEAD` (`f8c8656`) was read from
`/tmp/atrium-check` on disk, not from the paste; the paste shows no exit codes, so
"without error" rests on the commands printing no error.

The change is this file and `docs/PLAN.md`, whose line for step 01 the compiler moved
to "done"; nothing in the code or the other docs was touched.

Reviewed by: a read-only Claude subagent that had not seen the work, carrying out `docs/reviewer.md` against the diff and the maintainer's pasted output; its findings are below, answered in this same change.

## Review · 2026-12-12

Found by that reader, on the record of the maintainer's checks. Both items were answered before
the commit.

### The record said only one file changed

**Found** — The new section said "Only this file changes", while the diff also changes
`docs/PLAN.md` (the compiler's status line for step 01).

**Done when**

- [x] the record → names `tasks/01-toolchain-green.md` and `docs/PLAN.md`, the second changed only by the compiler
- [x] the code and the other docs → untouched, and the record says so

**Not asked** — new claims about the code or other docs.

### The first record still left two boxes to the maintainer

**Found** — The first `## What was done` keeps "Left to the maintainer" for boxes 4 and 5, which
are now ticked, so a reader from the top sees two states.

**Done when**

- [x] a reader of the file → sees from the second section that it answers the first's "Left to the maintainer"
- [x] the first section's checks → left as written

**Not asked** — rewriting or deleting the first section.
