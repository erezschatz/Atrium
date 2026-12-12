# Decisions

Dated, append-only. A decision is reversed only by a new entry naming the one it supersedes.
Written in the task file of the work that made it (`## Decisions`); compiled here before each commit.

<!-- Compiled from tasks/ by scripts/compile-record.mjs. Do not edit below this line by hand. -->

## D1 · 2026-12-09 · Strict staging: the commit is the scene

**Decision** — Strict. Every commit that touches source carries its test, its doc line
and its task record; `git commit` refuses an incomplete scene.
**Rejected** — Adapted (the pull request is the scene).
**Why** — One developer, whose commits are statements. Carried from Deno Atrium D1
(Erez, 2026-11-14) and not asked again at this kickoff.

Source: [tasks/00-skeleton-and-documentation.md](../tasks/00-skeleton-and-documentation.md)

## D2 · 2026-12-09 · Claude Code is the only agent; no design reader at the commit

**Decision** — Only Claude Code works here, so the standing instructions are in
`CLAUDE.md` and no Codex binding is installed. No design reader reads commits:
`"designReader": false`.
**Rejected** — `AGENTS.md` with Codex bindings; a design reader beside the cold reader.
**Why** — Carried from Deno Atrium D21 and D22 (Erez, 2026-12-07) and not asked again at
this kickoff.

Source: [tasks/00-skeleton-and-documentation.md](../tasks/00-skeleton-and-documentation.md)

## D3 · 2026-12-09 · Claude runs the tests; Erez runs the program

**Decision** — Claude runs the tests and the type check and reports what they printed;
that run is the check. Erez runs Atrium and says whether a feature works.
**Rejected** — Erez repeating test runs; Claude claiming a feature works where it runs.
**Why** — Carried from Deno Atrium D23 (Erez, 2026-12-07) and not asked again at this
kickoff.

Source: [tasks/00-skeleton-and-documentation.md](../tasks/00-skeleton-and-documentation.md)

## D4 · 2026-12-09 · Node, not Deno or Bun

**Decision** — Atrium and everything of Erez's that ran on Deno moves to Node.
**Rejected** — Staying on Deno; waiting for a community fork of Deno; Bun.
**Why** — Erez, in the chat. The Deno company's team joined Cloudflare in October 2026
and Deno-led development ends about a year later. Bun is one company's runtime, the same
shape as what just ended: "I'm not doing bun, we'll do it node all the way, fool me once".

Source: [tasks/00-skeleton-and-documentation.md](../tasks/00-skeleton-and-documentation.md)

## D5 · 2026-12-09 · A rewrite to the idea, not a port of the code

**Decision** — Deno Atrium is set aside as reference (`docs/DENO-ATRIUM.md`). This
repository is written new, to the idea: "a runtime that imports applications like you
import libraries", one process and one dependency tree. Code size is not a criterion.
**Rejected** — Porting Deno Atrium's files with the fewest changes: its import map kept
alive by a module-resolution hook in `atrium.ts`, or by Node's `--preserve-symlinks`.
**Why** — Erez, in the chat: "I think you're looking at the existing code and saying 'how
do we keep this running with minimal changes' and I'm saying 'this is the vision, how do
we recreate it'." And of the old one: "it wasn't really a runtime as much as a
multi-tenant host."

Source: [tasks/00-skeleton-and-documentation.md](../tasks/00-skeleton-and-documentation.md)

## D6 · 2026-12-09 · A chamber is a package that declares its own dependencies

**Decision** — A chamber has its own `package.json` and declares what it needs. Atrium
and all chambers are installed by one install with one lockfile and run in one process.
Atrium keeps no list of its chambers' dependencies. The mechanism is one pnpm workspace
holding Atrium and the chambers, and task 02 proves it before anything is built on it.
**Rejected** — A hand-kept import map in Atrium (Deno Atrium D12). Chambers symlinked in
and registered by path (Deno Atrium D13, D14). An install per chamber: "an
over-engineered pm2 with nginx routing". Chambers installed into `node_modules` as git
dependencies, on the understanding, not checked at kickoff, that Node does not run
TypeScript from inside `node_modules`.
**Why** — Erez, in the chat: "The chamber should've declared its own dependencies", and
a single dependency tree is half of what he means by Atrium. The workspace was Claude's
proposal for getting both; Erez took it as the direction. That it works for TypeScript
chambers is not yet shown.
Milestone: After 02: a TypeScript chamber with a dependency of its own runs inside Atrium's process, from one install and one lockfile. Nothing later is worth building if this fails.

Source: [tasks/00-skeleton-and-documentation.md](../tasks/00-skeleton-and-documentation.md)

## D7 · 2026-12-09 · Atrium is a runtime: chambers call it, and run under it everywhere

**Decision** — A chamber calls Atrium as well as being called by it, and has no server
code of its own. It runs under Atrium on every machine: `atrium dev` in the chamber's
directory runs a one-chamber Atrium with a stand-in identity. There is no mode in which a
chamber runs without Atrium.
**Rejected** — Deno Atrium's contract, where a chamber was a `fetch` handler and a domain
and Atrium only called it (its D8, D10). A runtime API that stays optional so a chamber
can also run alone.
**Why** — Erez, in the chat: "Why not have atrium being like a real runtime?" The
chambers are his own apps, so nobody needs one to run without Atrium. Today a chamber is
checked alone and first meets Atrium at deployment; under `atrium dev` the machine it is
written on and the server run the same code path.

Source: [tasks/00-skeleton-and-documentation.md](../tasks/00-skeleton-and-documentation.md)

## D8 · 2026-12-09 · The runtime API starts from what chambers already do

**Decision** — The API begins with four services, each something every existing chamber
does for itself today: listening, config, lifecycle (`start` / `stop`), identity and
data. A fifth is added only when a second chamber needs it.
**Rejected** — Designing the API in full before any chamber uses it.
**Why** — Every chamber depends on this contract, so each addition is paid for in all of
them. This was Claude's advice in the chat. Erez did not rule on the four one by one; he
closed the discussion with "I think we covered all bases". Tasks 03 and 04 fix the names
and shapes, and may change this list by a decision.

Source: [tasks/00-skeleton-and-documentation.md](../tasks/00-skeleton-and-documentation.md)

## D9 · 2026-12-09 · Which apps are chambers

**Decision** — Boxing-Clever, Dentro, Yubin and Bract are chambers. Mandy is not. A
chamber may be front-only: a package of static files with no handlers.
**Rejected** — Treating every app that had a Deno backend as a chamber.
**Why** — Erez, in the chat: "Mandy was never an atrium project, deno was just my go to
backend solution. Boxing-clever yes, dentro, yubin, bract even, I specifically wanted my
own stuff to be ran that way." On front-only: there is one today and it will probably be
rewritten as a fuller app, so it gets no special design.

Source: [tasks/00-skeleton-and-documentation.md](../tasks/00-skeleton-and-documentation.md)

## D10 · 2026-12-09 · Dentro is the first real chamber

**Decision** — Dentro is the chamber that shows the design holds for a real app.
**Rejected** — Yubin (the heaviest dependency tree, no tests); Boxing-Clever (just
deployed, the largest); a toy chamber written for the purpose.
**Why** — Erez chose it from those four at the kickoff. It is small, has two dependencies
of its own and has tests. Turning Dentro into a chamber is therefore part of phase 1. It
is done in Dentro's repository and recorded there; task 06 here is Atrium's side of it
and the run that shows the two together.
Milestone: After 06: Dentro runs under `atrium dev` on the Mac, with its dependencies declared in its own package.

Source: [tasks/00-skeleton-and-documentation.md](../tasks/00-skeleton-and-documentation.md)

## D11 · 2026-12-09 · Phase 1 ends on the Mac

**Decision** — Phase 1 closes with a local final run: `atrium dev`, the test suite, and
Atrium on the Mac with Dentro and Domo mounted. Domo and runtime-owned bundling of fronts
are in phase 1.
**Rejected** — A week of use on the server, or a day on the server, as the final run.
Cutting Domo or bundling from phase 1.
**Why** — Erez chose "local only" for the final run, and chose two cuts out of four
offered: the browser-side API and mounting without a restart. He did not cut Domo or
bundling.
Not in scope: deploying to the server, and retiring Deno Atrium there (phase 2).
Not in scope: a browser-side runtime API (front code asking Atrium who the person is, or to store something).
Not in scope: mounting or updating a chamber while Atrium keeps running.
Not in scope: turning Yubin, Bract and Boxing-Clever into chambers (each in its own repository, after task 06).

Source: [tasks/00-skeleton-and-documentation.md](../tasks/00-skeleton-and-documentation.md)

## D12 · 2026-12-09 · Working defaults set with the skeleton

**Decision** — These hold until a task changes one by a decision of its own: TypeScript
as Node runs it, with no build step for the server; `node:` built-ins and no HTTP
framework in Atrium's core; one hostname per chamber; `src/` for the runtime and `bin/`
for its command, with tests beside the unit; a file is split at about 400 lines.
**Rejected** — A compile step for the server. An HTTP framework in the core. Chambers
under paths of one hostname. A separate test folder.
**Why** — None of these was put to Erez at the kickoff. The first three are how Deno
Atrium worked (no build step; its D9; a hostname per chamber) and the design discussed
in the chat assumed them. The folder and file-size rules are the defaults the Unities
skeleton asks `CLAUDE.md` to state. They are written down so that a session has
something to follow, and named here so that nobody takes them for rulings.

Source: [tasks/00-skeleton-and-documentation.md](../tasks/00-skeleton-and-documentation.md)

## D13 · 2026-12-12 · Node 26 is the floor

**Decision** — `engines.node` is `>=26`, written in `package.json` and `docs/SETUP.md`.
**Rejected** — 24 (maintenance LTS until April 2028); 22 (the version the skeleton's
checks happened to run on, in Linux).
**Why** — 26 has been the active LTS line since October 2026, it is what the Mac runs
(26.14.0), and it is the only version the tests and the type check have run on. A floor
lower than anything tested would be a claim nobody checked. Lowering it later is cheap:
a run of the tests on the older line and a new decision. The server will need 26 in
phase 2.

Source: [tasks/01-toolchain-green.md](../tasks/01-toolchain-green.md)

## D14 · 2026-12-12 · Tests on `node:test`, types checked by TypeScript 7

**Decision** — `pnpm test` is `node --test "{src,bin}/**/*.test.ts"`. `pnpm run
typecheck` is `tsc -p tsconfig.json` from `typescript` 7 as a dev dependency, with
`noEmit`, `strict` and `erasableSyntaxOnly`, so the type check also refuses the syntax
Node cannot strip (enums, namespaces, parameter properties). `@types/node` 26 is the
second dev dependency. Both have a row in the stack table of `docs/SPEC.md`.
**Rejected** — A test framework (Vitest, Jest). No type check at all, since Node only
strips types. TypeScript 6 or 5.x, the JavaScript compiler.
**Why** — `node:` built-ins first: the runner Node ships needs no dependency. The type
check is the only thing that reads the types, and `erasableSyntaxOnly` turns the code
rule in `CLAUDE.md` into a check. 7 is TypeScript's current release. The test glob is
explicit so that `pnpm test` does not also run the gate's own tests, which take about
two minutes.

Source: [tasks/01-toolchain-green.md](../tasks/01-toolchain-green.md)

## D15 · 2026-12-12 · `tsconfig.json` is a manifest to the gate; the lockfile is not

**Decision** — The `manifest` pattern in `.claude/hooks/unities.json` also matches
`tsconfig.json`, so a change to it needs a doc line and a task record. `pnpm-lock.yaml`
matches no role.
**Rejected** — Leaving `tsconfig.json` unclassified; classifying the lockfile.
**Why** — `tsconfig.json` decides what the type check accepts, which is a rule of the
code. The lockfile changes with `package.json`, which is already a manifest, or with an
update of versions within the same ranges, which is not worth a doc line.

Source: [tasks/01-toolchain-green.md](../tasks/01-toolchain-green.md)

## D16 · 2026-12-12 · The first unit is the Node floor check

**Decision** — The first file under `src/` is `node-version.ts`: the floor read from
`engines` in `package.json`, and a numeric comparison of a version against it, for the
command to call at start.
**Rejected** — A placeholder file that exists only to have a test.
**Why** — The acceptance needs a first TypeScript file with a test, and the promise is
"I know which Node it needs". This is the smallest real piece of the runtime that serves
it, and it exercises a JSON import and a `.ts` import under type stripping.

Source: [tasks/01-toolchain-green.md](../tasks/01-toolchain-green.md)
