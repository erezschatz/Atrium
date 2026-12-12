# Serve and dispatch

## Context

From the kickoff of 2026-12-09. Atrium owns the server; a chamber has none. Each chamber
answers on its own hostname, as in Deno Atrium (`docs/DENO-ATRIUM.md`: serving and TLS, a
hostname per chamber). This is the first of the four starting services: listening.

**Promise** — My apps have no server code. Atrium listens once, over HTTPS, and each app
gets the requests for its own hostname.

**Acceptance**

- [x] Claude: a test starts Atrium with two fixture chambers and shows a request for each hostname reaching the right chamber, and a request for an unknown hostname refused
- [x] Claude: a test shows Atrium serving HTTPS from a certificate and key it is given, and plain HTTP behind a proxy with `X-Forwarded-Proto` respected
- [x] Claude: `docs/SPEC.md` states what a chamber exports to receive requests; the choice is a decision in this file
- [x] Maintainer: on the Mac, with a local certificate, a browser opens two fixture chambers on two hostnames

## Decisions

### 2026-12-12 · A chamber's default export is `{ fetch }` over the Fetch API

**Decision** — A chamber's default export has `fetch(request: Request)` returning a
`Response` or a promise of one. Atrium converts between `node:http` and these types;
a chamber never sees Node's request objects. Atrium calls `fetch` with the default
export as `this`.
**Rejected** — A `node:http` request listener, `(req, res)`.
**Why** — The maintainer chose `{ fetch }` over the Fetch API on 2026-12-12, from the two Claude
offered. Every existing chamber is written this way on Deno (Dentro's `mod.ts`
already exports exactly this handler), Node 26 has the types built in, and they do not
tie a chamber to Node. Calling `fetch` with the default export as `this` is Claude's
addition, so that a chamber written as an object with methods works as it reads.

### 2026-12-12 · The host gives hostnames; `<name>.<domain>` by default

**Decision** — A chamber answers on `<package name>.<ATRIUM_DOMAIN>`, the part after the
`/` for a scoped package. The host's `package.json` can map any chamber to a full
hostname under `atrium.hostnames`. A hostname for a non-chamber and two chambers on one
hostname stop the start.
**Rejected** — The chamber naming its own hostname in its `atrium` field.
**Why** — The maintainer chose it on 2026-12-12, from the two Claude offered. A hostname is a
fact of the deployment: the same chamber can answer on different names in different
hosts, and Deno Atrium's `<name>.<ATRIUM_DOMAIN>` with a full-domain override carries
over. The scoped-name rule and the two refusals are Claude's, so that a typo in the map
or a clash is said at start instead of showing as a 404.

### 2026-12-12 · Atrium's settings from the environment, under Deno Atrium's names

**Decision** — `ATRIUM_DOMAIN` (default `localhost`), `ATRIUM_PORT` (default 443 with a
certificate, 80 without), `CERT_PATH` and `KEY_PATH` (both or neither) are read from
the environment by the command.
**Rejected** — A settings file in the host. Deno Atrium's defaults of `atrium.local`
and port 443 always.
**Why** — `docs/DENO-ATRIUM.md` marks config as ported for Atrium itself; the same names
let the server's setup carry over in phase 2. `localhost` because every `*.localhost`
name resolves to the machine itself with no `/etc/hosts` entry (checked on the Mac), so a
local run needs no setup; `atrium.local` needed one per chamber. Port 80 for plain HTTP
because 443 without TLS is no browser's default.

### 2026-12-12 · An unknown hostname is a 404 that reaches no chamber

**Decision** — A request whose `Host` names no chamber, the bare domain included, is
answered 404 with a one-line text body, before any chamber is called.
**Rejected** — 421 Misdirected Request; closing the connection; sending it to a default
chamber.
**Why** — As Deno Atrium did, which is what a browser and a proxy already handle. The
bare domain is Domo's in task 08.

### 2026-12-12 · `X-Forwarded-Proto` is trusted on plain HTTP only

**Decision** — On plain HTTP, the first value of `X-Forwarded-Proto` decides whether the
chamber's `Request` URL is `https`; only `https` counts. Over Atrium's own TLS it is
ignored. `X-Forwarded-Host` is not read.
**Rejected** — Trusting the header only from listed proxy addresses. Reading
`X-Forwarded-Host`.
**Why** — Plain HTTP is the behind-a-proxy mode, as in Deno Atrium, which trusted the
header the same way. It changes only the URL the chamber sees, not where the request
goes. A list of proxies is setup phase 1 does not need. The proxies the maintainer runs pass
`Host` through.

### 2026-12-12 · A failing chamber gets a 500, not a crash

**Decision** — If a chamber's `fetch` throws or returns something that is not a
`Response`, Atrium logs it with the chamber's name, method, hostname and path, and
answers 500. If a response breaks off after it has started, the connection is closed.
**Rejected** — Letting the error reach the process.
**Why** — All chambers share one process; one chamber's bug must not take the others
down.

### 2026-12-12 · The `node:http` to Fetch conversion is Atrium's own code

**Decision** — `src/http.ts` converts `IncomingMessage` to `Request` (headers, streamed
body) and `Response` to `ServerResponse` (status, headers, `Set-Cookie` one by one,
streamed body, no body for `HEAD`).
**Rejected** — An adapter package such as `@hono/node-server` or `srvx`.
**Why** — `node:` built-ins first, and no HTTP framework in the core. The conversion is
small, and owning it keeps the one place where chambers meet Node readable.

### 2026-12-12 · A request body is read as the chamber reads it, and the rest thrown away after the answer

**Decision** — `toRequest` gives the `Request` a body stream that takes each piece from
Node with `read()` only when the chamber asks, with no read ahead. When the answer has
been sent, whatever the chamber has not read is thrown away (the request is resumed with
no one listening) and the connection is kept. A read still waiting at that moment, and
any read after it, rejects with "the request body was thrown away: the chamber answered
before reading it"; a chamber never sees a cut-off body end as if it were whole. The
chamber cancelling its body only stops its reading. A client that goes away mid-body
makes the chamber's read reject.
**Rejected** — Handing the chamber `Readable.toWeb(incoming)` at once, as first built.
A lazy `Readable.toWeb`, with `Connection: close` after a body read part-way, as built
in answer to the first review. Closing the connection after any answer whose request
body had not fully arrived.
**Why** — Each was found wanting by the two reviews below. Taking the body up front
stops Node from throwing away an unread one, and a body over about 64 KB then blocked
the next request on the connection. Closing the connection while the client is still
sending makes the client's side reset, and the answer it was sent is lost, so a chamber
that read part of a body, or cancelled it, got no answer to the browser at all. A web
stream from `Readable.toWeb` can be let go of only by destroying the request, which
takes the socket with it. Reading with `read()` keeps Atrium free to stop, and throwing
the rest away after the answer is what Node itself does with a body nobody reads, so a
chamber sees one rule whether it read none, part or all of a body.

### 2026-12-12 · The HTTPS test makes its certificate with `openssl` at test time

**Decision** — `src/serve.test.ts` runs `openssl req -x509` into a temporary folder for
a certificate naming `*.test.local`, and trusts it as the client's CA.
**Rejected** — A test key and certificate committed to the repository.
**Why** — `.gitignore` refuses `*.pem`, and no private key belongs in the history,
throwaway or not. `openssl` is on the Mac and on any server; it is written in
`docs/SETUP.md` as a tool the tests need.

## What was done

Atrium now serves: one server, dispatch by hostname, HTTPS from a certificate or plain
HTTP behind a proxy. The contract and the hostname rule are the ones the maintainer chose.

**Built.**

- `src/chambers.ts`: a chamber's default export must have a `fetch` function, given to
  Atrium bound to that export; a chamber without one stops the start with its name.
  `readHost` and the `PackageJson` type are exported for the hostnames.
- `src/hostnames.ts`: `defaultHostname`, `hostnamesOf` (reads and checks the host's
  `atrium.hostnames`) and `assignHostnames`.
- `src/http.ts`: `toRequest` (a request target in absolute form,
  `GET http://other.example/x`, keeps only its path and query; the body is read as the
  chamber reads it and the rest thrown away after the answer, as decided) and `sendResponse` (for `HEAD`, or a response with no body, ends with no body
  and cancels the chamber's body stream).
- `src/serve.ts`: `readServeOptions` (the environment) and `startAtrium` (mounts,
  assigns hostnames, creates the `node:http` or `node:https` server, dispatches on the
  `Host` header without its port or a trailing dot, case folded, answers 404 or 500 as
  decided, logs and closes a response that breaks off, returns the port and a `close`). `ATRIUM_DOMAIN` is case folded too.
- `bin/atrium.ts`: starts Atrium with the environment's settings, prints `mounted <name>
  from <dir> at <url>` per chamber and `listening on port <n>`, and keeps serving until
  stopped; with no chambers it says so and listens anyway. Any failure at start, a port
  in use included, prints `atrium: <message>` and exits 1. There is no graceful stop yet; that is lifecycle, task 04.
- `src/test-host.ts`: a host's own `atrium` field can be given.
- Tests, 42 in all, 26 of them new; two of the command's tests were rewritten for a
  command that keeps running. `src/serve.test.ts`: three chambers reached
  by their hostnames (one by the host's map, one in upper case); unknown hostnames, the
  bare domain and a suffix attack refused with 404 and no chamber's header; method,
  headers, a UTF-8 body and two `Set-Cookie` headers through, and `HEAD` with no body; a
  throwing chamber answered 500 while the next request is served; `X-Forwarded-Proto`
  (`https`, a list, absent, nonsense) on plain HTTP; HTTPS from a certificate and key
  read through `readServeOptions`, where a forwarded `http` is ignored; the settings'
  defaults and refusals; and, from the two reviews, over raw connections: a 200 KB body
  never read, then a second request answered; a whole 2 MB body read part-way, the
  answer and then a second request answered; a 200 KB body read whole, the connection
  kept; a 200 KB body to an unknown hostname, 404 then the next request answered; a
  whole 2 MB body read part-way and cancelled, the answer and a second request answered;
  a 200 KB body cancelled unread, the same; a client going away mid-body, the chamber's
  read rejecting and Atrium serving on; a body read 50 ms after the answer, rejecting
  with its reason; a read still waiting for the rest of a 2 MB body when the answer is
  sent, rejecting with the same reason, and the next request answered; a request in absolute form; `HEAD` cancelling a chamber's endless
  body stream, and `HEAD` and `GET` on a plain one. `src/hostnames.test.ts`: the default, the scoped name, the map,
  the two refusals, reading the field. `src/chambers.test.ts`: `fetch` bound to its
  export; three ways to lack a `fetch`. `bin/atrium.test.ts`: the installed command
  serving two chambers, an empty host listening, a missing dependency, a port in use.
- Docs: `docs/SPEC.md` (the contract, hostnames, settings, proxies, failures; the
  architecture line on hostnames; the file table); `README.md` (how a host serves);
  `CLAUDE.md` and `docs/SETUP.md` (`openssl` for the tests).

**Checks, run by Claude.**

- `pnpm test`, three runs in a row: 42 tests, 42 pass, 0 fail each time. Atrium logs
  two errors, each with its stack, both expected: `chamber broken failed on GET
  broken.test.local/ Error: boom`, from the chamber that throws on purpose; and
  `response to POST reader.test.local/save broke off Error [ERR_STREAM_UNABLE_TO_PIPE]:
  Cannot pipe to a closed or destroyed stream`, from the test where the client goes
  away mid-body, so that the chamber's answer has no socket left to go to. The three
  faults of the first review, the two of the second and the one of the third were each
  shown failing by a new test before the fix. The cancel-after-read test fails before
  its fix only with the whole body sent, as a browser would send it, so it sends the
  whole body. No temporary host or certificate folder is left in `$TMPDIR`.
- `pnpm run typecheck`: no output, exit 0.
- The maintainer's steps below, run first in the session's scratch folder against a copy of
  Atrium: the command printed `mounted alpha … at https://alpha.localhost:8443/`, the
  same for `beta`, and `listening on port 8443`; `curl --cacert cert.pem` to each
  hostname got that chamber's page with its `https://` URL.

**Left to the maintainer** (box 4). In a terminal:

```
mkdir -p ~/atrium-host-check/alpha ~/atrium-host-check/beta && cd ~/atrium-host-check
for c in alpha beta; do
  echo "{\"name\":\"$c\",\"type\":\"module\",\"exports\":\"./chamber.ts\",\"atrium\":{}}" > $c/package.json
  echo "export default { fetch: (request: Request) => new Response('<h1>$c</h1><p>' + request.url + '</p>', { headers: { 'content-type': 'text/html' } }) };" > $c/chamber.ts
done
echo '{"name":"host","private":true,"dependencies":{"atrium":"workspace:*","alpha":"workspace:*","beta":"workspace:*"}}' > package.json
printf 'packages:\n  - ../dev/Atrium\n  - alpha\n  - beta\n' > pnpm-workspace.yaml
openssl req -x509 -newkey ec -pkeyopt ec_paramgen_curve:prime256v1 -nodes -keyout key.pem -out cert.pem -days 7 -subj /CN=localhost -addext 'subjectAltName=DNS:alpha.localhost,DNS:beta.localhost'
pnpm install && ATRIUM_DOMAIN=localhost ATRIUM_PORT=8443 CERT_PATH=cert.pem KEY_PATH=key.pem pnpm exec atrium
```

Then open `https://alpha.localhost:8443/` and `https://beta.localhost:8443/` in a
browser. The certificate is self-made, so the browser warns once per hostname; go past
the warning. Each page should show its own name as a heading, and its own `https://` URL
under it. Stop Atrium with Ctrl-C, `rm -rf ~/atrium-host-check`, and `pnpm install
--force` in `~/dev/Atrium`.

The reader's fourth pass, on the change as staged: every ticked *Done when* line of the
three rounds below holds, in its reruns and in the code path; boxes 1 to 3 hold; tests
42, pass 42; type check and `compile-record.mjs --check` exit 0 with no output.

Reviewed by: a read-only Claude subagent that had not seen the work, carrying out `docs/reviewer.md` against the staged diff and this file, four times: its findings are the three review rounds below, each answered before the commit, and the fourth pass found none.

## Review · 2026-12-12

Found by a read-only Claude subagent that had not seen the work, reading the staged diff
against this file; it reproduced the first three with scripts against `src/http.ts`. All
four are answered in this same change.

### An unread large request body stalls the keep-alive connection

**Found** — `toRequest` handed every body to the chamber as `Readable.toWeb(incoming)`,
which stops Node from throwing away a body nobody reads; after a 200,000-byte POST the
chamber did not read, a second request on the same connection got no answer.

**Done when**

- [x] a chamber answers a POST with a body over 64 KB without reading it, and the client sends a second request on the same connection → the second request is answered
- [x] a chamber reads the whole body → the body arrives intact, and the connection stays open
- [x] a POST to an unknown hostname with a large body → 404, and the connection is still usable
- [x] GET and HEAD → no request body

**Not asked** — a limit on body size; buffering bodies in memory.

### A request with an absolute-form target gives the chamber a wrong URL

**Found** — `toRequest` appended `incoming.url` to the host, so `GET http://other.example/x`
with `Host: alpha.test.local` reached the chamber as `http://alpha.test.localhttp//other.example/x`.

**Done when**

- [x] a request in absolute form with a Host header that names a chamber → the chamber sees `<scheme>://<Host><path>?<query>`, the Host header still choosing the chamber
- [x] a normal request (`/path?q`) → the URL is unchanged
- [x] the proxy and TLS cases that decide the scheme → unchanged

**Not asked** — sending requests on by the host named in the absolute URL; reading `X-Forwarded-Host`.

### HEAD leaves the chamber's response body stream open

**Found** — `sendResponse` ended a `HEAD` answer without cancelling `response.body`, and
the old `HEAD` test passed with or without that branch.

**Done when**

- [x] HEAD to a chamber whose Response has a stream body → status and headers sent, no body, and the stream is cancelled
- [x] HEAD with no body, or with a string body → status and headers, no body
- [x] GET → the full body

**Not asked** — making Atrium answer HEAD itself without calling the chamber.

### Binding `this` is credited to the maintainer's choice but was not part of it

**Found** — the `{ fetch }` decision's Why gave the whole entry to the maintainer, while binding
`this` was Claude's addition.

**Done when**

- [x] the decision record → states which parts the maintainer chose and which Claude added, as the hostname decision does

**Not asked** — any change to the binding itself.

## Review · 2026-12-12, second reading

The same reader, on the change after the first round. It found all of the first
round's *Done when* lines to hold, and these three. All are answered in this same
change; the body handling was rebuilt as the decision above says, and the first round's
lines still hold under it (their tests pass unchanged, except that a body read part-way
now keeps the connection instead of closing it).

### A chamber that cancels a request body it has started reading gets no answer to the client

**Found** — `lazyBody`'s `cancel` cancelled the `Readable.toWeb` stream, which destroyed
the request and, with the body incomplete, the socket: after reading one chunk of a 2 MB
body and cancelling, the chamber's answer never reached the client.

**Done when**

- [x] a chamber reads part of a large body, cancels the rest, and returns a Response → the client receives that Response (and the connection stays usable, by the decision above, rather than closing)
- [x] a chamber cancels a body it never read → the Response is sent and the connection stays usable
- [x] a chamber reads part of the body without cancelling → the Response is sent (and, by the same decision, the connection is kept)
- [x] the client aborts while the chamber reads → the chamber's read rejects, and Atrium does not crash

**Not asked** — a body size limit; buffering the body.

### A body read after the chamber has answered comes back empty, with no error

**Found** — a chamber reading `request.text()` after returning its Response got `""`
once Node had thrown the body away.

**Done when**

- [x] a chamber reads a request body after its Response has been sent, and the body was discarded → the read rejects with an error that says so
- [x] a chamber reads the body before answering → the whole body
- [x] a body nobody reads → discarded, and the connection kept

**Not asked** — keeping bodies in memory for late readers; a `waitUntil` API.

### The conversion decision still says "about forty lines"

**Found** — the decision on the conversion gave its size as about forty lines; the file
is longer.

**Done when**

- [x] the decision → does not state a size

**Not asked** — splitting `src/http.ts`.

## Review · 2026-12-12, third reading

The same reader, on the rebuilt body. It found every ticked line of both earlier rounds
to hold, and keeping the connection where the first round asked for `Connection: close`
to keep that item's intent. Both of these are answered in this same change.

### A body read that is still waiting when the answer finishes resolves short, with no error

**Found** — when the answer finished, `lazyBody` removed only the `'readable'` listeners
before resuming the request, so a waiting read's `'end'` listener fired as the rest
flowed away, and the chamber's `request.text()` resolved with 1,000 of 2,000,000 bytes.

**Done when**

- [x] a chamber's body read is waiting for data when its answer finishes → that read rejects with the thrown-away error
- [x] a chamber's body read has been partly served when the answer finishes → its next read rejects, and it never sees a normal end
- [x] a read that starts after the answer → rejects
- [x] a body read whole before answering, or streamed back as the response → whole
- [x] after any of these → the connection is kept and the next request is answered

**Not asked** — buffering the body for late readers; a body size limit.

### The record says the test run prints one stderr line; it prints two

**Found** — *Checks, run by Claude* named only the throwing chamber's log; the
client-goes-away test also logs a response that broke off.

**Done when**

- [x] the record → names each error `pnpm test` logs, and why it is expected

**Not asked** — silencing Atrium's broke-off log.

## What was done

The maintainer's check for box 4, on the Mac, reported in the chat on 2026-12-12 in two
parts; box 4 ticked from both. This answers the first record's *Left to the maintainer*.

- The report: "alpha and beta both turned up on the browser in order".
- Asked by Claude whether the steps were run as written, with the `openssl` certificate
  (`CERT_PATH` and `KEY_PATH`, port 8443), opening `https://alpha.localhost:8443/` and
  `https://beta.localhost:8443/`, each page showing its own name, the maintainer answered
  "Yes, exactly that".
- Neither part names the browser, or says that the `https://` URL on each page was read;
  the record claims neither.
- Read by Claude afterwards: `~/atrium-host-check` no longer exists, and
  `~/dev/Atrium/node_modules/typescript` links to the repository's own `.pnpm`. Whether
  Atrium was stopped with Ctrl-C and `pnpm install --force` used was not reported.

The change is this file and `docs/PLAN.md`, whose line for step 03 the compiler moves to
"done"; nothing in the code or the other docs was touched.

The reader's findings, before the commit: this record first stated a certificate,
hostnames and the steps that the one-line report did not give, and ticked box 4 on it;
the confirmation above was asked for and the record rewritten to quote both parts. It
also noted that the Promise says "over HTTPS" while Atrium also serves plain HTTP when it
has no certificate: that mode is the behind-a-proxy one of the decision on
`X-Forwarded-Proto`, where the browser still speaks HTTPS to the proxy, and the Context is
not rewritten after the fact. And it noted two `## What was done` headings in one file,
which is the format: one section per change (`tasks/README.md`).

Reviewed by: a read-only Claude subagent that had not seen the work, carrying out `docs/reviewer.md` against the staged diff and the maintainer's report.
