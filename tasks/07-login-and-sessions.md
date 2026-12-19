# Login and sessions

## Context

From the kickoff of 2026-12-09. Deno Atrium had one login for every chamber under its
domain (`docs/DENO-ATRIUM.md`: login and sessions, and the three rows marked open). This
task ports the login and gives the identity service of task 04 its real answer. It also
rules on the four points that page leaves open: the shape of the session token, whether
chambers on unrelated domains are public, how public assets pass, and whether a
session-check script is injected into pages. The old
repository's open tasks 06, 07, 08, 13 and 14 are the known complaints about that area.

To be tried before anything is built on it (from the review of 2026-12-19,
`tasks/12-who-can-reach-atrium.md`): whether a browser accepts one session cookie for
every chamber when the domain is `localhost`, the default, and the address carries a
port. Deno Atrium set its cookie on `.ATRIUM_DOMAIN`; a browser may refuse a cookie
whose domain is a single label, and the maintainer's box below is checked on
`*.localhost` hostnames. What the browsers on the Mac do is written in this file's
record, and the cookie's scope is a decision.

**Promise** — I log in once and every app under Atrium knows it is me. An app that should
be public can be.

**Acceptance**

- [ ] Claude: a test shows a request without a session sent to the login, and the same request served after logging in
- [ ] Claude: a test shows one login accepted by two chambers on two hostnames under the Atrium domain
- [ ] Claude: a test shows a chamber asking who made a request and getting the identity that logged in
- [ ] Claude: a test shows a tampered or expired session refused
- [ ] Claude: each of the four open points in `docs/DENO-ATRIUM.md` (the token's shape, unrelated domains, public assets, the session-check script) is marked ported or dropped, by a decision in this file
- [ ] Maintainer: on the Mac, logging in once opens two chambers on two hostnames
