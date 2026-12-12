# The runtime API

## Context

From the kickoff of 2026-12-09 (the decisions "Atrium is a runtime" and "The runtime API
starts from what chambers already do" in task 00). Listening is task 03. This task is the
other three starting services: config, lifecycle, and identity and data. Identity here
means the chamber can ask who is making a request; the login that answers it for real is
task 07, and until then the answer is a stand-in.

The maintainer did not rule on these services one by one at the kickoff. If building them shows the
list is wrong, this task changes it by a decision.

**Promise** — My app asks Atrium for its settings, for a place to keep its data and for
who is asking, and Atrium tells it when to start and stop. The app reads no environment
variable, picks no path and installs no signal handler.

**Acceptance**

- [ ] Claude: a test shows a fixture chamber reading a setting through Atrium that was given to Atrium for that chamber
- [ ] Claude: a test shows each chamber given its own data directory, which exists before the chamber starts
- [ ] Claude: a test shows `start` called before the first request and `stop` called on shutdown, for every chamber, and one chamber's failing `start` reported by name
- [ ] Claude: a test shows a chamber asking who made a request and getting an answer
- [ ] Claude: `docs/SPEC.md` documents the API a chamber imports, by name, with one example chamber
