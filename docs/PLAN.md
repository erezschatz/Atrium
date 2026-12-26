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
- [06-dentro-as-a-chamber](../tasks/06-dentro-as-a-chamber.md) — Dentro as a chamber · done
- [07-login-and-sessions](../tasks/07-login-and-sessions.md) — Login and sessions · done
- [08-domo](../tasks/08-domo.md) — Domo · done
- [09-bundling-fronts](../tasks/09-bundling-fronts.md) — Bundling fronts · recorded, 1 box open
- [10-final-run](../tasks/10-final-run.md) — Final run
- [11-the-maintainer-not-a-name](../tasks/11-the-maintainer-not-a-name.md) — The maintainer, not a name · done
- [12-who-can-reach-atrium](../tasks/12-who-can-reach-atrium.md) — Who can reach Atrium · done
- [13-a-response-that-never-ends](../tasks/13-a-response-that-never-ends.md) — A response that never ends · done
- [14-a-chamber-that-throws-outside-fetch](../tasks/14-a-chamber-that-throws-outside-fetch.md) — A chamber that throws outside `fetch` · done
- [15-the-client-went-away](../tasks/15-the-client-went-away.md) — The client went away · done
- [16-faults-at-the-edges](../tasks/16-faults-at-the-edges.md) — Faults at the edges · done
- [17-the-docs-and-the-host-catch-up](../tasks/17-the-docs-and-the-host-catch-up.md) — The docs and the host catch up · done
- [18-the-tests-in-a-coloured-terminal](../tasks/18-the-tests-in-a-coloured-terminal.md) — The tests in a coloured terminal · done
- [19-mac-files-on-a-usb-stick](../tasks/19-mac-files-on-a-usb-stick.md) — Every Mac file can go to a USB stick · done
- [20-the-desktop-wishes-read](../tasks/20-the-desktop-wishes-read.md) — The desktop wishes, read against Domo · done
- [21-an-app-back-from-a-usb-stick](../tasks/21-an-app-back-from-a-usb-stick.md) — An app comes back whole from a USB stick · done
- [22-the-original-after-a-move-off-a-stick](../tasks/22-the-original-after-a-move-off-a-stick.md) — A move off a USB stick leaves nothing behind

## Milestones

- After 02: a TypeScript chamber with a dependency of its own runs inside Atrium's process, from one install and one lockfile. Nothing later is worth building if this fails. (D6)
- After 06: Dentro runs under `atrium dev` on the Mac, with its dependencies declared in its own package. (D10)
- Before 07: tasks 12 to 17 are done, by D48; the next open one of them is the next step. (D53)

## Not in scope

- deploying to the server, and retiring Deno Atrium there (phase 2). (D11)
- a browser-side runtime API (front code asking Atrium who the person is, or to store something). (D11)
- mounting or updating a chamber while Atrium keeps running. (D11)
- turning Yubin, Bract and Boxing-Clever into chambers (each in its own repository, after task 06). (D11)
- where a chamber's CI runs, since a chamber installs only in a host that also holds Atrium (phase 2). (D70)
- whether the server's host uses checkouts of its own or copies (phase 2). (D70)
- Lar, the launcher and the desktop's start page as a part of its own; until then Domo carries the launcher. (D90)
- showing Domo inside another page of the desktop, and another app handing Domo something; both run into D83. (D91)
- what a slow or silent network folder (sshfs) does to Domo's other changes, D86's cost; looked at when Domo first runs on the Linux desktop (phase 2). (D91)
