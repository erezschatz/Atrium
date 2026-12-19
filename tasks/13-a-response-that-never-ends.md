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

- [ ] Claude: a test runs `atrium dev` with a fixture chamber whose response never ends and a client reading it, changes a file, and shows the chamber answering again from the new process
- [ ] Claude: the same test shows the replaced chamber's `stop` ran before the new start
- [ ] Claude: a test shows a restart with no request in flight behaving as it does now
- [ ] Claude: `docs/SPEC.md` says what happens to a response still open when a change starts Atrium again; the choice is a decision in this file
- [ ] Maintainer: on the Mac, in a terminal, one Ctrl-C under `atrium dev` with Dentro mounted returns the prompt, and the terminal shows no `stopped before every chamber had stopped` line
