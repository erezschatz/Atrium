# Bundling fronts

## Context

From the kickoff of 2026-12-09. A chamber's front end written in TypeScript has to be
bundled for the browser. Under Deno, Boxing-Clever did this itself with `Deno.bundle`,
which Node has no equivalent of. The maintainer kept runtime-owned bundling in phase 1 when offered
the choice to cut it: Atrium bundles, and chambers ship source. Serving a chamber's
static files (Deno Atrium's `core/static.ts`) belongs here too.

A bundler is a new dependency, so it gets a row in the spec's stack table and a decision
naming what was rejected.

**Promise** — My app's front end is TypeScript files in its folder. I do not set up a
build; Atrium serves it to the browser.

**Acceptance**

- [ ] Claude: a test shows a fixture chamber's TypeScript front, with an import of a package the chamber declares, served to a browser-style request as JavaScript that runs
- [ ] Claude: a test shows a chamber's static files served, with a fallback to its index page for a front-only chamber
- [ ] Claude: a test shows a front changed on disk served fresh under `atrium dev`
- [ ] Claude: the bundler is a row in the stack table of `docs/SPEC.md` and a decision in this file
- [ ] Maintainer: on the Mac, a fixture chamber with a TypeScript front opens in a browser with no build command run by hand
