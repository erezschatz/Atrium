# Setup

Read this for toolchain problems. Day-to-day practice is `docs/working-on-a-task.md`.

## Machines

| Machine | Role | State on 2026-12-21 |
| --- | --- | --- |
| The maintainer's Mac | development, and where phase 1 is verified | this repository at `~/dev/Atrium`, with an install of its own; the host at `~/atrium-host`, a plain folder, listing Atrium and Dentro (Dentro's checkout at `~/dev/Dentro`), with Atrium to be a clone of its own there (task 17); the Deno predecessor at `~/dev/Atrium-deno` |
| The Atrium server | where Deno Atrium still runs | untouched by phase 1; deployment is phase 2 |

## Toolchain

| Tool | Version | Note |
| --- | --- | --- |
| Node | 26 or newer | `engines` in `package.json`. 26 is the active LTS line and the only one the tests have run on; why not lower is task 01's decision. |
| pnpm | not pinned | The design depends on pnpm workspaces (task 02). `pnpm install` brings the dev dependencies (`typescript`, `@types/node`); the Unities scripts run with plain `node`. Task 01 ran pnpm 12.28.0. |
| TypeScript | 7, from `devDependencies` | Only for `pnpm run typecheck`. Node runs `.ts` files by stripping types, and never uses it. |
| openssl | any with `-addext` (OpenSSL 1.1.1 or later) | Only for the tests: the HTTPS test makes a throwaway certificate with it. The Mac has OpenSSL 4.1.1 from Homebrew. |
| git | any | `core.hooksPath` must be `.githooks`; `pnpm install` sets it, or run `git config core.hooksPath .githooks`. |

The skeleton was written and its checks were run with Node 22.23.5 and git 2.43.0, in
the Linux environment Claude worked from, not on the Mac. Task 01 ran the toolchain on
the Mac, with Node 26.14.0 and pnpm 12.28.0, and the tests and the type check have run
there since (Node 26.15.0 and pnpm 12.28.0 on 2026-12-21).

## Remotes

The remote is `origin` (`github.com/erezschatz/Atrium`) and the branch `main`, which is
what `base` in `.claude/hooks/unities.json` expects (`origin/main`).

## pnpm and PATH

pnpm 12 installs its binary in `$PNPM_HOME/bin`, not in `$PNPM_HOME`. A shell that has
`~/Library/pnpm` on its `PATH` but not `~/Library/pnpm/bin` reports `pnpm: command not
found`; this happened to the Claude Code session that did task 01, whose `PATH` was older
than `~/.bashrc`. Restart the app, or call `~/Library/pnpm/bin/pnpm`.

## The Unities tooling

Planted from the `unities` plugin, version 0.8.4 (runbook dated 2026-12-19):
`docs/UNITIES.md`, `.claude/hooks/check-unit.mjs` and its tests,
`.claude/hooks/unities.manifest.json`, `scripts/compile-record.mjs`,
`scripts/compile-changelog.mjs`; and, cut from the runbook, `tasks/README.md`,
`tasks/_template.md` and `docs/reviewer.md`. None of these is edited here. The gate
checks the four scripts against the manifest and refuses a copy that differs; the
runbook and the three files cut from it are not checked by the gate and are replaced by
a re-run of the plugin. This repository's own values are in
`.claude/hooks/unities.json`.
