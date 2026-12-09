# Serve and dispatch

## Context

From the kickoff of 2026-12-09. Atrium owns the server; a chamber has none. Each chamber
answers on its own hostname, as in Deno Atrium (`docs/DENO-ATRIUM.md`: serving and TLS, a
hostname per chamber). This is the first of the four starting services: listening.

**Promise** — My apps have no server code. Atrium listens once, over HTTPS, and each app
gets the requests for its own hostname.

**Acceptance**

- [ ] Claude: a test starts Atrium with two fixture chambers and shows a request for each hostname reaching the right chamber, and a request for an unknown hostname refused
- [ ] Claude: a test shows Atrium serving HTTPS from a certificate and key it is given, and plain HTTP behind a proxy with `X-Forwarded-Proto` respected
- [ ] Claude: `docs/SPEC.md` states what a chamber exports to receive requests; the choice is a decision in this file
- [ ] Erez: on the Mac, with a local certificate, a browser opens two fixture chambers on two hostnames
