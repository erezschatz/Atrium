# The tests in a coloured terminal

## Context

From the maintainer's run of task 17's last box, 2026-12-21, on the Mac. In the
maintainer's own terminal `pnpm test` in `~/dev/Atrium` printed 103 tests, 97 pass, 6
fail: the four cases of "a chamber failing outside fetch" and the two of "an error
outside any chamber", all in `bin/atrium.test.ts` (task 14). Each failed on its check
that the printed stack names the file that threw. The same tests pass where Claude runs
them.

Claude reproduced the six failures with `FORCE_COLOR=1` in the environment. With colour
on, Node prints the part of each path in a stack trace up to the current folder in grey,
so an escape code splits the path and a search for the plain path finds nothing. What
Atrium prints is right; the tests assumed no colour. The maintainer's terminal turns
colour on for the commands it starts, by some setting not looked into.

The maintainer chose to have this fixed before re-running task 17's last box.

**Promise** — The tests pass in my terminal as they do in Claude's.

**Acceptance**

- [x] Claude: `pnpm test` passes every test, run once with `FORCE_COLOR=1` in the environment and once without it
- [x] Claude: the tests of "a chamber failing outside fetch" and "an error outside any chamber" still check that the printed stack names the file that threw
- [x] Maintainer: in the maintainer's own terminal, `pnpm test` in `~/dev/Atrium` passes every test

## Decisions

### 2026-12-21 · The tests take the colour codes out of what the command printed

**Decision** — `stderrOf` in `bin/atrium.test.ts`, the one place those six tests read
the command's stderr from, keeps what arrives and hands the tests the text with its
terminal codes taken out, by `stripVTControlCharacters` from `node:util`. The checks
themselves are unchanged.
**Rejected** — Starting the command in the tests with colour turned off (`FORCE_COLOR`
removed and `NO_COLOR` set in its environment): the tests would then pass whatever the
command printed with colour on, which is what a person sees in a terminal. Matching the
path with a pattern that allows codes inside it.
**Why** — Claude's. What is checked is what the command says, the line, the error and
the file in its stack; colour is how Node shows it, not part of it. `node:util` is a
built-in, so nothing is added.

## What was done

2026-12-21. The tests that read the command's stderr pass with colour on.

- `bin/atrium.test.ts`: `stderrOf` keeps the raw text and gives the tests the text
  with terminal codes taken out; its old one-line comment is replaced by the one that
  says why. It is used by two loops of tests, the four cases of "a
  chamber failing outside fetch" and the two of "an error outside any chamber", which are
  unchanged and still
  check that the stack names `chambers/chamber-a/chamber.ts` and the preloaded
  `outside.mjs`, by their full paths.

Checked: before the change, `FORCE_COLOR=1 node --test --test-name-pattern=outside
bin/atrium.test.ts` printed 0 pass, 6 fail, the stack showing the path split by
`ESC[90m` and `ESC[39m` around the folder part, as in the maintainer's run. After it,
`FORCE_COLOR=1 pnpm test` printed 103 tests, 103 pass, 0 fail, and `pnpm test` without
it 103 tests, 103 pass, 0 fail. `pnpm run typecheck` printed no errors. No source
changed, so no doc line.

The last box is the maintainer's: in the terminal of the earlier run, `pnpm test` in
`~/dev/Atrium` should print 103 tests, 103 pass, 0 fail. That is also the first half
of task 17's last box, run again.

Reviewed by: two `unities:validator` subagents that had not seen the work, 2026-12-21. The first read the scene and found it could be committed, noting the old comment left above `stderrOf`, since removed; the second read the scene with that removal: no findings, boxes 1 and 2 hold by its own runs of `pnpm test` with and without `FORCE_COLOR=1` (103 tests, 103 pass, 0 fail each), the last box handed over; commit

## What was done

The maintainer's check for the last box, on the Mac, reported in the chat on 2026-12-21.
After this task's commit `96f8471`, asked "Did you re-run the three steps after the
fix?" (task 17's last box, whose second step is `pnpm test` in `~/dev/Atrium`), the
maintainer answered "Yes, all passed". This task's first record handed the box over as
a run "in the terminal of the earlier run"; neither the question nor the answer says
which terminal the re-run used. The box is ticked
from that answer. The run's output was not pasted, so the count of 103 tests is not
seen here; "all passed" is the maintainer's.

Nothing but this file, task 17's and `docs/PLAN.md` changed.

Reviewed by: a `unities:validator` subagent that had not seen the work, 2026-12-21: the last box holds on the maintainer's answer; it sent the record back with one finding, the review below, since corrected in place

## Review · 2026-12-21 · the maintainer's check

### Task 18's record says the re-run was in the first run's terminal, which the quote does not say

**Found** — The section above set the maintainer's answer against "in the terminal of
the first run", which neither the quoted question nor the answer says.

**Done when**

- [x] Task 18's new record, where it names the terminal → says that "in the terminal of the earlier run" was the hand-over in this task's first record, or does not name a terminal at all, and does not say which terminal the re-run used
- [x] The rest of that section (the quoted question and answer, the box ticked from the answer, the 103 count not seen, the list of changed files) → unchanged, and still true

**Not asked** — No change to the box's wording or to task 17's record on this point.

## What was done

2026-12-21. The answer to the review above: in the section before it, not yet
committed, the terminal is named only as the first record's hand-over, and the record
says the re-run's terminal was not stated. Nothing else in that section changed.

Reviewed by: a second `unities:validator` subagent that had not seen the work, 2026-12-21, reading the staged scene with this fix: both lines of the review above hold, the record claims no more than the maintainer's answer; no finding in this file
