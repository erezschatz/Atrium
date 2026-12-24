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

## What the browsers do · 2026-12-24

The trial the context asks for, run by Claude on the Mac with a throwaway server on
`127.0.0.1:8791` (plain HTTP; the script is not kept). Each browser was sent through the
same chain of hostnames twice, once by 303 answers and once by pages that load the next
one, and the server logged which cookies came back. Both ways gave the same result.

| Cookie set with | Read at | Safari 27.3 | Firefox 162.0.1 | Chromium 156 (the Claude app's browser pane) |
| --- | --- | --- | --- | --- |
| `Domain=localhost` or `.localhost`, by `one.localhost` | `two.localhost` | sent | not sent | not sent |
| `Domain=localhost`, by `localhost` itself | `two.localhost` | sent | not sent | not sent |
| `Domain=atrium.localhost`, by `one.atrium.localhost` | `two.atrium.localhost` | sent | sent | sent |
| `Domain=atrium.localhost`, by `atrium.localhost` itself | `two.atrium.localhost` | sent | sent | sent |

So under the default `ATRIUM_DOMAIN`, `localhost`, one cookie does not reach every
chamber in Firefox or Chromium; under a domain of two labels, `atrium.localhost`, it does
in all three. The port in the address made no difference, and `*.atrium.localhost`
resolved with no setup. A `Secure` cookie over plain HTTP was also accepted on
`atrium.localhost` in all three. Not tried: HTTPS, and Chrome itself, which is not in
`/Applications`.

## Decisions

### 2026-12-24 · The default domain is `atrium.localhost`

**Decision** — `ATRIUM_DOMAIN` defaults to `atrium.localhost`, so a chamber answers on
`<name>.atrium.localhost` with nothing set. The rest of D25 is unchanged and restated:
`ATRIUM_PORT` (default 443 with a certificate, 80 without), `CERT_PATH` and `KEY_PATH`
(both or neither) are read from the environment by the command.
**Rejected** — Keeping `localhost`, with the login handed from one hostname to the next
and a cookie of its own per chamber.
**Why** — The maintainer chose it on 2026-12-24, on Claude's recommendation, after the
trial above: Firefox and Chromium do not share a cookie set for `localhost` with its
subdomains, and all three browsers share one set for `atrium.localhost`. Names under it
resolve to the machine with no `/etc/hosts` entry, as D25 wanted. The hand-over would be
more code in the login, for shorter local addresses. The cost is that a chamber's local
address changes, so what a browser kept for `<name>.localhost` (`localStorage`, service
workers, bookmarks) stays at the old one; `ATRIUM_DOMAIN=localhost` still gives it.

Supersedes: D25

## What was done

2026-12-24. Before the login itself: the browser trial, and the default domain it led
to. `readServeOptions` in `src/serve.ts` gives `atrium.localhost` where `ATRIUM_DOMAIN`
is unset or empty; its two assertions in `src/serve.test.ts` expect that. The addresses
in `docs/SPEC.md`, `README.md` and `docs/deno-app-to-chamber.md` follow, and the spec's
settings table says what plain `localhost` costs. No login code yet, and no acceptance
box is ticked.

Checked by Claude: `pnpm test`: 103 tests, 103 pass, 0 fail; `pnpm run typecheck`
printed no errors.

Reviewed by: a `unities:validator` subagent that had not seen the work, 2026-12-24: one finding, on the wording of a comment, the review below; the rest of its reading held, by its own run of the tests and the type check as well

## Review · 2026-12-24 · the default domain

### The comment in `serve.ts` says more than the trial showed

**Found** — `src/serve.ts`, the comment above `readServeOptions`, said that Firefox and
Chromium refuse a cookie for `localhost` itself. The trial shows something narrower: a
cookie set with `Domain=localhost` was not sent to `two.localhost`. The decision and the
spec say it correctly.

**Done when**

- [x] The comment's reason for the two-label default → says what the trial, the decision and the spec say: Firefox and Chromium do not share a cookie set for `localhost` with its subdomains
- [x] `ATRIUM_DOMAIN` unset or empty → still `atrium.localhost`
- [x] `ATRIUM_DOMAIN=localhost`, or any other value → still taken as given, lower-cased

**Not asked** — Any change to behaviour, a warning when plain `localhost` is set, or
another browser trial.

## What was done

2026-12-24. The answer to the review above: the comment above `readServeOptions` now says
that the two browsers do not share a cookie set for plain `localhost` with its
subdomains. No code changed. Checked by Claude after the fix: `pnpm run typecheck`
printed no errors, and `node --test src/serve.test.ts` passed.

Reviewed by: a second `unities:validator` subagent that had not seen the work, 2026-12-24, reading the staged scene with this fix: no findings; all three lines of the review above hold, by its own run of the tests and the type check as well (103 tests, 103 pass, 0 fail)
