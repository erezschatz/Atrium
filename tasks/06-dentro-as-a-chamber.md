# Dentro as a chamber

## Context

From the kickoff of 2026-12-09 (the decision "Dentro is the first real chamber" in task
00, and its milestone). Dentro is the maintainer's outliner; its repository is `~/dev/Dentro`, on
Deno today. Turning Dentro into a chamber is work in Dentro's repository. What this task
owes is Atrium's side: whatever Dentro shows to be missing or wrong in the runtime, and a
written account of what a chamber's repository has to do.

**Promise** — Dentro, a real app of mine, runs under Atrium on my Mac with its own
dependencies declared in its own package, and I can see from one page what it took.

**Acceptance**

- [x] Claude: `docs/` has a page that says what a Deno app's repository changes to become a chamber, written from what Dentro needed
- [x] Claude: every gap Dentro showed in the runtime is either closed in this task, with a test, or is a new task file named in this file's record
- [ ] Maintainer: on the Mac, `atrium dev` in a Dentro checkout that follows that page serves Dentro; an outline is created, edited, saved and still there after a restart

## Decisions

### 2026-12-15 · The spec's chamber example keeps `satisfies`; the guide shows how to test one

**Decision** — `docs/SPEC.md` goes on writing a chamber as `export default { … }
satisfies Chamber`. A chamber's test that calls it as Atrium does assigns the import to
a variable typed `Chamber` first; `docs/deno-app-to-chamber.md` shows that pattern.
**Rejected** — changing the spec's example to an annotated `const chamber: Chamber = { … }`
exported by name; a helper in Atrium (`defineChamber`) that widens the type.
**Why** — `satisfies` gives the chamber's own code the narrow types it wrote (a
one-argument `fetch` stays one-argument, `start` is known to exist), which is what the
chamber wants; only a test that stands in for Atrium needs the contract's wider type,
and one typed line gives it. A helper would be the first thing a chamber imports from
Atrium at run time, where the spec has it import types only.

## What was done

- Dentro was turned into a chamber in its own repository, by a Claude session there
  working from a brief written in this session: Dentro's commits `b722bae` (the
  conversion), `c1114fb` (a blank first visit the new origin exposed), `935ee5e`
  (dependency majors) and `ead68d0` (a timer that held a test file open). Nothing in
  `~/dev/Dentro` was changed from here.
- `docs/deno-app-to-chamber.md` (new): what a Deno app's repository changes to become
  a chamber, written from those commits and from the notes that session left for this
  page: Dentro before, the eight changes, what was not obvious (testing a chamber
  against the contract, pending timers under `node --test`, Node's own
  `localStorage`, a new origin starting empty, writes into the checkout), and how a
  chamber's repository reports a gap to Atrium.
- `docs/SPEC.md`, *Developing a chamber*, and `README.md`, *Running chambers*: a line
  pointing at the page.
- Gaps in the runtime: none. The Dentro session was told to stop and report anything
  Atrium did not do or did differently from the spec, and reported nothing. Read here
  against its diff: `mod.ts` default-exports `{ start, fetch } satisfies Chamber`,
  keeps its recents in `atrium.dataDir`, reads no environment, and imports only types
  from `atrium`; nothing in the diff works around the runtime. No source in `src/` or
  `bin/` changed, so there is no new test.
- Not settled, and named in the page rather than decided: where a chamber's CI runs,
  since a chamber installs only in a host that also holds Atrium. Dentro's workflow
  never ran and was removed; it is a phase 2 question, with the server's host.
- The `## Context` still says "`atrium dev` in a Dentro checkout"; since task 05,
  `atrium dev` runs in the host, whose `pnpm-workspace.yaml` names the Dentro
  checkout. The maintainer's box is read that way.

**For the maintainer's box.** In `~/atrium-host` (its `pnpm-workspace.yaml` names
`../dev/Atrium` and `../dev/Dentro`): `pnpm install`, then
`ATRIUM_PORT=9128 pnpm exec atrium dev`. It prints `mounted dentro … at
http://dentro.localhost:9128/`. Open that address: the outliner shows a starter tab.
Type a few nodes, indent one, and save as an `.opml` file under your home folder; it
appears in the recent files. Edit it and save again. Ctrl-C, start the same command
again, reload: the file is in the recent files and opens with the edits. Afterwards,
`pnpm install --force` in `~/dev/Atrium` gives that checkout its own install back.

Reviewed by: a `unities:validator` subagent, 2026-12-15, which had not seen the work (one finding, see the review below)

## Review · 2026-12-15

By the `unities:validator` subagent, reading the staged diff cold under
`docs/reviewer.md`, with Dentro's commits and its notes file to check the page against.
It ran `pnpm run typecheck` (no errors) and `pnpm test` (71 tests, 71 pass, 0 fail; a
first run without pnpm on `PATH` failed every test that makes a host, and was run again).
It found the two ticked boxes to hold, the record to describe the diff, the one choice
recorded as a decision, and nothing unasked. One finding:

### The page drops the condition under which Deno ignored pending timers

**Found** — `docs/deno-app-to-chamber.md`, *What was not obvious*: "Deno's runner ends a
file when its last test finishes, even with timers pending" held for Dentro only because
its tests turned the sanitizers off (`sanitizeOps: false, sanitizeResources: false`,
removed in Dentro's `b722bae`). With Deno's default sanitizers a pending timer fails the
test, so a reader whose tests kept them would look for timers they cannot have.

**Done when**

- [x] The page's sentence on Deno's runner → it says this is with the op and resource sanitizers off, as Dentro's tests had them.
- [x] The rest of that paragraph (timing each file, removing the timer or using `mock.timers`, 60 s to 0.4 s) → unchanged.

**Not asked** — any other rewording of the page; any change to SPEC.md or to the decision.

## What was done

In answer to the review above, before the first commit of this task.

- `docs/deno-app-to-chamber.md`: the sentence on Deno's runner names the sanitizers
  being off, and what happens with them on; the paragraph is re-wrapped to the page's
  width, its words otherwise as before.
- Checked: `pnpm run typecheck` and `pnpm test`, run by the reader named below.

Reviewed by: the same `unities:validator` subagent, 2026-12-15, which read the re-staged diff and found both lines of the item to hold and nothing else changed
