# Atrium

A runtime that imports applications the way a program imports libraries: one process,
one dependency tree, one login. Each application (a *chamber*) is a package that declares
its own dependencies and answers on its own hostname.

**Status: nothing runs yet.** This repository was started on 2026-12-09 as a rewrite, on
Node, of an earlier Atrium that ran on Deno. What exists is the specification, the
decisions taken at the start and the plan.

- What it is and what is still open: [docs/SPEC.md](docs/SPEC.md)
- What was decided: [docs/DECISIONS.md](docs/DECISIONS.md)
- What comes next: [docs/PLAN.md](docs/PLAN.md)
- The predecessor: [docs/DENO-ATRIUM.md](docs/DENO-ATRIUM.md)

## Setup

    pnpm install          # Node 26 or newer; also runs `git config core.hooksPath .githooks`
    pnpm test             # the tests
    pnpm run typecheck    # the type check

Without pnpm, turn the commit hook on by hand: `git config core.hooksPath .githooks`.
Machines and versions: [docs/SETUP.md](docs/SETUP.md).

## Running chambers

Atrium is started from a *host*: a folder whose `package.json` lists `atrium` and the
chambers as workspace dependencies, and whose `pnpm-workspace.yaml` points at their
folders. In it, `pnpm install` and then `pnpm exec atrium`, which serves each chamber on
`<name>.<ATRIUM_DOMAIN>`. The layout: [docs/SPEC.md](docs/SPEC.md), *What a chamber is*;
the settings (`ATRIUM_DOMAIN`, `ATRIUM_PORT`, `ATRIUM_ADDRESS`, `CERT_PATH`, `KEY_PATH`, `ATRIUM_DATA`, `ATRIUM_STOP_WAIT`)
and the API a chamber is written against (`import type { Chamber } from 'atrium'`):
*What Atrium gives a chamber*. Atrium answers this machine only unless `ATRIUM_ADDRESS`
names another of its addresses. Ctrl-C stops every chamber and then Atrium.

While a chamber is written, the same host runs it: `pnpm exec atrium dev` in the host's
folder serves the chambers on a free port, printed at the start
(`http://<name>.localhost:<port>/`), and starts Atrium again on the same port whenever
a file of a chamber changes. `ATRIUM_PORT` fixes the port. A chamber has no install of its own;
the host's `pnpm-workspace.yaml` points at the folder it is written in, and its tests
and type check run on the host's install.
Turning a Deno app into a chamber: [docs/deno-app-to-chamber.md](docs/deno-app-to-chamber.md).

## Working here

This repository is worked under the Unities: the code, its test, its doc line and its
record are one commit. How to take a task from start to commit:
[docs/working-on-a-task.md](docs/working-on-a-task.md).
