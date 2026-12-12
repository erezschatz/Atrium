# Domo

## Context

From the kickoff of 2026-12-09. Domo is Deno Atrium's built-in chamber at the Atrium
domain: the dashboard that lists the chambers, a file manager, and an app launcher for
the host machine (`~/dev/Atrium-deno/core/chambers/domo/`, with its own README and API
table). The maintainer kept it in phase 1 when offered the choice to cut it. In Deno Atrium it was
told about the other chambers by a special call from the entry point; here it is a
chamber like any other and asks the runtime.

**Promise** — Opening Atrium's own address shows me my apps and my files, as it does
today.

**Acceptance**

- [ ] Claude: each endpoint in Domo's API table in the old repository is marked ported or dropped in `docs/DENO-ATRIUM.md`; each drop is a decision in this file
- [ ] Claude: a test shows Domo listing the mounted chambers through the runtime, with no special case for Domo in Atrium's startup
- [ ] Claude: tests cover each ported file operation against a temporary directory
- [ ] Maintainer: on the Mac, Atrium's own address shows the dashboard with Dentro listed; opening it from there works
- [ ] Maintainer: on the Mac, in the file manager, a file is copied, moved, trashed and found where expected
