# Skeleton and documentation

## Context

Asked by the maintainer on 2026-12-09, in a chat with Claude, through `/unities:unities-project`:
create a real project for the Node rewrite of Atrium. The chat started from the end of
Deno, went through how Atrium should be done on Node, and ended with a kickoff. The maintainer
will replace the Atrium snapshot on GitHub with a clean repository made from this one.

The predecessor's repository was moved from `~/dev/Atrium` to `~/dev/Atrium-deno` so that
this one could take the name.

**Promise** — A repository that a fresh session, human or Claude, can open and understand
without this conversation.

**Acceptance**

- [x] Claude: `node --test .claude/hooks/check-unit.test.mjs` passes against the planted script
- [x] Claude: the runbook's section 6 checks are run and their output is summarised in this file's record
- [x] Claude: a session given only the repository answers what Atrium is, what was decided and what comes next
- [x] Claude: a reader that has not seen the work reads this record against the staged tree

## Decisions

Each entry says where it came from: what the maintainer said in the kickoff chat, what the maintainer chose from
a set of options Claude offered, or what was carried from Deno Atrium without being
asked again.

### 2026-12-09 · Strict staging: the commit is the scene

**Decision** — Strict. Every commit that touches source carries its test, its doc line
and its task record; `git commit` refuses an incomplete scene.
**Rejected** — Adapted (the pull request is the scene).
**Why** — One developer, whose commits are statements. Carried from Deno Atrium D1
(the maintainer, 2026-11-14) and not asked again at this kickoff.

### 2026-12-09 · Claude Code is the only agent; no design reader at the commit

**Decision** — Only Claude Code works here, so the standing instructions are in
`CLAUDE.md` and no Codex binding is installed. No design reader reads commits:
`"designReader": false`.
**Rejected** — `AGENTS.md` with Codex bindings; a design reader beside the cold reader.
**Why** — Carried from Deno Atrium D21 and D22 (the maintainer, 2026-12-07) and not asked again at
this kickoff.

### 2026-12-09 · Claude runs the tests; Erez runs the program

**Decision** — Claude runs the tests and the type check and reports what they printed;
that run is the check. The maintainer runs Atrium and says whether a feature works.
**Rejected** — The maintainer repeating test runs; Claude claiming a feature works where it runs.
**Why** — Carried from Deno Atrium D23 (the maintainer, 2026-12-07) and not asked again at this
kickoff.

### 2026-12-09 · Node, not Deno or Bun

**Decision** — Atrium and everything of the maintainer's that ran on Deno moves to Node.
**Rejected** — Staying on Deno; waiting for a community fork of Deno; Bun.
**Why** — The maintainer, in the chat. The Deno company's team joined Cloudflare in October 2026
and Deno-led development ends about a year later. Bun is one company's runtime, the same
shape as what just ended: "I'm not doing bun, we'll do it node all the way, fool me once".

### 2026-12-09 · A rewrite to the idea, not a port of the code

**Decision** — Deno Atrium is set aside as reference (`docs/DENO-ATRIUM.md`). This
repository is written new, to the idea: "a runtime that imports applications like you
import libraries", one process and one dependency tree. Code size is not a criterion.
**Rejected** — Porting Deno Atrium's files with the fewest changes: its import map kept
alive by a module-resolution hook in `atrium.ts`, or by Node's `--preserve-symlinks`.
**Why** — The maintainer, in the chat: "I think you're looking at the existing code and saying 'how
do we keep this running with minimal changes' and I'm saying 'this is the vision, how do
we recreate it'." And of the old one: "it wasn't really a runtime as much as a
multi-tenant host."

### 2026-12-09 · A chamber is a package that declares its own dependencies

**Decision** — A chamber has its own `package.json` and declares what it needs. Atrium
and all chambers are installed by one install with one lockfile and run in one process.
Atrium keeps no list of its chambers' dependencies. The mechanism is one pnpm workspace
holding Atrium and the chambers, and task 02 proves it before anything is built on it.
**Rejected** — A hand-kept import map in Atrium (Deno Atrium D12). Chambers symlinked in
and registered by path (Deno Atrium D13, D14). An install per chamber: "an
over-engineered pm2 with nginx routing". Chambers installed into `node_modules` as git
dependencies, on the understanding, not checked at kickoff, that Node does not run
TypeScript from inside `node_modules`.
**Why** — The maintainer, in the chat: "The chamber should've declared its own dependencies", and
a single dependency tree is half of what the maintainer means by Atrium. The workspace was Claude's
proposal for getting both; the maintainer took it as the direction. That it works for TypeScript
chambers is not yet shown.
Milestone: After 02: a TypeScript chamber with a dependency of its own runs inside Atrium's process, from one install and one lockfile. Nothing later is worth building if this fails.

### 2026-12-09 · Atrium is a runtime: chambers call it, and run under it everywhere

**Decision** — A chamber calls Atrium as well as being called by it, and has no server
code of its own. It runs under Atrium on every machine: `atrium dev` in the chamber's
directory runs a one-chamber Atrium with a stand-in identity. There is no mode in which a
chamber runs without Atrium.
**Rejected** — Deno Atrium's contract, where a chamber was a `fetch` handler and a domain
and Atrium only called it (its D8, D10). A runtime API that stays optional so a chamber
can also run alone.
**Why** — The maintainer, in the chat: "Why not have atrium being like a real runtime?" The
chambers are the maintainer's own apps, so nobody needs one to run without Atrium. Today a chamber is
checked alone and first meets Atrium at deployment; under `atrium dev` the machine it is
written on and the server run the same code path.

### 2026-12-09 · The runtime API starts from what chambers already do

**Decision** — The API begins with four services, each something every existing chamber
does for itself today: listening, config, lifecycle (`start` / `stop`), identity and
data. A fifth is added only when a second chamber needs it.
**Rejected** — Designing the API in full before any chamber uses it.
**Why** — Every chamber depends on this contract, so each addition is paid for in all of
them. This was Claude's advice in the chat. The maintainer did not rule on the four one by one, and
closed the discussion with "I think we covered all bases". Tasks 03 and 04 fix the names
and shapes, and may change this list by a decision.

### 2026-12-09 · Which apps are chambers

**Decision** — Boxing-Clever, Dentro, Yubin and Bract are chambers. Mandy is not. A
chamber may be front-only: a package of static files with no handlers.
**Rejected** — Treating every app that had a Deno backend as a chamber.
**Why** — The maintainer, in the chat: "Mandy was never an atrium project, deno was just my go to
backend solution. Boxing-clever yes, dentro, yubin, bract even, I specifically wanted my
own stuff to be ran that way." On front-only: there is one today and it will probably be
rewritten as a fuller app, so it gets no special design.

### 2026-12-09 · Dentro is the first real chamber

**Decision** — Dentro is the chamber that shows the design holds for a real app.
**Rejected** — Yubin (the heaviest dependency tree, no tests); Boxing-Clever (just
deployed, the largest); a toy chamber written for the purpose.
**Why** — The maintainer chose it from those four at the kickoff. It is small, has two dependencies
of its own and has tests. Turning Dentro into a chamber is therefore part of phase 1. It
is done in Dentro's repository and recorded there; task 06 here is Atrium's side of it
and the run that shows the two together.
Milestone: After 06: Dentro runs under `atrium dev` on the Mac, with its dependencies declared in its own package.

### 2026-12-09 · Phase 1 ends on the Mac

**Decision** — Phase 1 closes with a local final run: `atrium dev`, the test suite, and
Atrium on the Mac with Dentro and Domo mounted. Domo and runtime-owned bundling of fronts
are in phase 1.
**Rejected** — A week of use on the server, or a day on the server, as the final run.
Cutting Domo or bundling from phase 1.
**Why** — The maintainer chose "local only" for the final run, and chose two cuts out of four
offered: the browser-side API and mounting without a restart. The maintainer did not cut Domo or
bundling.
Not in scope: deploying to the server, and retiring Deno Atrium there (phase 2).
Not in scope: a browser-side runtime API (front code asking Atrium who the person is, or to store something).
Not in scope: mounting or updating a chamber while Atrium keeps running.
Not in scope: turning Yubin, Bract and Boxing-Clever into chambers (each in its own repository, after task 06).

### 2026-12-09 · Working defaults set with the skeleton

**Decision** — These hold until a task changes one by a decision of its own: TypeScript
as Node runs it, with no build step for the server; `node:` built-ins and no HTTP
framework in Atrium's core; one hostname per chamber; `src/` for the runtime and `bin/`
for its command, with tests beside the unit; a file is split at about 400 lines.
**Rejected** — A compile step for the server. An HTTP framework in the core. Chambers
under paths of one hostname. A separate test folder.
**Why** — None of these was put to the maintainer at the kickoff. The first three are how Deno
Atrium worked (no build step; its D9; a hostname per chamber) and the design discussed
in the chat assumed them. The folder and file-size rules are the defaults the Unities
skeleton asks `CLAUDE.md` to state. They are written down so that a session has
something to follow, and named here so that nobody takes them for rulings.

## What was done

Created the repository at `~/dev/Atrium` on 2026-12-09, after moving the Deno
predecessor to `~/dev/Atrium-deno` (renamed, nothing in it changed).

Written by hand: `README.md`, `CLAUDE.md`, `docs/SPEC.md`, `docs/DENO-ATRIUM.md` (the
predecessor, feature by feature, each marked ported, dropped or open), `docs/SETUP.md`,
`docs/working-on-a-task.md`, `package.json`, `.gitignore`, and task files 00 to 10. Task
00 carries the kickoff decisions, twelve entries; tasks 01 to 10 are the plan of phase 1, ending
in the final run.

Planted from the `unities` plugin at 0.8.0 (runbook dated 2026-12-07), byte for byte:
`docs/UNITIES.md`, `.claude/hooks/check-unit.mjs`, `.claude/hooks/check-unit.test.mjs`,
`.claude/hooks/unities.manifest.json`, `scripts/compile-record.mjs`,
`scripts/compile-changelog.mjs`. `tasks/README.md`, `tasks/_template.md` and
`docs/reviewer.md` are the runbook's Appendix D and G, cut out of it unchanged. The
master used was the maintainer's checkout at `~/dev/Unities`, because the copy of the plugin synced
into the session that did this work was 0.6.5, older than what the maintainer's other repositories
run.

Written for this repository: `.claude/settings.json` (the `Stop` hook, and the
`PreToolUse` hook on `git commit`, both running the gate with `node`),
`.githooks/pre-commit`, and `.claude/hooks/unities.json`. What that last file is set to.
The first and last lines follow from decisions; the rest are settings nobody weighed:

- `scene` is `commit` (the staging decision);
- source is everything under `src/` and `bin/` that is not a `*.test.ts|js|mjs`, and a
  change to it needs a test, a doc line and a task record;
- `package.json` and `pnpm-workspace.yaml` are a role of their own, `manifest`, and a
  change to them needs a doc line and a task record but no test;
- nothing is retired; `base` is `origin/main`; a release may touch `CHANGELOG.md` and
  `package.json`;
- `designReader` is `false` (the decision on agents and readers).

Neither `src/` nor `bin/` exists yet. Task 01 creates the first file and changes these
patterns in the same commit if they do not fit.

`docs/DECISIONS.md` and `docs/PLAN.md` were compiled from the task files. In the
hand-written head of each, the words that say when it is compiled were changed from
"after each merge" to "before each commit", which is what strict means here.

**Checks.** Run by Claude with Node 22.23.5 and git 2.43.0 in a Linux environment, on
the Mac's folder; nothing was run by macOS itself, and no hook was fired by Claude Code.

- `node --test .claude/hooks/check-unit.test.mjs`: 121 tests, 119 pass, 0 fail, 2 skipped.
- `node scripts/compile-record.mjs --check`: exit 0, no output.
- A probe file `src/_unities_probe`, staged alone: `check-unit.mjs --staged` exits 2 with
  "Incomplete scene: no test change; no doc change; no task change." A real `git commit`
  of it is refused by the pre-commit hook with the same message. The probe was removed.
- The manifest probe of the runbook's section 6, step 6: with one line appended to
  `scripts/compile-record.mjs` in a temporary index, the gate exits 2 naming that file as
  edited. The file was restored from the master.
- `.claude/settings.json` and `.claude/hooks/unities.json` parse as JSON.
- A read-only session given only the repository answered what Atrium is, what was decided
  and what comes next, from the files. Where it said it had to guess (this record written
  ahead of its checks, two files disagreeing on when the record is compiled, the count of
  open points for task 07, the place of static files) is fixed in this same change or is
  an item in the review below.

**Not done, and one thing found.**

- The runbook's first check, `check-unit.mjs --branch HEAD`, cannot run in a repository
  that has no commit: `git diff --name-only HEAD` exits 128 and the script throws. So the
  `Stop` hook crashes in a repository before its first commit. It was not run. This is a
  finding for the plugin, not fixed here.
- `compile-changelog.mjs --dry-run` reads the record out of git history, so it has
  nothing to read before the first commit. It was not run.
- The runbook's steps 7 (adapted) and 8 (Codex) do not apply.
- No remote is set and nothing was pushed.
- `pnpm` was not used; the scripts were run with `node`.
- The two files under `.claude/` that are this repository's own were written through a
  shell on the Mac, with the maintainer's permission given in the chat, after the session's file
  tool refused to write into `.claude`.

Reviewed by: a read-only Claude subagent that had not seen the work, carrying out `docs/reviewer.md` against the whole tree (nothing was committed before this, so the tree is the diff).

## Review · 2026-12-09

Found by that reader. Each item was answered in this same change, before the commit.

### The record claimed checks that had not been run

**Found** — This record said `--branch HEAD` and the changelog dry-run were "run after the
commit" and gave no output for either, while no commit existed; it quoted a line of
output that `compile-record.mjs --check` does not print; and the boxes for the fresh
session and for this reading were ticked before either had happened.

**Done when**

- [x] a section 6 step that was run → the record gives its result as the command printed it
- [x] a section 6 step that could not be run before the first commit → the record says it was not run, and why
- [x] `compile-record.mjs --check` → the record says exit 0 with no output
- [x] this record → ends with `Reviewed by:` and is followed by this review

**Not asked** — any change to the planted `check-unit.mjs` to make `--branch HEAD` work without a commit.

### Two gate settings were called "not a decision"

**Found** — The record listed everything in `.claude/hooks/unities.json` as a setting
nobody decided, but `scene` follows from the staging decision and `designReader` from the
decision on agents and readers.

**Done when**

- [x] `scene` and `designReader` in the record's list → each names its decision
- [x] the other values in that list → still described as settings

**Not asked** — new decision entries for the settings.

### Choices with a rejected alternative that no decision recorded

**Found** — `docs/SPEC.md` and `CLAUDE.md` stated, as settled, TypeScript with no build
step, a core on `node:` built-ins, a hostname per chamber, the `src/` and `bin/` folders
with tests beside the unit, and the 400-line split. None was under `## Decisions`.

**Done when**

- [x] each of those five → is named in one entry under `## Decisions` that says who did and did not choose it
- [x] the eleven entries that were there → unchanged in title and order, so their numbers hold

**Not asked** — new rules beyond the ones `docs/SPEC.md` and `CLAUDE.md` already stated.

### Dentro was required by a milestone and ruled out by a scope line

**Found** — The milestone "Dentro runs under `atrium dev`", task 06 and task 10 need
Dentro turned into a chamber, while a `Not in scope:` line put "moving a chamber's own
code off Deno" outside phase 1.

**Done when**

- [x] Dentro → its conversion is in phase 1 by the decision that names it the first chamber, done and recorded in Dentro's repository
- [x] Yubin, Bract, Boxing-Clever → their conversion is what the `Not in scope:` line names
- [x] task 06's first two boxes → unchanged, since they are about Atrium's own docs and runtime

**Not asked** — work in `~/dev/Dentro` from this repository.

### `docs/working-on-a-task.md` disagreed with `tasks/README.md`

**Found** — It said a `## What was done` section "marks the task done", where the format
and the compiler say recorded until every box is ticked; and it named task files
`NN-short-description.md` without saying why that differs from the tracker-id rule.

**Done when**

- [x] a task with a record and an open box → the page calls it recorded, not done
- [x] a task with a record and every box ticked → the page calls it done
- [x] the file-name rule on the page → says this repository has no tracker and uses the step number

**Not asked** — any change to the planted `tasks/README.md`.

### The two compiled files disagreed on when they are compiled

**Found** — The head of `docs/PLAN.md` said "before each commit" and the head of
`docs/DECISIONS.md` still said "after each merge".

**Done when**

- [x] the head of `docs/DECISIONS.md` → says before each commit
- [x] `compile-record.mjs --check` after that change → exit 0

**Not asked** — any change to the compiler's default head.

### `docs/SETUP.md` said the gate guards a file it does not

**Found** — It listed `docs/UNITIES.md` among the planted files and said the gate refuses
any that differs from the manifest; the manifest holds the four scripts only.

**Done when**

- [x] the four scripts → the page says the gate checks them against the manifest
- [x] `docs/UNITIES.md`, `tasks/README.md`, `tasks/_template.md`, `docs/reviewer.md` → the page says they are replaced by a re-run and not checked by the gate

**Not asked** — any change to the manifest.

### Task 07 counted three open points where the predecessor page has four

**Found** — `docs/DENO-ATRIUM.md` also marks the session token's shape open, inside the
login row; task 07 spoke of "the three open rows" and no box covered the fourth.

**Done when**

- [x] the token's shape → named in task 07's context and covered by its box on open points
- [x] the three open rows → still covered by that box

**Not asked** — any change to task 07's other boxes.

## What was done · 2026-12-19 · the Unities 0.8.4

A re-run of the `unities` plugin, 0.8.4 (runbook dated 2026-12-19), over the 0.8.0
install. Copied from the plugin byte for byte: `docs/UNITIES.md`,
`.claude/hooks/check-unit.mjs`, `.claude/hooks/check-unit.test.mjs` and
`.claude/hooks/unities.manifest.json`. The two compilers in `scripts/` were already
equal to the 0.8.4 files and are unchanged.

What the new version brings, and where it landed:

- **The gate before a first commit.** `check-unit.mjs` measures a repository with no
  `HEAD` from the empty tree instead of throwing. This is the fault the first record above
  found ("`git diff --name-only HEAD` exits 128 and the script throws"), now fixed in the
  plugin rather than here.
- **A fix is read too.** In `CLAUDE.md`, the *Unities* paragraph gains the sentences of
  Appendix E that it lacked, after the one that ends "`Reviewed by:` line": a fix goes to a
  new reader, a review box is ticked only on a reader's finding after the fix, nothing is
  committed before a clean reading unless the maintainer orders it, and after the third
  unclean reading of fixes the maintainer rules. `<who>` is filled with "the maintainer".
  The design reader's two sentences are not added, since `designReader` is `false` (D2).
- **A record states roles.** The same paragraph gains the sentence that a record refers
  to a person by the role they hold, before "The developer's side of all this". This
  repository already did so (task 11); the sentence makes it standing.
- Nothing in the paragraph was reworded by the new version, so nothing was replaced; the
  repository's own wording (`pnpm`, the type check and tests run by the agent, "the
  maintainer") stays.
- `tasks/_template.md` asks for "by whom (their role here)", as Appendix D now does.
  `tasks/README.md` and `docs/reviewer.md` already equal Appendix D and G and are
  unchanged.
- `docs/working-on-a-task.md` gains, in *Finishing*, the line on roles and, in *A review
  round*, a paragraph on fixes being read again, and its checklist says so; 4.8 asks the
  guide to cover the first, and the second keeps the guide in step with `CLAUDE.md`.
- `docs/SETUP.md` names 0.8.4 and its date.
- The hand-written heads of `docs/DECISIONS.md` and `docs/PLAN.md` were read against the
  new version; no sentence in them is made wrong, and they are unchanged.

No decision was taken: nothing here chose between alternatives.

**Checks.** Run by Claude on the Mac with Node 26.15.0.

- `pnpm run test:hooks`: 125 tests, 124 pass, 0 fail, 1 skipped.
- `node .claude/hooks/check-unit.mjs --branch HEAD`, run before this record was written:
  exit 0, no output. On the staged scene before the reader it exits 2, naming only the
  missing `Reviewed by:` line, as `--staged` does.
- `node scripts/compile-record.mjs --check` on the staged scene: exit 0, no output; the
  compiled record did not change.
- `node .claude/hooks/check-unit.mjs --staged`, before the reader: exit 2, naming only the
  missing `Reviewed by:` line.
- `pnpm test` and `pnpm run typecheck` were not run: nothing in `src/` or `bin/` changed.

Reviewed by: two read-only Claude subagents (`unities:validator`) that had not seen the work, carrying out `docs/reviewer.md` against the staged diff. The first found one item, the `--branch HEAD` line below; the second, new to the work and the fix, found the scene clean and both boxes of that item to hold.

## Review · 2026-12-19

### The record reported `--branch HEAD` as silent without saying when

**Found** — The first reader of the 0.8.4 re-run ran `check-unit.mjs --branch HEAD` on the
staged scene and got exit 2 (the missing `Reviewed by:` line), where the *Checks* said
"exit 0, no output" without saying that run came before the record was written.

**Done when**

- [x] the `--branch HEAD` line in *Checks* → says it was run before the record was written, and what it prints on the staged scene before `Reviewed by:` is added
- [x] the other *Checks* lines (`test:hooks`, `compile-record.mjs --check`, `--staged`, `pnpm test` and `typecheck` not run) → unchanged

**Not asked** — any change to the planted files, to `CLAUDE.md`, or to the other sections of the record.
