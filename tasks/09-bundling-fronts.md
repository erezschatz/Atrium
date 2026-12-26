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

- [x] Claude: a test shows a fixture chamber's TypeScript front, with an import of a package the chamber declares, served to a browser-style request as JavaScript that runs
- [x] Claude: a test shows a chamber's static files served, with a fallback to its index page for a front-only chamber
- [x] Claude: a test shows a front changed on disk served fresh under `atrium dev`
- [x] Claude: the bundler is a row in the stack table of `docs/SPEC.md` and a decision in this file
- [x] Maintainer: on the Mac, a fixture chamber with a TypeScript front opens in a browser with no build command run by hand

## Decisions

### 2026-12-26 · Rolldown bundles the fronts

**Decision** — `rolldown` is a dependency of Atrium, its first at run time, and bundles
inside Atrium's process.
**Rejected** — esbuild: it has an install script, and pnpm 12 ends `pnpm install` with an
error in every host until someone approves it. Vite: a server and a build of its own around
a bundler. Node's own type stripping: it bundles nothing, so a package's name would reach
the browser.
**Why** — Claude's. Tried on 2026-12-26 with pnpm 12.28.0: a folder with esbuild 0.28.2
failed its install, one with rolldown 1.6.0 did not.

### 2026-12-26 · A chamber names its front in package.json, and a page asks for the `.ts` file itself

**Decision** — `atrium.front` names a folder inside the package. Atrium answers a request
for a `.ts` file in it with that file bundled as JavaScript. A package with a front and no
`exports` is a front-only chamber.
**Rejected** — A folder found by its name, which would make a front of one nobody meant.
`/app.js` answered from `app.ts`: two names for one file, and a rule for when both exist.
Rewriting the page's HTML. The whole package as the front, which would serve its server code.
**Why** — Claude's. What the page says is the file that is there.

### 2026-12-26 · A chamber with handlers calls its front; Atrium does not go first

**Decision** — `start` is given `front(request)`, there only when `package.json` names a
front. The chamber's `fetch` sees every request and hands on what it likes.
**Rejected** — Atrium trying the front before `fetch`, or after a 404 of it: a file could
hide a handler, and the chamber could not tell. A `front` that is always there and throws.
**Why** — Claude's. The chamber calls the runtime, and the order is in its own code.

### 2026-12-26 · The index page answers only a request for a page

**Decision** — What is not in the front is answered with its `index.html` if `Accept` names
`text/html`, the login's own test for a page, and with 404 if not. Names that begin with a
dot are never served.
**Rejected** — Deno Atrium's `makeSpaHandler`, which answered everything missing with the
index page.
**Why** — Claude's. A missing script answered with HTML fails in the browser as a syntax
error, far from its cause.

### 2026-12-26 · A bundle is made once per process, and the same way under `atrium` and `atrium dev`

**Decision** — A bundle is made when first asked for and kept until Atrium stops; one that
failed is not kept. It is not minified and has no source map. A package that is not found
is an error.
**Rejected** — Bundling at every request, which on a public chamber lets anyone set the
work going. Bundling at the start, which would need a list of the entries. A second
way of bundling for `atrium dev`, which starts a new process at each change anyway.
**Why** — Claude's. What is seen while writing is what is served later.

## What was done

2026-12-26. Atrium serves a chamber's front from its TypeScript, with no build to run.

- `src/front.ts`, new: `frontOf` checks `atrium.front` and gives the function that serves
  the folder: files, `.ts` bundled, the index page for other pages, 404 and 405.
- `src/chambers.ts` mounts a chamber with a front and no `exports`; `src/runtime.ts` and
  `src/api.ts` give a chamber `front` in its `start`.
- `src/front.test.ts`, new: a front-only chamber and one with handlers, with a package the
  chamber declares, a file outside the front, an enum and an import on demand; the bundle
  is run. Static files, the index page, what is refused, and fronts that do not bundle.
  `src/dev.test.ts`: a changed `.ts` file and a changed page, fresh under `atrium dev`.
  `src/test-host.ts` writes a fixture's other files, and one with no module.
- `package.json` and the lockfile: `rolldown`. A host needs `pnpm install` before its next
  start.
- `docs/SPEC.md`: *The front*, new, the API's table, the files and the stack.
  `docs/DENO-ATRIUM.md`, `docs/deno-app-to-chamber.md` and `README.md` say so too.

Checked by Claude: `pnpm run typecheck` printed no errors; 176 tests, 176 pass, 0 fail. The
bundle was run in Node, not in a browser. No existing chamber was changed: Domo and Dentro
serve their own files as before.

Reviewed by: a `unities:validator` subagent that had not seen the work, 2026-12-26: three findings, the review below; the four boxes of Claude's hold, by its own runs

## Review · 2026-12-26

### On the Mac, one `.ts` file is bundled and kept again for every spelling of its name

**Found** — `src/front.ts`, `bundled` in `frontOf`: bundles are kept under the path as the
request spelled it, and the Mac's usual file system ignores case. One `react-dom` front
asked for under 256 spellings was bundled 256 times, in 6.2 s, and the process grew by about
683 MB. On a public chamber anyone can do that.

**Done when**

- [x] a `.ts` file asked for under many spellings of its name, on a file system that ignores case → at most one bundle of that file is made and kept
- [x] a spelling that differs in a folder's name, `/Lib/a.ts` for `lib/a.ts` → the same: no second bundle
- [x] the file asked for by its own name, twice or many times at once → 200, one bundle made
- [x] two different `.ts` files → each its own bundle
- [x] a bundle that failed → still not kept, and made again at the next request

**Not asked** — A size limit or eviction for the bundles, a rate limit, a list of entries,
or a change to when bundles are made.

### A decorator in a front reaches the browser as it is, with a 200

**Found** — `src/front.ts`, `bundle`: a decorator is compiled only if the chamber's
`tsconfig.json` sets `experimentalDecorators`; without it the JavaScript still has it, and
nothing is logged. `docs/deno-app-to-chamber.md`, point 4, reads as if decorators work in a
front as enums do.

**Done when**

- [x] a front with a decorator and no `experimentalDecorators` → either JavaScript a browser runs, or a 500 logged with the file, or the documents say that a front's decorators need that setting
- [x] a front with a decorator and `experimentalDecorators` in the chamber's `tsconfig.json` → compiled, as now
- [x] a front with an enum, a namespace or a parameter property → compiled, as now

**Not asked** — Another compiler, a new dependency, or a setting in the `atrium` field.

### A symbolic link takes the front outside its folder, which the spec says cannot happen

**Found** — `src/front.ts`: the check that the front is inside the package compares the text
of paths, and `stat` follows links. A link in the front to the chamber's `package.json` was
served, and a front that was a link to the host's folder served the host's files. A request
cannot make such a link.

**Done when**

- [x] a front that is a link to a folder outside the package → the start stops with the line naming it, or the spec says links are followed
- [x] a file in the front that is a link to one outside it → 404, or the spec says links are followed
- [x] an ordinary front, and a chamber that is itself linked into the host by pnpm → served as now
- [x] `..`, `%2e%2e`, `%2f` and `%5c` in a request's path → 404, as now

**Not asked** — A setting to allow or forbid links.

## What was done

2026-12-26. The answer to the review.

- `src/front.ts`: a file, and the front itself, is taken by its real path, links followed
  and names as the disk spells them. So a file has one bundle however it is asked for, and
  what leads out of the front, or a front that leads out of the package, is refused.
- `src/front.test.ts`: ten requests at once and other spellings of a file and its folder
  get the one bundle; a link inside the front is served and one out of it is not; a front
  that is a link out of the package stops the start.
- `docs/SPEC.md`, *The front*: links; what a decorator needs; and, from the reader's notes,
  that a `.tsx` file is bundled where it is imported and that `process.env.NODE_ENV` is
  `development` in a bundle. `docs/deno-app-to-chamber.md` points there for decorators.

Checked by Claude: `pnpm run typecheck` printed no errors; 178 tests, 178 pass, 0 fail.

Reviewed by: a second `unities:validator` subagent that had not seen the work, 2026-12-26: no findings; the twelve boxes above hold, by its own runs, and are ticked on its reading; the acceptance boxes of Claude's hold. It ran no browser, and no disk that tells upper and lower case apart

## What was done

The maintainer's check for the last box, on the Mac, reported in the chat on 2026-12-26;
the box ticked from it.

- The steps Claude gave: make `hello-front`, a front-only chamber whose `front/app.ts`
  imports `ms`, a package it alone declares; list it in `~/atrium-host`; `pnpm install`
  and `pnpm exec atrium dev` there; open its address, where "Two hours is 7200000 ms"
  should be seen. No step runs a build.
- What the maintainer reported: asked whether that line is what they saw on the page in
  the browser, "yes, that's what I saw in the browser". Which browser was not said, nor
  whether a changed text showed after a reload, the last of the steps; the box does not
  ask that, and a test in `src/dev.test.ts` shows it without a browser.

No code changed.

Reviewed by: a third `unities:validator` subagent that had not seen the work, 2026-12-26, reading this record against the maintainer's report as Claude quoted it: no findings; the last box holds on that report, and the record claims no more than was reported
