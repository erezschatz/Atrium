# A response that never ends

## Context

From the review of 2026-12-19 (see `tasks/12-who-can-reach-atrium.md` for how it came
about).

Found: closing Atrium waits for every request already given to a chamber to be answered,
its body sent (the lifecycle decision of task 04, which set a response that never ends
aside as "none in phase 1"). With a fixture chamber streaming without end and one client
reading it, `close()` had not resolved after 3 seconds. Under plain `atrium` the second
signal is the way out. Under `atrium dev` there is none: a saved file sends the child
one `SIGTERM` and waits for its exit without limit (`src/dev.ts`, `restart`), so the
terminal prints `starting again` and nothing starts. A chamber with an event stream or a
long download does this at every save.

What a restart does with such a response (cut it after a time, cut it at once under
`atrium dev`, or something else) is this task's decision; task 04 rejected a drain
timeout for the plain command, and that entry is superseded only by a new one.

Also from the review: Ctrl-C from a real terminal under `atrium dev` is in no test, and
the maintainer's report for task 05 covered it only as part of "it works". It gets a box
of its own here.

**Promise** — When I save a file, my apps restart, whatever a browser tab still has open.

**Acceptance**

- [x] Claude: a test runs `atrium dev` with a fixture chamber whose response never ends and a client reading it, changes a file, and shows the chamber answering again from the new process
- [x] Claude: the same test shows the replaced chamber's `stop` ran before the new start
- [x] Claude: a test shows a restart with no request in flight behaving as it does now
- [x] Claude: `docs/SPEC.md` says what happens to a response still open when a change starts Atrium again; the choice is a decision in this file
- [x] Maintainer: on the Mac, in a terminal, one Ctrl-C under `atrium dev` with Dentro mounted returns the prompt, and the terminal shows no `stopped before every chamber had stopped` line

## Decisions

### 2026-12-19 · Under `atrium dev` a stop waits one second for open responses, then cuts them

**Decision** — A stop may have a limit: `ATRIUM_STOP_WAIT`, in seconds, read from the
environment like Atrium's other settings and never part of a chamber's `config`. Unset,
a stop waits for every request already given to a chamber to be answered, as task 04
decided, and a second signal is the way out. `atrium dev` sets it to `1` for the Atrium
it starts, unless it is set already; so a save, and Ctrl-C, wait one second and then cut
what is still open. This narrows D37 (task 04, "Chambers start before Atrium listens and
stop after it closes"), which rejected a drain timeout: that rejection now holds only
while the variable is unset. Plain `atrium` with `ATRIUM_STOP_WAIT=5` cuts what is open
after five seconds, stops the chambers and exits 0. The rest of D37 stands.
**Rejected** — A limit for the plain command by default (10 seconds), which would
supersede D37's rejection outright. Cutting every connection at once under
`atrium dev`, with no wait: a request a chamber is still working on could then finish
after that chamber's `stop`. Handing the limit to the Atrium that `atrium dev` starts by
something the plain command does not read for itself, an argument or a variable not in
the spec, so that the plain command could never be given one.
**Why** — The maintainer chose it on 2026-12-19, from the three Claude offered. A change
has no second signal, so under `atrium dev` a response that never ends held the restart
for good. One second lets an ordinary request finish, which keeps "no request after
`stop`" for everything but what is cut. The plain command is left as decided: what stops
Atrium on the server, and how long that waits, is phase 2's to know. A setting is how
the limit reaches the Atrium that `atrium dev` starts, as `ATRIUM_PORT` does, and it
leaves the server able to set one without a change here.

### 2026-12-19 · What the limit cuts, and what it leaves

**Decision** — When the limit has passed with requests unanswered, Atrium prints
`atrium: <n> request(s) not answered after <s> s; their connections are cut`, closes
every connection, gives the cut requests 100 ms to finish, and then stops the chambers
whether or not they have. A value that is not a number from 0 to 3600 stops the start
with `ATRIUM_STOP_WAIT is not a number of seconds: <value>`; empty, or only spaces, counts
as not set; `0` cuts at once.
**Rejected** — Waiting, after the cut, until every cut request has finished: a chamber
whose `fetch` never settles would hold the stop as the open response did. No wait after
the cut at all: a chamber's body stream is cancelled by the cut a moment later, and its
`cancel` would then arrive after its `stop`.
**Why** — Claude's. With a limit, a stop has to end; a request still unanswered when it
has passed, slow or never to be answered, is what the limit exists for, so it is the one
case where a `stop` may run while a `fetch` is pending, and the spec says so. The 100 ms is not a setting: it only orders `cancel`
before `stop` for a chamber that answers the cut at once, which the test shows.

## What was done

- `src/serve.ts`: `ServeOptions` has `stopWaitMs`; `readServeOptions` reads
  `ATRIUM_STOP_WAIT`; `close` with a limit waits that long for the requests not yet
  answered, then prints the line, cuts the connections, waits up to 100 ms more and
  stops the chambers. With no limit it does what it did.
- `src/dev.ts`: `devEnv` gives the Atrium it starts `ATRIUM_STOP_WAIT=1` unless the
  variable is set.
- `src/runtime.ts`: `ATRIUM_STOP_WAIT` is one of Atrium's own settings, left out of
  every chamber's `config`. `src/api.ts`: the comment on `stop` names the limit.
- Tests, 4 new, 79 in all, and the boxes they answer:
  1. and 2. `src/dev.test.ts`, *a change starts Atrium again though a response that
     never ends is still open, after the chambers have stopped*: the fixture chamber
     `other` now answers `/forever` with a body that never ends; with a client reading
     it, a changed file is answered from the new process, the line about the cut is
     printed before the new `listening` line, and the replaced chamber's `stopped` file
     holds its word. Run with `ATRIUM_STOP_WAIT=` (empty, so no limit) this test failed
     after 20 s with nothing listening; before its connection was closed in a `finally`
     that run never ended at all, which is the fault itself.
  3. The restart tests that were there pass unchanged, each with no request in flight.
     `src/runtime.test.ts`, *given a limit, a request answered within it is waited for
     as before*: a 300 ms request under a 5 s limit is answered, then `stop`.
  - Also in `src/runtime.test.ts`: *given a limit, closing cuts a response that never
    ends, and the chamber hears of it before its stop* (the log reads `start`, `fetch
    /forever`, `cancelled`, `stop`, and closing takes under 1.5 s with a 200 ms limit);
    *given a limit, a chamber that never answers is left after it, and its stop still
    runs*. `src/serve.test.ts`: the setting's values and refusals. `devEnv`'s default
    and a set value. `ATRIUM_STOP_WAIT` not in a chamber's config.
- Docs: `docs/SPEC.md` (the settings table, the `stop()` row, the second point of
  `atrium dev`); `README.md` (the list of settings).
- Not tried by a test: `ATRIUM_STOP_WAIT` on the plain command through a signal (the
  limit is tried on `close` and through `atrium dev`); several requests cut at once,
  where the line's count would be more than 1; a request that arrives during the wait:
  it is answered 503, reaches no chamber and is not waited for, and it is in the line's
  count only if its 503 is still being sent at the moment of the cut.
- A cut response is also logged by the line task 15 is about, `response to … broke
  off`, with its stack: seen in the test run, left to that task.
- Checked: `pnpm run typecheck` and `pnpm test`, run by the reader named below.

**For the maintainer's box.** In `~/atrium-host`: `pnpm install`, then
`ATRIUM_PORT=9128 pnpm exec atrium dev`, and open `http://dentro.localhost:9128/`. Press
Ctrl-C once in that terminal. The prompt should come back within about a second, and
nothing printed after the Ctrl-C should read `atrium: stopped before every chamber had
stopped`. Afterwards `pnpm install --force` in `~/dev/Atrium`.

Reviewed by: a `unities:validator` subagent that had not seen the work, 2026-12-19 (first read; it sent the change back, see the review below)

## Review · 2026-12-19

By the `unities:validator` subagent, reading the staged diff cold under
`docs/reviewer.md`. It ran `pnpm run typecheck` (no errors), `pnpm test` (79 tests, 79
pass, 0 fail) and `compile-record.mjs --check` (exit 0), and ran `src/dev.test.ts` with
`ATRIUM_STOP_WAIT=` to see the new test fail without the limit, which it did. It found
boxes 1 to 4 to hold, and no case where the new `close` stops a chamber earlier than
the record says or cannot finish. Its verdict was to send the change back, for these
three.

### The plain command gets a drain timeout when the variable is set, and the decision says it is left as decided

**Found** — `src/serve.ts`, `readServeOptions` and `close`: plain `atrium` with
`ATRIUM_STOP_WAIT` set cuts open responses after the limit, while D37 rejected a drain
timeout and the first decision here said "the plain command is left as decided", with
no word on D37 and no other way named for the limit to reach the Atrium that `atrium
dev` starts.

**Done when**

- [x] plain `atrium`, `ATRIUM_STOP_WAIT` unset, a response that never ends, one `SIGTERM` → the stop waits until a second signal, as now
- [x] plain `atrium`, `ATRIUM_STOP_WAIT=5`, a response that never ends, one `SIGTERM` → what the program does (cut after 5 s, chambers stopped, exit 0) is what a decision in this file says it does, with D37's rejection of a drain timeout named as narrowed or superseded by it
- [x] `atrium dev`, variable unset, a save with a response open → cut after 1 s and started again, as now

**Not asked** — A default limit for the plain command, a second setting, or a change to how `atrium dev` hands the limit to the Atrium it starts.

### A value of only spaces is taken as 0 and cuts at once

**Found** — `src/serve.ts`: `Number(' ')` is 0, so `ATRIUM_STOP_WAIT=" "` passed the
check and gave a limit of 0, where the decision says empty counts as not set and
anything that is not a number stops the start.

**Done when**

- [x] `ATRIUM_STOP_WAIT=" "` → the start stops with `ATRIUM_STOP_WAIT is not a number of seconds:`, or it counts as not set, and the decision says which
- [x] `ATRIUM_STOP_WAIT=""` → no limit, as now
- [x] `ATRIUM_STOP_WAIT=0`, `0.5`, `1`, `3600` → 0, 500, 1000 and 3600000 ms, as now
- [x] `ATRIUM_STOP_WAIT=soon`, `-1`, `3601` → the start stops with the line, as now

**Not asked** — A change to how `ATRIUM_PORT` or any other setting is read, or a stricter number format.

### The record says a 503 request during the wait is waited for; it is only counted

**Found** — the first `## What was done`, *Not tried by a test*: "a request that
arrives during the wait and is answered 503, which is counted among those waited for".
The set `close` waits on is fixed when it begins; such a request is only in the printed
count, and only while its 503 is still being sent.

**Done when**

- [x] a request arriving on an open connection during the wait → answered 503, reaches no chamber, and the stop does not wait for it, as now, and the record says that
- [x] the count in the cut line → the requests unanswered at that moment, as now, and the record says a 503 still being sent is among them

**Not asked** — A change to which requests `close` waits for, or to the line's wording.

The reader also noted: the spec and the second decision said a chamber that "never"
answers is left after the limit, where a slow one is left too; the spec's `stop()` row
gave `cancel` before `stop` without the 100 ms; no test asserts the cut line is absent
on a restart with nothing open; no test tries a stream with nothing flowing; and, there
before this change, a chamber's `stop` that hangs still holds a restart under `atrium
dev`, which has no second signal.

## What was done

In answer to the review above, before the first commit of this task.

- `src/serve.ts`: an `ATRIUM_STOP_WAIT` of only spaces counts as not set.
- `bin/atrium.test.ts`, two new tests through the installed plain command, each with a
  client reading a response that never ends: with no `ATRIUM_STOP_WAIT`, 1.5 s after
  `SIGTERM` the command is still stopping and no chamber has stopped, and a second
  signal ends it with exit 1 and its line; with `ATRIUM_STOP_WAIT=0.5`, one `SIGTERM`
  prints the line about the cut, the chamber's `stop` runs and the exit is 0. The second
  item's 5 s is tried as 0.5 s. This takes "`ATRIUM_STOP_WAIT` on the plain command
  through a signal" off the first section's list of what no test tries.
- `src/serve.test.ts`: `' '` gives no limit, `3600` is 3600000 ms, `3601` is refused.
- The first decision now names D37 and says what of it is narrowed, and names the
  rejected private channel; the second says only spaces counts as not set, and "still
  unanswered", not "never answers". Both were written in this same change and had not
  been committed.
- The first record's sentence on a 503 during the wait is corrected in place.
- `docs/SPEC.md`: the settings row says a slow request is left too, and that only spaces
  is unset; the `stop()` row says the limit applies under plain `atrium` as well, and
  gives the 100 ms.
- The reader's other notes are not answered here: a test that the cut line is absent on
  an idle restart, and one of a stream with nothing flowing, were not written. A `stop`
  that hangs under `atrium dev` was there before this task and is not fixed by it; it
  has no task file yet, and is put to the maintainer with this change.
- 81 tests in all.
- Checked: `pnpm run typecheck` and `pnpm test`, by the reader named below.

The reader's notes on its second reading, none a finding and none changed after it: the
first decision's Why still says "the plain command is left as decided", which beside the
narrowing sentence means by default; `withOpenResponse` in `bin/atrium.test.ts` waits
for the first `tick` with no bound, so a broken fixture would hang the run instead of
failing it; and the `startIn` helper there gained an environment argument, which this
section did not name.

Reviewed by: the same `unities:validator` subagent, 2026-12-19, reading the re-staged diff against its own items: all nine lines of the review and boxes 1 to 4 hold, nothing new found, recommendation merge; `pnpm run typecheck` printed no errors and `pnpm test` printed 81 tests, 81 pass, 0 fail

## What was done

The maintainer's check for box 5, on the Mac, reported in the chat on 2026-12-19 in two
parts; the box ticked from both.

- The steps Claude gave: in `~/atrium-host`, `pnpm install`, then `ATRIUM_PORT=9128 pnpm
  exec atrium dev`; open `http://dentro.localhost:9128/` and see Dentro load; press
  Ctrl-C once in that terminal; the prompt should come back within about a second, and
  nothing after the Ctrl-C should read `atrium: stopped before every chamber had
  stopped`.
- The first report: "Ctrl-C worked, prompt came back." Claude first wrote a record that
  ticked the box on it, reasoning that the line is printed only on a second signal. A
  reader refused that record: the prompt comes back after a second signal too, so the
  report said nothing of the line, nor of how many times the key was pressed; and under
  `pnpm exec` one press might reach `atrium dev` twice, which nothing in this repository
  settles. That record was taken back before any commit.
- Claude then asked: "After one Ctrl-C, was the 'stopped before every chamber had
  stopped' line absent?", and in the same message whether Ctrl-C was pressed once. The
  answer: "No line, just closed".
- What this record claims: the prompt came back and the line was not printed. The answer
  does not count the presses in so many words; it was given to a question that said
  "after one Ctrl-C". The line is printed whenever a second signal reaches Atrium while
  it stops, so its absence also means that one press did not arrive as two.
- Not reported, and not claimed: how long the prompt took, and whether the check was run
  again for the second answer or read from the first run's terminal. The first run was
  made before the commit of this task's change, `34fd6f6`, on the working tree as the
  first reader saw it; the fixes made after that reading do not touch what Ctrl-C does
  under `atrium dev`.
- This also answers the gap the review of 2026-12-19 named for task 05: Ctrl-C from a
  real terminal under `atrium dev` now has a report of its own.

The change is this file and `docs/PLAN.md`; nothing in the code or the other docs was
touched.

The reader's notes on its second reading, none a finding: the sentence above on one
press not arriving as two holds for this run only, since a second signal that came after
Atrium had exited would leave no line either, and it does not show what pnpm does in
general; and its first finding is told in this section in prose, where this file's
earlier round is a `## Review` section, which it found acceptable.

Reviewed by: a `unities:validator` subagent that had not seen the work, 2026-12-19, twice: it sent the first record of this check back, as told above, and on this one found box 5 justly ticked and nothing else, recommendation merge; `pnpm run typecheck` printed no errors and `pnpm test` printed 81 tests, 81 pass, 0 fail
