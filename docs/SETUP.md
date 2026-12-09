# Setup

Read this for toolchain problems. Day-to-day practice is `docs/working-on-a-task.md`.

## Machines

| Machine | Role | State on 2026-12-09 |
| --- | --- | --- |
| Erez's Mac | development, and where phase 1 is verified | repository at `~/dev/Atrium`; the Deno predecessor at `~/dev/Atrium-deno` |
| The Atrium server | where Deno Atrium still runs | untouched by phase 1; deployment is phase 2 |

## Toolchain

| Tool | Version | Note |
| --- | --- | --- |
| Node | floor not set | Task 01 sets it and writes it here and in `package.json`. The Unities scripts need nothing newer than `node:test`. |
| pnpm | not pinned | The design depends on pnpm workspaces (task 02). Until a workspace exists, the scripts run with plain `node`. |
| git | any | `core.hooksPath` must be `.githooks`; `pnpm install` sets it, or run `git config core.hooksPath .githooks`. |

The skeleton was written and its checks were run with Node 22.23.5 and git 2.43.0, in
the Linux environment Claude worked from, not on the Mac. Task 01 proves the toolchain
on the Mac.

## Remotes

No remote was set when the repository was created. `base` in
`.claude/hooks/unities.json` is `origin/main`; name the remote `origin` and the branch
`main`, or change that value in the commit that adds the remote.

## The Unities tooling

Planted from the `unities` plugin, version 0.8.0 (runbook dated 2026-12-07):
`docs/UNITIES.md`, `.claude/hooks/check-unit.mjs` and its tests,
`.claude/hooks/unities.manifest.json`, `scripts/compile-record.mjs`,
`scripts/compile-changelog.mjs`; and, cut from the runbook, `tasks/README.md`,
`tasks/_template.md` and `docs/reviewer.md`. None of these is edited here. The gate
checks the four scripts against the manifest and refuses a copy that differs; the
runbook and the three files cut from it are not checked by the gate and are replaced by
a re-run of the plugin. This repository's own values are in
`.claude/hooks/unities.json`.
