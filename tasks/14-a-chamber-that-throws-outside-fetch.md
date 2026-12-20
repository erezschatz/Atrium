# A chamber that throws outside `fetch`

## Context

From the review of 2026-12-19 (see `tasks/12-who-can-reach-atrium.md` for how it came
about).

Found: the decision "A failing chamber gets a 500, not a crash" (task 03) gives its
reason as "one chamber's bug must not take the others down". That holds for a throw
inside `fetch`. A fixture chamber that threw in a timer it had set reached the process
as an uncaught exception; `bin/atrium.ts` has no handler for one, nor for an unhandled
rejection, so Atrium ends at once: every chamber is gone, no `stop` runs, and under
plain `atrium` nothing starts it again.

What Atrium does then is this task's decision: log it and go on serving, or stop every
chamber in order and exit so that whatever runs Atrium starts it again. Node cannot say
which chamber's code threw, so naming the chamber may not be possible; the record says
what was tried.

**Promise** — A bug in one of my apps does not silently take the others down with it.

**Acceptance**

- [x] Claude: a test runs the command with two fixture chambers, one of which throws in a timer, and shows what the decision says: either both still answering, or each chamber's `stop` run and a line saying why Atrium ended
- [x] Claude: the same for a promise rejected with nothing handling it
- [x] Claude: a test shows the error itself printed, with its stack
- [x] Claude: `docs/SPEC.md` says what a throw outside `fetch` does; the choice is a decision in this file

## Decisions

### 2026-12-19 · The plan itself says the review's tasks come before the login

**Decision** — The order D48 set is also a milestone, so that `docs/PLAN.md` shows it:
task 07 is not started until tasks 12 to 17 are done. D48 stands as written.
**Rejected** — Leaving the order in D48 alone. Renaming the task files so that file-name
order gives it.
**Why** — The maintainer asked on 2026-12-19, when pausing after task 13, whether a
later session would know not to take up task 07 first. The plan lists its steps by file
name, so task 07 is the first open step a reader meets, and D48 is one entry among fifty
in another file. A milestone is the one way a line reaches the plan. Renaming would
break every reference to tasks 07 to 10 in the records. This entry is in task 14 because
that is the next task to be worked; it changes nothing in what task 14 builds.
Milestone: Before 07: tasks 12 to 17 are done, by D48; the next open one of them is the next step.

### 2026-12-20 · A chamber's error outside `fetch` is logged and Atrium goes on; Atrium's own stops it

**Decision** — An uncaught exception, or a promise rejected with nothing handling it,
that a chamber's code set going is printed with its stack under the chamber's name
(`chamber <name> failed outside fetch: an uncaught exception`, or `… a rejected promise
that nothing handles`), and Atrium goes on serving every chamber; the chamber is neither
stopped nor started again. One that no chamber's code set going is Atrium's own: it is
printed with its stack (`atrium: <the same words> outside any chamber; stopping every
chamber and ending`), every chamber's `stop` runs as on a signal, and the command exits
1. One of these while a stop is already under way is printed and the stop goes on, to
exit 1; one while the chambers are still starting is kept, as a signal is, until they
have started. A signal still ends a stop that hangs: the second, where a signal
started the stop; the first, where an error of Atrium's own did, since that stop is
already under way.
**Rejected** — Stopping every chamber in order and exiting 1 on any such error, a
chamber's included. Logging and going on for every such error, Atrium's own included.
**Why** — The maintainer chose it on 2026-12-20, from the three Claude offered. It is
what D28 (task 03, "A failing chamber gets a 500, not a crash") already does for a throw
inside `fetch`, for the same reason: the chambers share one process, and under plain
`atrium` nothing starts it again, so one chamber's failing timer would otherwise leave
every chamber down until someone noticed. What a chamber's own state is after its error
is that chamber's to deal with, as it is after a 500. An error of Atrium's own is
different: Node's documentation says a process is not safe to carry on after an uncaught
exception, and for Atrium's own code nobody can say what was left half-done, so it ends,
in order and saying why.

### 2026-12-20 · Atrium knows whose error it is by running each chamber's code under its name

**Decision** — A new unit, `src/faults.ts`, holds one `AsyncLocalStorage` from
`node:async_hooks`. The loading of a chamber's module, its `start`, its `stop` and each
call of its `fetch` run inside it under the chamber's name (`asChamber`); the two
handlers in `bin/atrium.ts` ask it whose code set the failing work going
(`chamberRunning`). The context was Claude's finding; the task's context doubted that a
chamber could be named at all.
**Rejected** — Naming the chamber from the paths in the error's stack. Printing the error
with no chamber's name.
**Why** — Claude's. Tried on Node 26.15.0 on 2026-12-20, with a chamber failing in a
timer and in an unhandled rejection set going while its module loaded, in `start` and in
`fetch`, and in an `error` event with no listener: in all eight runs the handler read
the chamber's name from the context. The stack named the chamber's folder in seven; it
cannot where what is thrown or rejected is not an `Error`, or where the frames are all
in a dependency, and without a name the first decision has nothing to tell a chamber's
error from Atrium's by. Where the context is wrong, as far as was found: a listener keeps
the context of the code that registered it (a signal handler registered by a chamber
carried its name), so work is put to the chamber that set it going, not to the one whose
function happens to be called; and code of Atrium's that runs while a chamber's context
is current, such as the request body's stream as the chamber reads it, would be put to
that chamber. The second means a fault of Atrium's own there is logged and survived
instead of ending Atrium; it is taken as the cost of the first decision.

## What was done

2026-12-20. A chamber that throws outside `fetch` no longer ends Atrium.

- `src/faults.ts` (new): `asChamber(name, work)` runs a chamber's code under its name,
  and `chamberRunning()` says whose code set the current work going, or `undefined` for
  Atrium's own.
- `src/chambers.ts`, `src/runtime.ts`, `src/serve.ts`: the import of a chamber's module,
  its `start`, its `stop` and each `fetch` are called through `asChamber`. Nothing else
  in them changed.
- `bin/atrium.ts`: handlers for `uncaughtException` and `unhandledRejection`, installed
  before the chambers are mounted. With a chamber's name the error is printed under it
  and nothing else happens. With none it is printed as Atrium's own, the exit code
  becomes 1, and the stop a signal starts is started, unless one is under way. `atrium
  dev`'s own process, which runs no chamber, has no such handlers.
- `docs/SPEC.md`: a paragraph under *Listening*, *A failure outside `fetch`*, and the
  file table's rows for `bin/atrium.ts` and `src/faults.ts`.

Checked by tests. `src/faults.test.ts` (new, five tests): the name is carried into a
timer and a promise, two chambers at once keep their own, the caller is Atrium again
after an `await`, and a return value or a throw passes through. `bin/atrium.test.ts`
(six new tests) runs the installed command with two fixture chambers. Four of them make
chamber-a fail, by a throw in a timer set while its module loaded, in `start` and in
`fetch`, and by a rejected promise nothing handles: each shows the line with the
chamber's name, the error and a stack leading into the chamber's file on stderr, both
chambers answering afterwards, and a `SIGTERM` then stopping both with exit 0. Two make
the failure outside any chamber, a throw and a rejection, from a module loaded into the
command's process before the command (`node --import`, through `NODE_OPTIONS`), since
code of a chamber's always carries its name: each shows the `atrium:` line with the
error and its stack, both chambers' `stop` run, and exit 1.

Not tested: an error of Atrium's own while the chambers are starting or while a stop is
under way; those paths were read, not run. Under `atrium dev` an Atrium that ends this
way is reported by the line `atrium dev: stopped; waiting for a change`, which is
`src/dev.ts` as it was; no test here runs that.

`pnpm run typecheck` printed no errors. `pnpm test` printed 92 tests, 92 pass, 0 fail.

Reviewed by: a `unities:validator` subagent that had not seen the work, 2026-12-20: all five questions hold, boxes 1 to 4 hold, recommendation merge; it ran `node --test bin/atrium.test.ts src/faults.test.ts` (21 pass, 0 fail) and the type check, not the full `pnpm test`. It noted, as no finding, that after a stop started by an error of Atrium's own the first signal ends a stop that hangs; the first decision's last sentence was corrected to say so, and a second `unities:validator` subagent that had not seen the work read the scene with that correction, 2026-12-20: no findings, the sentence true of `bin/atrium.ts` in both cases by reading (no test runs the second), boxes 1 to 4 hold, recommendation merge; it ran `pnpm test` (92 tests, 92 pass, 0 fail) and the type check (no errors). It noted that `docs/SPEC.md` nowhere states the second case; the maintainer asked for the clause on 2026-12-20, it was added to the paragraph *A failure outside `fetch`*, and a third `unities:validator` subagent that had not seen the work read the scene with it, 2026-12-20: the clause true of `bin/atrium.ts` in both halves by reading, boxes 1 to 4 hold, `pnpm test` 92 pass and 0 fail, the type check without errors, and one finding of wording in the clause, which is the review below

## Review · 2026-12-20

By the third reader, on the scene with the clause added to `docs/SPEC.md`.

### "takes a second" can be read as one second of time

**Found** — `docs/SPEC.md`, the paragraph *A failure outside `fetch`*: "so if it hangs
the first signal ends Atrium at once, where a stop that a signal started takes a
second." Read as "takes a second signal", it is true of `bin/atrium.ts`. Read as "takes
one second", it is false: a hung stop that a signal started lasts until a second signal,
with no limit of time. The same document speaks of a stop that waits one second
(`ATRIUM_STOP_WAIT` is `1` under `atrium dev`), so the reading by time is near to hand.
The decision's wording does not have this ambiguity. Wording only; the program is right.

**Done when**

- [x] A reader of the paragraph *A failure outside `fetch`* who knows only `docs/SPEC.md` → can take the clause only as: a hung stop that a signal started is ended by a second signal
- [x] A hung stop started by an error of Atrium's own, then one signal → Atrium ends at once, exit 1, as now (unchanged)
- [x] A hung stop started by a signal, then a second signal → Atrium ends at once, exit 1, as now (unchanged)
- [x] The first 2026-12-20 decision and D54 in `docs/DECISIONS.md` → say what they say now (unchanged)

**Not asked** — Any change to `bin/atrium.ts` or the tests, a test for the first-signal
case, or new statements in the spec about the starting window or `atrium dev`.

## What was done

2026-12-20. The answer to the review above: the clause in `docs/SPEC.md` now reads "That
stop is already under way, so if it hangs the first signal ends Atrium at once; a stop
that a signal started is ended by a second signal." Nothing else changed: no source, no
test, no decision. The tests were not run again, since no file they read changed.

Reviewed by: a fourth `unities:validator` subagent that had not seen the work, 2026-12-20, reading the staged scene with the reworded clause: no findings, all four lines of the review hold (the second by reading `bin/atrium.ts`, no test runs it; the fourth by the decision and D54 being word for word the same), boxes 1 to 4 hold, recommendation merge; it ran `pnpm test` (92 tests, 92 pass, 0 fail) and `pnpm run typecheck` (no errors)
