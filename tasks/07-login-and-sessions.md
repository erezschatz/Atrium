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

- [x] Claude: a test shows a request without a session sent to the login, and the same request served after logging in
- [x] Claude: a test shows one login accepted by two chambers on two hostnames under the Atrium domain
- [x] Claude: a test shows a chamber asking who made a request and getting the identity that logged in
- [x] Claude: a test shows a tampered or expired session refused
- [x] Claude: each of the four open points in `docs/DENO-ATRIUM.md` (the token's shape, unrelated domains, public assets, the session-check script) is marked ported or dropped, by a decision in this file
- [x] Maintainer: on the Mac, logging in once opens two chambers on two hostnames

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

### A page load that a chamber's service worker sends on

The second trial of 2026-12-24, with another throwaway server, for old task 06: a page
whose service worker answers navigations with `fetch(event.request)`, as Dentro's does.

| | Safari 27.3 | Firefox 162.0.1 |
| --- | --- | --- |
| `Sec-Fetch-Mode` of the page load sent on | `navigate` | `same-origin` |
| its `Sec-Fetch-Dest` | `empty` | `empty` |
| its `Accept` | begins `text/html` | begins `text/html` |
| a 303 to another hostname, handed back by the worker | followed | followed |
| `cache.put` of that redirect | stored | stored |

A script's own `fetch` sent `Accept: */*` in both. The Claude app's pane did not register
a service worker, so for Chromium this is not known.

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

### 2026-12-24 · A session is a random id, kept by Atrium in a file

**Decision** — The cookie `atrium_session` holds 256 random bits. Atrium keeps a hash of
them, the name that logged in and when the session ends, in
`<data folder>/.atrium/sessions.json`. A session lasts seven days and is renewed when it
is used, at most once a day. The login page has a button that ends the session it is
shown to.
**Rejected** — Deno Atrium's signed token (its D15), with the name and a nonce added:
nothing to keep, but no session could be ended alone. `ATRIUM_SECRET`, which only
signing needs. Sessions in memory, which a restart would end. A database.
**Why** — The maintainer chose it on 2026-12-24, on Claude's recommendation. A cookie
copied off one machine was good for a week with no way to say otherwise (old task 07).
The hash is so that whoever reads the file, or a backup of it, cannot log in with it.

### 2026-12-24 · A chamber is public only where the host says so

**Decision** — The host's `atrium.public` names the chambers served without a login. A
chamber on a hostname outside `ATRIUM_DOMAIN` that is not named there stops the start,
under `atrium dev` as well.
**Rejected** — Deno Atrium D16: public because the hostname is outside the domain. The
chamber saying it of itself.
**Why** — The maintainer chose it on 2026-12-24, on Claude's recommendation. The cookie
cannot reach another domain, so such a chamber is public or useless, and which is said
rather than guessed from a hostname. An app under the domain can be public too, which
the promise asks. It is a fact of the deployment, as the hostname is (D24).

### 2026-12-24 · A chamber lists the paths it serves without a login

**Decision** — A chamber's own `atrium.public` lists whole paths, served to anyone for
`GET` and `HEAD`.
**Rejected** — Deno Atrium D11: images, fonts and three file names, in every chamber.
Reading the manifest's list of icons. Patterns.
**Why** — The maintainer chose it on 2026-12-24, on Claude's recommendation. By extension,
every picture a chamber serves was readable by anyone, which nobody had declared (old
task 08). Which files an installed app needs is the chamber's knowledge; the manifest
names the icons but not itself, and Atrium would have to ask the chamber for it.

### 2026-12-24 · No script is put into chambers' pages

**Decision** — Atrium sends a chamber's answer on as it is. A request without a session
is redirected to the login when its `Accept` names `text/html`, and answered 401 with
`X-Atrium-Login-Required: 1` otherwise.
**Rejected** — Deno Atrium's session-check script and its second, readable cookie (its
D15). Telling a page load by `Sec-Fetch-Mode` or `Sec-Fetch-Dest`.
**Why** — The maintainer chose to drop the script on 2026-12-24, on Claude's
recommendation: it held every page in memory whole, and was stored in apps' offline
copies (old tasks 13 and 14). The cost is that a page left open past its session shows
its own errors until it is loaded again; renewal with use makes that rare. The header is
Claude's choice, from the second trial above: `Accept` is the one that a service worker
leaves alone. A script that asks for `text/html` is redirected to another hostname and
its `fetch` fails.

### 2026-12-24 · The login is on the bare domain, and its cookie is the domain's

**Decision** — `/login` and `/logout` on `ATRIUM_DOMAIN` are Atrium's. The cookie is set
with `Domain=<ATRIUM_DOMAIN>`. After logging in, only an address on the domain is gone on
to. Someone already logged in is shown so, with a link, and is not sent on.
**Rejected** — The login's pages on every chamber's hostname, as in Deno Atrium, which
took `/login` away from the chambers. A cookie per hostname.
**Why** — Claude's. The first trial above shows one cookie reaching every chamber under
`atrium.localhost`. Where it does not (a domain of `localhost`), sending someone logged in
back to the chamber would go round without end; the page says what is so instead.

### 2026-12-24 · `atrium` needs a password; `atrium dev` has no login

**Decision** — `ATRIUM_USER` (default `admin`) and `ATRIUM_PASS` are the login, under Deno
Atrium's names, and `atrium` does not start without `ATRIUM_PASS`. `atrium dev` keeps the
stand-in `local` of D39, by starting its child as `atrium --stand-in`. In the code,
`startAtrium` has to be told which of the two it is. `User` is still `{ name }`; `user`
is `undefined` where someone not logged in is served.
**Rejected** — Starting without a password and serving everyone. A variable that turns
the login off, which would be passed on unseen from a shell. A stand-in name for someone
not logged in, which a chamber could take for a person.
**Why** — The maintainer chose the password and the stand-in on 2026-12-24, on Claude's
recommendation; the rest is Claude's.
Supersedes: D38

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

## What was done

2026-12-24. The login, and with it the four open points of `docs/DENO-ATRIUM.md`, whose
rows now name the decisions above.

- `src/sessions.ts`: the sessions and their file. `src/login.ts`: the login's pages'
  answers, the cookie, and `admit`, which says who a request comes from or turns it away.
  `src/login-page.ts`: the two pages. `src/access.ts`: the host's and the chambers'
  `atrium.public`, and the refusal of a chamber the login cannot reach.
- `src/serve.ts` asks `admit` before a chamber's `fetch`; `ServeOptions` has a `login`
  with no default, and `readServeOptions` reads `ATRIUM_USER` and `ATRIUM_PASS`.
  `src/http.ts` can send a cookie of Atrium's beside the chamber's. `src/chambers.ts`
  reads a chamber's public paths. `src/runtime.ts` keeps the two new settings out of
  chambers' `config`. `bin/atrium.ts` takes `--stand-in`, and `src/dev.ts` uses it.
- `RequestContext.user` may be `undefined` (`src/api.ts`), so the spec's example chamber,
  which a test type-checks, allows for it.
- The tests that are not about the login start Atrium with the stand-in; the login's are
  `src/login.test.ts`, `src/sessions.test.ts`, `src/access.test.ts`, one in
  `src/serve.test.ts` and one in `bin/atrium.test.ts`.
- `docs/SPEC.md`, `README.md` and `docs/deno-app-to-chamber.md` say how it works.

For Dentro's repository to take up: list `/manifest.json` and the icons under
`atrium.public`, so that the app can be installed; and in `frontend/sw.js` store a page's
answer only when `response.ok`, since the redirect to the login is stored as
`/index.html` now and would be what opens offline.

Not done: a limit on how often a password may be tried. Atrium answers this machine only
unless `ATRIUM_ADDRESS` or a proxy says otherwise, so that is for the server, phase 2.

Checked by Claude, 2026-12-24: `pnpm run typecheck` printed no errors; all the tests:
124 tests, 124 pass, 0 fail. In a throwaway host with two private chambers and a public
page that posts the login's form by itself, run by `atrium` over plain HTTP, Safari,
Firefox and the Claude app's pane each logged in once, and both chambers, on two
hostnames, were told `admin`. In the pane, a private chamber opened first showed the
login page, and `/login` afterwards showed the log-out button. HTTPS was not tried in a
browser.

The last acceptance box is the maintainer's: in a host with two chambers,
`ATRIUM_PASS=<password> ATRIUM_PORT=8080 pnpm exec atrium`, then one chamber's address.
It should show the login; after logging in, that chamber; and the second chamber's
address should open with no login.

Reviewed by: a `unities:validator` subagent that had not seen the work, 2026-12-24: one finding, on the README, the review below; the five ticked acceptance boxes hold; its own requests against a running Atrium found no way to a private chamber without a session, no foreign address after a login and no loop

## Review · 2026-12-24 · the login

### The README still says the login is to come

**Found** — `README.md`, the status paragraph, which the change had left alone, said that
the login comes next and that every request is made by a stand-in user until then.

**Done when**

- [x] The README's status paragraph, on what runs today → counts the login among it
- [x] The same paragraph, on what comes next → names Domo and bundled fronts, not the login
- [x] The same paragraph, on who makes a request → no longer says every request is the stand-in's under `atrium`; the stand-in is `atrium dev`'s
- [x] The README's *Running chambers* section, and that Atrium answers this machine only unless `ATRIUM_ADDRESS` says otherwise → unchanged

**Not asked** — Any change to code, or a claim that the maintainer has verified the login.

## What was done

2026-12-24. The answer to the review above: the README's status paragraph counts the
login among what runs and gives the stand-in to `atrium dev`. Beside the finding, the
reader noted that a CORS preflight, which carries no cookie, is answered 401, so a page
of one chamber cannot make a call that needs one to another private chamber;
`docs/SPEC.md`, *The login*, now says so. No code changed.

Reviewed by: a second `unities:validator` subagent that had not seen the work, 2026-12-24, reading the whole staged scene with this fix: no findings; the four lines of the review above and the five ticked acceptance boxes hold, by its own run of the tests and the type check as well (124 tests, 124 pass, 0 fail)

## What was done

The maintainer's check for the last box, on the Mac, reported in the chat on 2026-12-26;
the box ticked from it. It is the run that `tasks/08-domo.md` records: `pnpm exec atrium`
in `~/atrium-host`, with Domo on `atrium.localhost` and Dentro on
`dentro.atrium.localhost`.

- The step Claude gave: log in at `http://atrium.localhost:8080/`, click Dentro in Domo's
  list, and it should open "without asking you to log in again".
- What the maintainer reported: "So everything works. Dashboard works. Logged in and
  login works." That no second login was asked for is read from "everything works", said
  in answer to that step; it was not said in so many words.

No code changed.

Reviewed by: a `unities:validator` subagent that had not seen the work, 2026-12-26, reading this record against the maintainer's report: no findings; what is ticked from the run holds, and the record claims no more than was reported
