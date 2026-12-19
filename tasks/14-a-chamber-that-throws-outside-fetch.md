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

- [ ] Claude: a test runs the command with two fixture chambers, one of which throws in a timer, and shows what the decision says: either both still answering, or each chamber's `stop` run and a line saying why Atrium ended
- [ ] Claude: the same for a promise rejected with nothing handling it
- [ ] Claude: a test shows the error itself printed, with its stack
- [ ] Claude: `docs/SPEC.md` says what a throw outside `fetch` does; the choice is a decision in this file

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
