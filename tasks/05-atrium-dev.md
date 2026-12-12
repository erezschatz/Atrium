# `atrium dev`

## Context

From the kickoff of 2026-12-09 (the decision "Atrium is a runtime: chambers call it, and
run under it everywhere" in task 00). In Deno Atrium a chamber was run alone while it was
written and first met Atrium at deployment. Here a chamber is run under Atrium on the
machine it is written on.

**Promise** — In an app's own folder I type one command and the app runs under Atrium on
my machine, with no login in the way, and restarts when I change a file.

**Acceptance**

- [ ] Claude: a test runs the command in a fixture chamber's directory and shows that chamber answering on a local address, with the identity service returning a stand-in
- [ ] Claude: a test shows the chamber's own declared dependencies resolved without anything added to Atrium
- [ ] Claude: a test shows a change to a chamber file picked up without restarting by hand
- [ ] Claude: `README.md` and `docs/SPEC.md` say how a chamber's repository gets the command
- [ ] Maintainer: on the Mac, in a fixture chamber's directory, the command starts it; a browser shows it; an edit to its page shows after a reload
