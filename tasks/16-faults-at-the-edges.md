# Faults at the edges

## Context

From the review of 2026-12-19 (see `tasks/12-who-can-reach-atrium.md` for how it came
about). Small faults, each in what Atrium does with input that is wrong or unusual. The
first three were run against a fixture host; the rest were read in the code.

Run:

- `Host: alpha.test.local:99999` names a chamber once its port is taken off, and
  building the `Request` then throws on the URL. The client gets a 500 and the log says
  `chamber alpha failed`, for a request the chamber never saw.
- A chamber's `package.json` that does not parse stops the start with `Unexpected end of
  JSON input` and nothing else. The spec says a start that stops names what stopped it,
  and under `atrium dev` this line is all there is to go on.
- `ATRIUM_PORT=""` is taken as port 0, a free port, and `ATRIUM_PORT=1e3` as 1000.
  `ATRIUM_DOMAIN=""` is taken as an empty domain, while `ATRIUM_DATA=""` counts as not
  set.

Read:

- Plain `atrium` handles `SIGINT` and `SIGTERM` only; a closed terminal (`SIGHUP`) ends
  it with no chamber's `stop`. `atrium dev` passes `SIGHUP` on as `SIGTERM`. Task 04's
  review put other signals outside that fix; task 05 then handled this one for `dev`
  alone.
- `atrium dev` leaves out only `node_modules` and `.git`, so the `.DS_Store` Finder
  writes on opening a chamber's folder would start Atrium again.
- The check of the Node floor is in a `.ts` file, which a Node too old to strip types
  cannot run at all; its message can appear only on the versions between.
- `docs/SPEC.md` says a chamber may be front-only, "a package with static files and no
  handlers", while `mountChambers` refuses any chamber without `fetch`. Task 09 builds
  the front-only chamber; until then one of the two sentences is untrue.

**Promise** — When I or a browser hand Atrium something wrong, it says what is wrong and
whose it is.

**Acceptance**

- [ ] Claude: a test shows a request whose `Host` header cannot make a URL answered 400, with no line in the log naming a chamber
- [ ] Claude: a test shows a host's or a chamber's `package.json` that does not parse stopping the start with a line naming that file
- [ ] Claude: a test shows `ATRIUM_PORT` and `ATRIUM_DOMAIN` set to an empty string treated as `ATRIUM_DATA` is, and `ATRIUM_PORT=1e3` refused
- [ ] Claude: a test shows the plain command, sent `SIGHUP`, running each chamber's `stop` and exiting 0
- [ ] Claude: a test shows a `.DS_Store` written in a chamber's folder under `atrium dev` starting nothing
- [ ] Claude: `docs/SPEC.md` and `mountChambers` agree on a chamber with no handlers, and the record says which of the two changed
- [ ] Claude: the record says what an older Node prints for `atrium`, as run on one, and whether anything was changed for it
