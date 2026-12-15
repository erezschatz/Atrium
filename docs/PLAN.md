# Plan

The steps are the task files, in file-name order unless a decision says otherwise. Milestones and
what is not in scope are set by decisions. All of it is compiled from `tasks/` before each commit.

<!-- Compiled from tasks/ by scripts/compile-record.mjs. Do not edit below this line by hand. -->

## Steps

- [00-skeleton-and-documentation](../tasks/00-skeleton-and-documentation.md) — Skeleton and documentation · done
- [01-toolchain-green](../tasks/01-toolchain-green.md) — Toolchain green · done
- [02-a-chamber-is-a-package](../tasks/02-a-chamber-is-a-package.md) — A chamber is a package · done
- [03-serve-and-dispatch](../tasks/03-serve-and-dispatch.md) — Serve and dispatch · done
- [04-the-runtime-api](../tasks/04-the-runtime-api.md) — The runtime API · done
- [05-atrium-dev](../tasks/05-atrium-dev.md) — `atrium dev` · done
- [06-dentro-as-a-chamber](../tasks/06-dentro-as-a-chamber.md) — Dentro as a chamber · recorded, 1 box open
- [07-login-and-sessions](../tasks/07-login-and-sessions.md) — Login and sessions
- [08-domo](../tasks/08-domo.md) — Domo
- [09-bundling-fronts](../tasks/09-bundling-fronts.md) — Bundling fronts
- [10-final-run](../tasks/10-final-run.md) — Final run
- [11-the-maintainer-not-a-name](../tasks/11-the-maintainer-not-a-name.md) — The maintainer, not a name · done

## Milestones

- After 02: a TypeScript chamber with a dependency of its own runs inside Atrium's process, from one install and one lockfile. Nothing later is worth building if this fails. (D6)
- After 06: Dentro runs under `atrium dev` on the Mac, with its dependencies declared in its own package. (D10)

## Not in scope

- deploying to the server, and retiring Deno Atrium there (phase 2). (D11)
- a browser-side runtime API (front code asking Atrium who the person is, or to store something). (D11)
- mounting or updating a chamber while Atrium keeps running. (D11)
- turning Yubin, Bract and Boxing-Clever into chambers (each in its own repository, after task 06). (D11)
