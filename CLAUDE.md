# CLAUDE.md

How to work in this repository.

## Read first, in this order

1. `docs/SPEC.md` — what Atrium is, its scope, and what is still open
2. `docs/DECISIONS.md` — what was decided and rejected (compiled; never edited)
3. `docs/PLAN.md` — the steps, one per task file, with status (compiled; never edited)
4. `tasks/README.md` — the task file format; `docs/working-on-a-task.md` — the practice

`docs/DENO-ATRIUM.md` describes the predecessor; read it when a task ports something.
`docs/SETUP.md` is for toolchain problems only.

## Commands

```bash
pnpm test                        # the tests of src/, bin/ and domo/ (node --test)
pnpm run typecheck               # the type check (tsc, no output files)
pnpm run record                  # compile docs/DECISIONS.md and docs/PLAN.md from tasks/ — before every commit
pnpm run changelog -- <version>  # compile CHANGELOG.md at release; commit with --no-verify
pnpm run test:hooks              # tests of .claude/hooks/check-unit.mjs
pnpm install                     # also points git at .githooks (the `prepare` script)
```

Each script is plain `node`, so `node scripts/compile-record.mjs` works where pnpm is not
at hand. Atrium needs Node 26 or newer (`engines` in `package.json`). Atrium runs from a
host folder, not from this repository (`docs/SPEC.md`, *What a chamber is*). The tests run
`pnpm install` in temporary hosts, so they need pnpm and, the first time, the registry;
the HTTPS test makes its certificate with `openssl`. `pnpm run test:hooks` takes about two minutes; run it when the gate's
settings change, not on every commit.

## Code rules

- **TypeScript that Node runs as it is.** Node strips types and transforms nothing: no
  enums, no namespaces, no constructor parameter properties, no decorators. Import with
  the `.ts` extension. Current JavaScript throughout (`const`/`let`, arrow functions,
  template strings); nothing is written in an older style for compatibility.
- **Plain over clever.** If a construct would make a strong Node developer stop and work
  out what it does, write the plain form.
- **`node:` built-ins first.** No new dependency without a row in the stack table of
  `docs/SPEC.md`, in the same commit. The core has no HTTP framework.
- **Folders.** `src/` for the runtime, `bin/` for its command, `domo/` for the dashboard,
  a chamber that nothing in the other two may name; tests beside the unit as
  `<name>.test.ts`. A new top-level folder is a decision.
- **One file per unit;** split at about 400 lines.
- **Comments say why,** not what.
- **Nothing a chamber needs is listed in Atrium.** A chamber declares its own
  dependencies; if Atrium has to name a chamber's package, the design has been broken.

## The Unities

The work, its record and its location are the same thing at the same time. Every commit
that changes source also carries its test, its doc line and a `## What was done` section
appended to the task file in `tasks/`, read cold against the diff by a reader that did not
write it: code, test, document, review are one unit. This is enforced, not requested:
`git commit` refuses an incomplete scene, and a Stop hook says what a half-recorded change
still lacks (`.claude/hooks/check-unit.mjs`, configured in `.claude/hooks/unities.json`).
`CHANGELOG.md` is compiled from task records at release (`pnpm run changelog -- <version>`)
and is never edited by hand. A scene ends at its commit, not at the end of a turn: if you
are unsure, stop and ask, and leave the change uncommitted until it is finished. If it is
abandoned, revert it; do not leave it for later.
Any choice with a rejected alternative gets a dated entry under `## Decisions` in the task
file of the work that made it; a listed decision is not reopened quietly but by a new
entry that supersedes it. `docs/DECISIONS.md` and `docs/PLAN.md` are read, never written:
they are compiled from the task files (`pnpm run record`), the commit carries the
compiler's output, and the gate refuses one where they are out of date. A review item
(`## Review` in the task file) is done when every *Done when* line holds for the running
program, not when its wording is satisfied; whatever a fix needs beyond its item is
recorded as a decision before it is built. Before committing, give the staged diff and
the task file to a reader that has not seen the work — a read-only subagent, never
yourself — to carry out `docs/reviewer.md`; write what it finds into the task file and
its name on the record's `Reviewed by:` line. A fix is a change and is read like one:
after answering what a reader found, give the staged diff to a new reader, and tick a
review box only when a reader that read the fix found it to hold, never on your own
reading. Do not commit, or offer to, before a reading of the scene as it stands comes
back clean, and never with a review box open or ticked unread, unless the maintainer orders it
after you said what no reader has seen. If the third reading of fixes, the scene's
fourth, is still not clean, stop fixing: tell the maintainer what each round found and whether you take what is
left for a fault, a case that will not happen or a matter of wording, and let them rule
(`docs/UNITIES.md`, Appendix G, *A fix is read too*). The agent runs the type check and the tests
itself and reports what they printed; that run is the check, and nobody repeats it. It
does not claim a feature works where it runs; the maintainer does. A box you checked by
reading the code or by a command whose output you report, or a review box the reader
found to hold, you tick; do not ask anyone to tick it for you. A box that can only be
checked by running the program you leave open and hand to the maintainer, those boxes alone, each
with what to do and what should be seen. In a task file, a box, a comment or a commit
message, refer to a person by the role they hold in the case (the developer, the
reviewer, the project owner, the client, a user), as this repository calls that role; if
you cannot tell which role someone holds here, ask. The developer's side of all this is
`docs/working-on-a-task.md`.

## Division of labour

The repository is public. It names no person: the one who runs and owns the project is
*the maintainer* (`Maintainer:` as the actor of an acceptance box), in records, docs and
commit messages alike.

Claude writes the code, its tests, the doc line and the task record; runs the tests and
the type check; and reports their output. A run Claude reports is the check, and the maintainer
does not repeat it.

The maintainer runs Atrium on the Mac, opens the affected chamber in a browser, and says whether it
works. A record says a feature was "verified" only with the maintainer's date and what the maintainer ran.

Claude does not start work on a chamber's own repository from here. A change a chamber
needs is described in the task's record, for that repository to take up.
