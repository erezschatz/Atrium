# Who can reach Atrium

## Context

From the review of 2026-12-19, asked by the maintainer in the chat before task 07: go
over the spec, the tasks and the code and report what was missed. Claude read all three
and probed a fixture host.

Found: Atrium listens on every interface of the machine (`server.listen(port)` in
`src/serve.ts`, with no address). A request sent to the Mac's LAN address with a fixture
chamber's `Host` header was answered 200. Until the login of task 07 every request is
made by the stand-in user, under `atrium` and `atrium dev` alike, and Dentro's API reads,
writes and deletes files under the home folder. So anyone on the same network who finds
the port reaches a chamber as the maintainer. There is no setting for the address and no
decision about it; Deno Atrium listened the same way, but behind its login.

Which address is the default, under each command, and what the setting is called are
this task's decisions, put to the maintainer first.

**Promise** — While I write my apps on my Mac, nobody else on the network can open them.
On the server I say where Atrium listens.

**Acceptance**

- [ ] Claude: a test starts `atrium dev` in a fixture host and shows a request to the machine's loopback address answered, and a connection to one of its other addresses refused
- [ ] Claude: a test shows the address Atrium listens on set from the environment, and a value that is no address stopping the start with a line naming it
- [ ] Claude: `docs/SPEC.md` names the setting and its default under `atrium` and under `atrium dev`; each choice is a decision in this file
- [ ] Maintainer: on the Mac, with `atrium dev` serving Dentro, another device on the same network asks for the Mac's address and port and gets no answer

## Decisions

### 2026-12-19 · The review's tasks are done before the login

**Decision** — Tasks 12 to 17 are taken before task 07, starting with 12. Tasks 07 to 10
follow them in their own order.
**Rejected** — File-name order, which puts them after the final run of task 10. Taking
only task 12 first and the rest after the login.
**Why** — The maintainer, in the chat on 2026-12-19, after reading the review. The login
is built on the server, the lifecycle and the request conversion these tasks correct,
and the final run closes the phase, so nothing found before it may come after it.
