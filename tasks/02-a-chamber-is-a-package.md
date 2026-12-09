# A chamber is a package

## Context

From the kickoff of 2026-12-09. This is the step the project stands on (the decision "A
chamber is a package that declares its own dependencies" in task 00, and its milestone).
The idea is that Atrium and its chambers are installed once, into one tree, and run in
one process, with each chamber declaring what it needs. The proposed mechanism is one
pnpm workspace. At kickoff nobody had checked that Node runs a TypeScript chamber linked
that way, or decided where chambers sit on disk and how Atrium finds them.

If the workspace does not hold, this task says so and stops, and the decision is reopened
before anything else is built.

**Promise** — I add an app to Atrium the way I add a library to a program: the app says
what it needs, I install once, and it runs inside Atrium. I never write an app's
dependencies into Atrium.

**Acceptance**

- [ ] Claude: a test mounts a fixture chamber written in TypeScript, which imports a third-party package that only the chamber declares, and calls it inside Atrium's process
- [ ] Claude: the same test shows one lockfile for Atrium and the fixture, and that Atrium's own `package.json` names none of the fixture's dependencies
- [ ] Claude: a test with two fixture chambers that declare the same package shows how many copies are loaded, and the result is written in `docs/SPEC.md`
- [ ] Claude: `docs/SPEC.md` says where chambers sit on disk, how Atrium finds them and what a chamber's package exports; each of those choices is a decision in this file
- [ ] Erez: on the Mac, with a second chamber directory added by hand as the spec describes, one install and one start show both chambers answering
