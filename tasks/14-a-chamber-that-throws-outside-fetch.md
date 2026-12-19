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
