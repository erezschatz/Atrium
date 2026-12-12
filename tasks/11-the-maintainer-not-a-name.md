# The maintainer, not a name

## Context

Asked by the maintainer on 2026-12-12, in the chat, after the records of tasks 00 to 03
had filled with the maintainer's first name: the repository is public, and nearly every
record named the maintainer. Claude put two questions; the maintainer chose to be called
*the maintainer*, and to have the name replaced in the files without rewriting git
history.

**Promise** — The repository's records and docs do not name me; they say who did what
by role.

**Acceptance**

- [x] Claude: outside git history, the name appears only where the decisions below keep it, and a search of the tree shows that
- [x] Claude: `CLAUDE.md` tells every session to name no person and to say *the maintainer*
- [x] Claude: `node scripts/compile-record.mjs --check` exits 0 after the change

## Decisions

### 2026-12-12 · The record names no person; it says *the maintainer*

**Decision** — Records, docs and commit messages name no person. The one who runs and
owns the project is *the maintainer*, and `Maintainer:` is the actor of an acceptance
box that only the maintainer can check. The name is replaced in every file of the tree,
decision entries included: their wording changes, not their substance. Git history is
left as it is. Kept, each for its own reason: the copyright lines of `LICENSE` and of
the four planted Unities scripts (a license's holder, and files the gate refuses to see
edited); the GitHub account in the remote's and the Unities URLs (an address, not a
mention); and the title of D3, which the compiler refuses to change (the next decision).
A home-folder path inside quoted program output is written `/Users/<name>/…`: a
placeholder that reads as one, where `~/…` would pass for what the program printed.
**Rejected** — *The owner*; *the developer* (Claude develops here too, and its boxes say
`Claude:`). Only new text using the role word. Rewriting git history and force-pushing
`main`, so that every commit id changes.
**Why** — The maintainer chose the word and the in-place replacement on 2026-12-12, from
the options Claude put. The repository is public, and the records read as a diary of
one person rather than a project's.

### 2026-12-12 · Claude runs the tests; the maintainer runs the program

**Decision** — As D3, in the words of the decision above: Claude runs the tests and the
type check and reports what they printed, and that run is the check; the maintainer runs
Atrium and says whether a feature works.
**Rejected** — Retitling D3 in task 00 and in `docs/DECISIONS.md` by hand, as a one-off
exception to "a compiled decision is never retitled".
**Why** — The compiler refuses a retitle, and the rule it keeps is what makes a decision
number stable. The maintainer chose to supersede on 2026-12-12. D3's title keeps the name;
its body is rewritten like every other entry's.
Supersedes: D3

## What was done

- The name replaced by *the maintainer* in `CLAUDE.md`, `docs/SPEC.md`, `docs/SETUP.md`,
  `docs/working-on-a-task.md`, `docs/DENO-ATRIUM.md` and task files 00 to 10, and in the
  compiled `docs/DECISIONS.md` through the compiler. Acceptance box actors became
  `Maintainer:`. A mechanical pass, then every line read and fixed by hand: capitals
  where the role word starts a sentence, and the pronouns that went with the name
  ("his", "he", "put to him") made neutral. Home-folder paths in quoted output are
  written `/Users/<name>/…`, as decided.
- `src/hostnames.test.ts`: the fixture scope `@<name>/bract` became `@example/bract`;
  the test checks the same rule.
- `CLAUDE.md`, *Division of labour*: a paragraph saying the repository names no person.
- Checks, run by Claude: `pnpm test` 42 tests, 42 pass, 0 fail; `pnpm run typecheck` no
  output, exit 0; `node scripts/compile-record.mjs --check` exit 0, no output. A search
  of every tracked and untracked file for the name finds it only in the copyright lines
  of `LICENSE`, `.claude/hooks/check-unit.mjs`, `.claude/hooks/check-unit.test.mjs`,
  `scripts/compile-record.mjs` and `scripts/compile-changelog.mjs`, and in D3's title
  (task 00 and `docs/DECISIONS.md`); the lower-case form only inside the GitHub account
  name `erezschatz`.
- Outside the repository: Claude's own memory for this project now holds the rule, so a
  later session keeps it.

Reviewed by: a read-only Claude subagent that had not seen the work, carrying out `docs/reviewer.md` against the staged diff and this file; its two findings are below, answered in this same change.

## Review · 2026-12-12

Found by that reader, which otherwise found every changed line to keep its meaning,
every box's state unchanged, the quotes intact and the search showing only the kept
cases.

### A leftover "He" for the maintainer

**Found** — the Why of "Phase 1 ends on the Mac" in task 00, and its compiled copy,
still read "He did not cut Domo or bundling." after a sentence that now opens "The
maintainer chose".

**Done when**

- [x] that Why in task 00 → refers to the maintainer without "He"
- [x] the same entry in `docs/DECISIONS.md` → matches task 00 word for word, as produced by the compiler, and `--check` exits 0
- [x] a whole-word search of every `.md` file in the tree for he, his, him or himself → finds them only in this file's record, where they are quoted
- [x] the entry's title, Decision, Rejected and the "Not in scope" line → unchanged

**Not asked** — any other rewording of that entry.

### Quoted program output changed to `~/…`, which the program does not print

**Found** — task 02 quoted `mounted one from ~/atrium-host-check/one` as what the
command printed and should print, while it prints an absolute path; the change was in
the record but in no decision.

**Done when**

- [x] the expected line in the first record of task 02 → shows the user folder as a placeholder, `/Users/<name>/atrium-host-check/one`
- [x] the two printed lines in the second record of task 02 → handled the same way
- [x] the first decision of this file → says how home-folder paths inside quoted output are written
- [x] the lower-case name search → still finds only `erezschatz`

**Not asked** — changing what `bin/atrium.ts` prints.

