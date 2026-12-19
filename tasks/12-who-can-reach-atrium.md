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

- [x] Claude: a test starts `atrium dev` in a fixture host and shows a request to the machine's loopback address answered, and a connection to one of its other addresses refused
- [x] Claude: a test shows the address Atrium listens on set from the environment, and a value that is no address stopping the start with a line naming it
- [x] Claude: `docs/SPEC.md` names the setting and its default under `atrium` and under `atrium dev`; each choice is a decision in this file
- [x] Maintainer: on the Mac, with `atrium dev` serving Dentro, another device on the same network asks for the Mac's address and port and gets no answer

## Decisions

### 2026-12-19 · The review's tasks are done before the login

**Decision** — Tasks 12 to 17 are taken before task 07, starting with 12. Tasks 07 to 10
follow them in their own order.
**Rejected** — File-name order, which puts them after the final run of task 10. Taking
only task 12 first and the rest after the login.
**Why** — The maintainer, in the chat on 2026-12-19, after reading the review. The login
is built on the server, the lifecycle and the request conversion these tasks correct,
and the final run closes the phase, so nothing found before it may come after it.

### 2026-12-19 · Atrium listens on the loopback unless it is told otherwise

**Decision** — With no address given, `atrium` and `atrium dev` both listen on the
loopback, so only the machine itself reaches a chamber. The server, or any machine whose
chambers are meant to be reached from outside, says so.
**Rejected** — The loopback for `atrium dev` only, with plain `atrium` on every
interface as before and as Deno Atrium did. The loopback when serving plain HTTP and
every interface when given a certificate.
**Why** — The maintainer chose it on 2026-12-19, from the three Claude offered. Being
reachable from a network is then always something someone wrote down, under either
command, and there is no rule to remember about which case is open. The cost is one
setting on the server in phase 2, and on any machine whose proxy runs elsewhere.

### 2026-12-19 · `ATRIUM_ADDRESS` holds one IP address; the default is `127.0.0.1`

**Decision** — The setting is `ATRIUM_ADDRESS`, read from the environment like the
others and never part of a chamber's `config`. It holds the IP address of one interface;
empty counts as not set; anything that is not an IP address stops the start with
`ATRIUM_ADDRESS is not an IP address: <value>`. The default is `127.0.0.1` alone, not
`::1` as well. The command's last line names the address: `listening on <address> port
<port>`.
**Rejected** — `ATRIUM_HOST` and `ATRIUM_LISTEN` as the name. Accepting a name such as
`localhost`. Listening on both loopback addresses by default, which takes two servers.
**Why** — The maintainer chose the name on 2026-12-19, from the three Claude offered:
"host" already means the folder Atrium runs from, and hostnames are how chambers are
found. The rest is Claude's. A name is looked up at each start and can come to mean
another interface, and `localhost` gives two addresses of which Node would take one. On
the Mac `localhost` and `<name>.localhost` resolve to `127.0.0.1` first and `::1` second
(read with `dns.lookup` on 2026-12-19), so one server on `127.0.0.1` is where a browser
arrives; a client that tries only `::1` is refused, and sets `ATRIUM_ADDRESS=::1` or
uses the other address. The line says the address because where Atrium listens is now
something a person may have set wrong.

## What was done

- `src/serve.ts`: `ServeOptions` has an `address`; `readServeOptions` reads
  `ATRIUM_ADDRESS` (empty or missing is `127.0.0.1`, anything `node:net`'s `isIP` does
  not know is refused); `startAtrium` listens on that address, the loopback when it is
  given none, and returns the address it is listening on.
- `src/runtime.ts`: `ATRIUM_ADDRESS` is one of Atrium's own settings, left out of every
  chamber's `config`.
- `bin/atrium.ts`: the last line is `listening on <address> port <port>`.
- Tests, 4 new, 75 in all. `src/serve.test.ts`: with no address Atrium reports
  `127.0.0.1`, answers there, and refuses a connection on `::1` and on each IPv4 address
  the machine has on a network; with `ATRIUM_ADDRESS=::1` through `readServeOptions` it
  accepts on `::1` and refuses on `127.0.0.1`; the settings test covers the default, an
  empty value, `0.0.0.0`, and the refusal of `localhost` and `10.0.0`.
  `src/dev.test.ts`: `atrium dev`, already answering on `127.0.0.1`, refuses a
  connection on each of the machine's network addresses (skipped on a machine with
  none). `bin/atrium.test.ts`: `ATRIUM_ADDRESS=everywhere` ends the command with the one
  line and exit 1. `src/runtime.test.ts`: `ATRIUM_ADDRESS` is not in a chamber's
  config. Changed for the new last line and for the address in Node's own message: the
  tests that read `listening on …`, and the port-in-use test (`127.0.0.1:<port>`, where
  it was `:::<port>`).
- That the `atrium dev` test fails without the change was shown by running it with
  `ATRIUM_ADDRESS=0.0.0.0` in the environment, which the test passes on to the command:
  it failed with `actual: 'open'`, `expected: 'ECONNREFUSED'`.
- Not changed: `freePort` in `src/dev.ts` still asks the system for a port free on every
  interface, which is free on the loopback too.
- Docs: `docs/SPEC.md` (the settings table, the paragraph on proxies, the last point of
  `atrium dev`); `README.md` (*Running chambers*).
- Not tried by a test: a machine with no network address, where the two tests show the
  default only against `::1` or are skipped; `ATRIUM_ADDRESS` set to an address on a
  network, which no test can count on a machine having.
- Checked: `pnpm run typecheck` and `pnpm test`, run by the reader named below.

**For the maintainer's box.** In `~/atrium-host`: `pnpm install`, then
`ATRIUM_PORT=9128 pnpm exec atrium dev`. The last line should read `listening on
127.0.0.1 port 9128`, and `http://dentro.localhost:9128/` should open Dentro in the
browser as before. Then, from a phone or another computer on the same Wi-Fi, open
`http://<the Mac's address>:9128/` (the address is in System Settings, Wi-Fi, Details):
it should fail to connect, where before this change it showed `No chamber answers on …`.
Afterwards `pnpm install --force` in `~/dev/Atrium`.

**The reader's findings.** None: all five questions of `docs/reviewer.md` hold, and
boxes 1 to 3 hold in the code path. It ran `pnpm run typecheck` (no errors, exit 0),
`pnpm test` (75 tests, 75 pass, 0 fail, 0 skipped, so the `atrium dev` address test ran
against a real network address) and `compile-record.mjs --check` (no output, exit 0),
and repeated the run with `ATRIUM_ADDRESS=0.0.0.0`, which failed as said above. Its
notes, none a finding: `loopback` is an exported constant used only in `src/serve.ts`;
the spec says `::` is every interface and no test tries `::`; and the command's tests
build their environment from the shell's, so a shell with `ATRIUM_ADDRESS` set fails
them, as one with `ATRIUM_DATA` or `CERT_PATH` set already did.

Reviewed by: a `unities:validator` subagent that had not seen the work, 2026-12-19, carrying out `docs/reviewer.md` against the staged diff and this file: recommendation merge, nothing found

## What was done

The maintainer's check for box 4, on the Mac, reported in the chat on 2026-12-19; the
box ticked from it.

- The steps Claude gave (the record's *For the maintainer's box* above): in
  `~/atrium-host`, `pnpm install`, then `ATRIUM_PORT=9128 pnpm exec atrium dev`; see
  `listening on 127.0.0.1 port 9128`; open Dentro on the Mac at
  `http://dentro.localhost:9128/`; from another device on the same Wi-Fi open
  `http://<the Mac's address>:9128/` and see it fail to connect. Asked how to find the
  Mac's address, the maintainer was given `10.0.0.16`, read from the test run of the
  same day, and `ipconfig getifaddr en0`.
- The report: "It was refused". It answers the box, which is about the other device. It
  does not name the device, the last line of the command, or Dentro opening on the Mac,
  and this record claims none of them.

The change is this file and `docs/PLAN.md`; nothing in the code or the other docs was
touched.

The reader's notes, none a finding: a refused connection does not by itself show that
`atrium dev` was serving Dentro at that moment, since nothing listening would refuse it
too, so the tick rests on the steps having been followed as given; and the report, in
full, was "It was refused, start task 13".

Reviewed by: a `unities:validator` subagent that had not seen the work, 2026-12-19, carrying out `docs/reviewer.md` against the staged diff: recommendation merge, nothing found; `pnpm run typecheck` printed no errors and `pnpm test` printed 75 tests, 75 pass, 0 fail
