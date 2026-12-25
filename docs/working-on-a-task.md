# Working on a task

For whoever picks up work in Atrium: the maintainer, or a Claude session. `tasks/README.md` is the
file format; this page is the practice. The agent-facing rule is the *Unities* section of
`CLAUDE.md`.

## 1. Receiving a task

A task is a file in `tasks/`, named `NN-short-description.md`. This repository has no
tracker, so the prefix is the step's number: its place in the plan (`docs/PLAN.md`), not
a priority. Its `## Context` is the brief: what was asked,
the **Promise** and the **Acceptance** boxes. Do not rewrite the context once work starts.

Something new turns up while working (a bug, an idea, a request)? It becomes a new task
file (next free number) or, if it is a choice, a `## Decisions` entry in the task being
worked. There is no TODO file.

## 2. Doing the work

Atrium runs **strict** staging: the commit is the scene. A commit that changes source
carries everything that belongs to it.

Turn on the git binding once per checkout:

    git config core.hooksPath .githooks     # `pnpm install` does this too

What counts as what (the patterns are in `.claude/hooks/unities.json`):

| Role | Files | A change needs |
| --- | --- | --- |
| source | everything under `src/`, `bin/` and `domo/` that is not a test | a test, a doc line, a task record |
| test | `*.test.ts`, `*.test.js`, `*.test.mjs` under `src/`, `bin/` and `domo/` | — |
| manifest | `package.json`, `pnpm-workspace.yaml` | a doc line, a task record |
| doc | anything in `docs/`, any `README.md`, `CLAUDE.md` | — |
| task | `tasks/NN-*.md` | — |
| never edited by hand | `CHANGELOG.md`, `docs/DECISIONS.md`, `docs/PLAN.md` (compiled); `docs/UNITIES.md`, `.claude/hooks/check-unit*.mjs`, `.claude/hooks/unities.manifest.json`, `scripts/compile-*.mjs` (planted) | — |

## 3. Finishing

In the same commit as the code:

1. The test, beside the unit.
2. The doc line: `docs/SPEC.md`, `CLAUDE.md` or a README, whichever the change makes
   untrue. A new dependency is a row in the spec's stack table.
3. If you chose one thing over another, a `## Decisions` entry in the task file
   (`### YYYY-MM-DD · title`, then **Decision** / **Rejected** / **Why**, no number).
4. Last, a `## What was done` section: what changed, and how it was checked. With it the
   task is recorded; it is done when every box in the file is ticked as well. Its last line is `Reviewed by: <who>`: someone (or a read-only
   subagent) who did not write it read the staged diff against it, carrying out
   `docs/reviewer.md`, and what it found is written into the task file. Once committed it
   is only corrected, never added to as new work; more work is a further section.

   A box is ticked by whoever performed its check, Claude included: a box checked by
   reading the code or by a command whose output is reported is ticked by Claude. The maintainer is
   handed only the boxes that can only be checked by running Atrium, each with what to do
   and what should be seen.

   A record refers to people by the role they hold in the case (the maintainer, the
   reviewer, a user), never by a name; if it is not clear which role someone holds, ask.
5. Compile the record, then commit:

       pnpm run record          # or: node scripts/compile-record.mjs

   `docs/DECISIONS.md` and `docs/PLAN.md` are only ever read. The compiler numbers new
   decisions (`D<n>`) and lists the task in the plan.

## 4. At the commit

The pre-commit hook (and, in Claude Code, a `PreToolUse` hook on `git commit`) runs
`.claude/hooks/check-unit.mjs`; a `Stop` hook runs it at the end of every turn as well,
but only says what is missing, since a turn may end to ask. It refuses a commit that
changes source without a test, a doc and a task change; edits a compiled or planted file;
carries a stale compiled record; has a record without `Reviewed by:`; or has an
acceptance box that names an outcome instead of a check. To see what it would say:

    git add -A && node .claude/hooks/check-unit.mjs --staged

If a change cannot be completed with its record in this sitting, revert it. `--no-verify`
is for release commits only.

**Releases.** `pnpm run changelog -- <version>` compiles `CHANGELOG.md` from the records
since the last tag; commit it with `git commit --no-verify` and tag the commit.

## 5. A review round

A review is written into the task's own file as `## Review · <date>`. Each item has
**Found** (where, what happens now), **Done when** (one box per case, `case → outcome`,
including the cases that must not change) and **Not asked** (what the fix must not add).

Answering one: the item is done when every *Done when* line holds for the running
program, not when its wording is satisfied; a test for it exercises behaviour, not the
text of a source file. Anything the fix needs beyond the item is a `## Decisions` entry
before it is built; what *Not asked* names is not built without asking. After the last
item, read the whole diff of the round once for what the fixes added or broke. The answer
is a further `## What was done` section.

A fix is read too. After answering what a reader found, the staged scene goes to a new
reader, and a review box is ticked only when a reader that read the fix found it to
hold. Nothing is committed before a reading of the scene as it stands comes back clean,
unless the maintainer orders it after being told what no reader has seen. If the third
reading of fixes (the scene's fourth) is still not clean, the fixing stops and the
maintainer rules on what is left (`docs/UNITIES.md`, Appendix G, *A fix is read too*).

## 6. Checklist

- [ ] task file exists; context untouched
- [ ] code, test, doc line, and `## Decisions` for any choice — in one commit
- [ ] boxes Claude could check are ticked; the rest handed to the maintainer with what to do and see
- [ ] `## What was done` last, ending in `Reviewed by:`; fixes read again until a reading is clean
- [ ] record compiled, `docs/DECISIONS.md` / `docs/PLAN.md` staged
