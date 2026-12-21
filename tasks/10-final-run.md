# Final run

## Context

From the kickoff of 2026-12-09 (the decision "Phase 1 ends on the Mac" in task 00). This
is the last task of phase 1 and it closes the phase. The maintainer chose a local final run:
`atrium dev`, the test suite, and Atrium on the Mac.

The run, as fixed at kickoff:

- **Who** — The maintainer, on the Mac.
- **What** — every row marked *ported* in `docs/DENO-ATRIUM.md` on the day of the run,
  exercised once: Atrium started with Dentro and Domo mounted; login; each chamber opened
  on its hostname; Dentro's and Domo's own workflows as in tasks 06 and 08; `atrium dev`
  in the host's folder, with Dentro's checkout among its members (task 05, "A chamber
  is developed in a host; `atrium dev` is typed there"); the test suite.
- **How long** — one sitting. The maintainer was not asked for a period beyond "local only".
- **What it produces** — one session report in this file: what was run, what was seen,
  and the terminal log of the session.

Then one tally: every item from the report is listed once and sorted once. A defect is
fixed in this phase and checked by running that part of the session again. A request
goes to phase 2 by a decision. Anything that turns up after the tally is phase 2's.

**Promise** — Atrium on Node does on my Mac what Deno Atrium did, the way I meant it to,
and phase 1 is closed. What is left is putting it on the server.

**Acceptance**

- [ ] Maintainer: the run above is carried out in one sitting and its session report, with the terminal log, is in this file
- [ ] Claude: the tally lists every item from the report once, each marked defect or request
- [ ] Claude: every defect has a fix with a test, and every request has a decision that moves it to phase 2
- [ ] Maintainer: for each defect, the part of the session that showed it is run again and the result is written in this file
