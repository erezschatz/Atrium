# Atrium — specification

When this file and the code disagree, fix one of them in the same commit.

Written 2026-12-09 at kickoff (`tasks/00-skeleton-and-documentation.md`). Nothing runs
yet: this file states what is to be built and marks what is still open. Each open point
names the task that settles it.

## Why this project exists

Erez runs a number of small web apps of his own. Run separately, each owns a server, a
port, a login and its own copy of the same libraries. Atrium is the thing that runs them
together, and the idea behind it, in his words:

> a runtime that imports applications like you import libraries

Importing a chamber (an app) means **one process and one dependency tree**.

There was an Atrium before this one, on Deno (`docs/DENO-ATRIUM.md`). It is replaced for
two reasons.

1. **Deno is ending.** In October 2026 the Deno company's team joined Cloudflare. The
   runtime gets about a year of bug-fix and security releases, after which Deno-led
   development stops (announcement: deno.com/blog/cloudflare; The Register, 2026-10-16).
2. **It was a host, not a runtime.** By Erez's own assessment the Deno version "wasn't
   really a runtime as much as a multi-tenant host": chambers were symlinked in, their
   dependencies were added by hand "from inside" Atrium, and nothing in a chamber ever
   called Atrium.

So this is a rewrite to the idea, not a port of the code. Code size is not a criterion.

There is no urgency. The outer bound is the end of Deno's releases, about October 2027.

## Scope

**Phase 1** ends with Atrium running on the Mac: the runtime, its `dev` command, Dentro
as the first real chamber, login, Domo, and fronts bundled by the runtime. It closes with
a local final run (`tasks/10-final-run.md`).

Explicitly not phase 1 (each is a `Not in scope:` line in a decision, listed in
`docs/PLAN.md`):

- deploying to the server, and retiring Deno Atrium there (phase 2);
- a browser-side runtime API (front code asking Atrium who the person is, or to store
  something);
- mounting or updating a chamber while Atrium keeps running;
- turning Yubin, Bract and Boxing-Clever into chambers (each in its own repository,
  after task 06).

Which apps are chambers: Boxing-Clever, Dentro, Yubin, Bract. Mandy is not one and never
was. Turning an app into a chamber is work in that app's own repository. Dentro's is
part of phase 1, as the first real chamber; the others follow it.

## What a chamber is

A chamber is a **package**. It has a `package.json` with a name and its own declared
dependencies, and it exports what Atrium mounts. Atrium never keeps a list of what its
chambers need.

All chambers and Atrium are installed by **one install with one lockfile**, into one
process. The intended mechanism is a single pnpm workspace that holds Atrium and the
chambers. Whether that mechanism holds for TypeScript chambers is the first thing built
(`tasks/02-a-chamber-is-a-package.md`); nothing later is worth building if it does not.

A chamber may be front-only: a package with static files and no handlers.

Open, settled by task 02: where chambers sit on disk, how Atrium finds them, and what
exactly a chamber's package exports.

## What Atrium gives a chamber

Atrium is a runtime in both directions: it calls the chamber, and the chamber calls it.
A chamber has no server code of its own.

The API starts with what the existing chambers already do for themselves, and nothing
else is added until a second chamber needs it:

| Service | What the chamber stops doing |
| --- | --- |
| Listening | owning a server, a port, TLS |
| Config | reading the environment directly |
| Lifecycle | installing its own signal handlers (`start` / `stop` hooks instead) |
| Identity and data | wrapping its own auth; choosing its own data paths |

The names and shapes of these are settled by `tasks/03-serve-and-dispatch.md` and
`tasks/04-the-runtime-api.md`.

**`atrium dev`.** A chamber runs under Atrium everywhere, including on the machine it is
developed on: `atrium dev` in a chamber's directory runs a one-chamber Atrium with a
stand-in identity instead of a login (`tasks/05-atrium-dev.md`). There is no mode in
which a chamber runs without Atrium.

## Architecture (intended)

```
node:http / node:https → Request → login and session → dispatch by hostname → chamber handler → Response
```

Each chamber answers on its own hostname, as in Deno Atrium (a working default, not yet
ruled on; see the last decision of task 00). The browser isolates
storage, cookies and service workers per origin, so a hostname per chamber keeps
chambers out of each other's browser state.

`src/` holds the runtime and `bin/` its command, each test beside its unit as
`<name>.test.ts` (task 01 kept the layout of task 00's working defaults).

| File | What it is |
| --- | --- |
| `src/node-version.ts` | the Node floor, read from `engines` in `package.json`, and the check of a version against it; nothing calls it yet (the command will, at start) |
| `tsconfig.json` | settings of the type check only; Node never reads it |

## Stack

No dependency is added without a row here.

| Dependency | What it replaces | Why |
| --- | --- | --- |
| Node 26 or newer | Deno | Decided at kickoff: Node, not Deno or Bun. Runs TypeScript directly by stripping types. The floor is task 01's decision. |
| pnpm, one workspace | Deno's import map plus symlinked chambers | One install and one lockfile is the "single dependency tree"; pnpm links workspace packages from their own directories. To be proven by task 02. |
| TypeScript as Node runs it (erasable syntax only) | a build step | No enums, namespaces or constructor parameter properties, since Node strips types and does not transform. A working default (task 00, last decision). |
| `node:test` | a test framework | Task 01: the runner Node ships; no dependency. |
| `typescript` 7 (dev only) | — | Task 01: the type check, `tsc` with `noEmit` and `erasableSyntaxOnly`. Never runs in Atrium; Node only strips types and checks nothing. |
| `@types/node` 26 (dev only) | — | Task 01: the types of the `node:` built-ins, for the type check. |
| `node:` built-ins for the core | an HTTP framework in Atrium itself | Carried from Deno Atrium, whose core used only built-ins; a working default (task 00, last decision). A chamber may use any router it declares. |

The Unities tooling (`.claude/hooks/`, `scripts/`) uses only `node:` built-ins.

## Development and verification

Claude writes the code, the tests, the doc line and the record, runs the tests and
reports what they printed. Erez runs Atrium on the Mac and says whether it works. Detail
in `CLAUDE.md`, *Division of labour*.
