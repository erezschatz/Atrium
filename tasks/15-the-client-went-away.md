# The client went away

## Context

From the review of 2026-12-19 (see `tasks/12-who-can-reach-atrium.md` for how it came
about).

Found, two things about a client that leaves before its answer is complete:

- `toRequest` in `src/http.ts` gives the `Request` no signal. A fixture chamber that
  listened for `abort` on `request.signal` while it worked was never told that the
  client had closed the connection. `Deno.serve` aborted that signal, so a chamber
  ported from Deno that relies on it keeps working for nobody. The spec does not mention
  the signal.
- Each time it happens Atrium logs `response to … broke off` with a full stack trace
  (seen for `ERR_STREAM_PREMATURE_CLOSE` and `ERR_STREAM_UNABLE_TO_PIPE`). A closed tab
  or a reload mid-page is an ordinary event, and the same line is the only report of a
  chamber's body stream that broke on its own.

**Promise** — My app can tell that whoever asked has gone, and Atrium's log shows me
faults, not every closed tab.

**Acceptance**

- [x] Claude: a test shows a chamber's `request.signal` aborted when the client closes the connection before the answer is complete, and not aborted for a request answered in full
- [x] Claude: a test shows a client leaving mid-response logged in one line without a stack, and a chamber's body stream that fails on its own still logged with its error
- [x] Claude: the body tests of task 03 (`src/serve.test.ts`, from "a large body the chamber never reads" on) pass unchanged
- [x] Claude: `docs/SPEC.md` says when `request.signal` aborts

## Decisions

### 2026-12-21 · `request.signal` aborts when the connection closes before the whole answer has gone out

**Decision** — `toRequest` gives each `Request` a signal of its own and aborts it when
Node says the response's connection has closed while the response is not finished. That
is the client leaving while the chamber is still working or part-way through the
response, and also the two closings that are Atrium's: a stop that cuts the connection
after `ATRIUM_STOP_WAIT`, and the close after a chamber's own body stream has failed.
After a whole answer the signal never aborts.
**Rejected** — Aborting only where the client closed the connection, leaving out
Atrium's own two closings. Aborting at the end of every request, answered or not.
**Why** — Claude's. What a chamber uses the signal for is to stop working for nobody,
and in all three cases nobody is left to answer; a chamber told of the client's leaving
but not of the stop's cut would go on working into its own `stop`. A signal that also
aborts after a whole answer would make every listener ask which of the two it was, and
the acceptance asks that it does not.

### 2026-12-21 · Which end failed first says whether the client left or the chamber's stream broke

**Decision** — `sendResponse` now answers whether the whole response went out. It
watches both ends of the copy: if the connection closes, unfinished, before the
chamber's body stream has failed, it answers no, and `src/serve.ts` logs one line,
`response to <method> <hostname><path> not completed: the connection closed first`, on
stderr with no error. If the body stream fails first, it throws that error as before,
and the line `response to … broke off` with the error is unchanged. A response whose
connection has already closed when the chamber answers has its body cancelled and is
logged the same one line.
**Rejected** — Telling them apart by the error's code (`ERR_STREAM_PREMATURE_CLOSE`,
`ERR_STREAM_UNABLE_TO_PIPE`, `ECONNRESET`). Not logging a closed connection at all.
Replacing `pipeline` with a copy loop of Atrium's own that knows which side it was on.
**Why** — Claude's. When one end fails Node closes the other, so both cases end in an
error about a closed stream, and a chamber whose stream passes on an upstream's failure
can carry the very same codes; the order of the two events is the one thing that differs
(the tests show both orders). The line is kept because the acceptance asks for one, and
because a stop's cut and a chamber answering nobody are worth a line; it says "the
connection closed" and not "the client went away", since a stop's cut ends the same way.
`pipeline` has been through the two reviews of task 03 and the body tests rest on it.

### 2026-12-21 · The new tests are in `src/http.test.ts`

**Decision** — The four tests of this task are a new file, `src/http.test.ts`, with a
fixture host of its own; they reach `src/http.ts` through the server, as the tests in
`src/serve.test.ts` do.
**Rejected** — Adding them to `src/serve.test.ts`.
**Why** — Claude's. That file is 459 lines, past the 400 at which a file is split, and
what the tests are about, the signal and which end failed, is in `src/http.ts`. The one
line they also check is printed by `src/serve.ts`; moving the body tests of task 03 out
of `src/serve.test.ts` to join them was not done, because the acceptance asks that they
pass unchanged.

### 2026-12-21 · A chamber that throws what its aborted signal gave it has not failed

**Decision** — When a chamber's `fetch` throws, and its request's signal is aborted, and
what was thrown is that signal's own reason (the same object), `src/serve.ts` does not
log `chamber <name> failed on …`. The one line for the closed connection follows as for
any other. Everything else a chamber throws, before or after its client has gone, is
logged as its failure as before.
**Rejected** — Leaving it as a failed `fetch` and saying so in the spec. Taking any
error thrown after the abort for the chamber heeding it. Going by the error's name,
`AbortError`.
**Why** — Claude's, in answer to the review of 2026-12-21 below. The signal exists so
that a chamber can stop, and throwing its reason is how `throwIfAborted()` and a `fetch`
handed the signal stop; a stack per closed tab for exactly those chambers is what the
task's promise is against. Only the signal's own reason is taken, because an error of
the chamber's own that happens to come after the client left is still a fault to see,
and an `AbortError` by name can come from a signal of the chamber's own, such as a
timeout on an upstream, which is its failure.

## What was done

2026-12-21. A chamber is told when whoever asked has gone, and a closed tab is one line
in the log.

- `src/http.ts`: `toRequest` gives the `Request` a signal and aborts it when the
  response's connection closes unfinished. `sendResponse` returns whether the whole
  answer went out: false when the connection had closed before the chamber answered
  (the body is then cancelled) or closed, unfinished, before the body stream failed; it
  throws, as before, when the body stream fails first.
- `src/serve.ts`: a response not completed is logged in one line with no error; the
  `broke off` line with the error is now only for a chamber's body stream that failed.
- `docs/SPEC.md`: a paragraph under *Listening* on when `request.signal` aborts and what
  is logged.

Checked by `src/http.test.ts` (new, four tests, in-process against a fixture chamber,
with `console.error` recorded). A client that closes while the chamber is still working:
the signal aborts, the chamber's late answer has its body cancelled, and the log is
exactly the one line, one string and no error. A client that leaves part-way through a
response that never ends: the same. Requests answered in full, a `GET` and a `POST` with
`Connection: close` and a `GET` on a connection kept open and then closed by the client:
the signal is not aborted 150 ms after the connection has closed, and nothing is logged.
A body stream that fails on its own after its first piece: one `broke off` line carrying
the chamber's error, with its message and a stack. `src/serve.test.ts` is not in the
diff, and its body tests, from "a large body the chamber never reads" on, pass.

Not tested: the signal aborting when a stop cuts a connection, and when Atrium closes
one after a chamber's stream has failed; both follow from the same `close` and were
read, not run. In the full run the log of two older tests now shows the one line where
it showed a stack (`lingering.test.local/forever`, cut by a stop, and
`reader.test.local/save`, a client gone mid-body); neither test asserts on the log.

`pnpm run typecheck` printed no errors. `pnpm test` printed 96 tests, 96 pass, 0 fail.

Reviewed by: a `unities:validator` subagent that had not seen the work, 2026-12-21: boxes 1 to 4 hold, `pnpm test` 96 pass and 0 fail, the type check without errors; it ran the two cases named above as read and not run, and found both to hold; it sent the change back with one finding, the review below

## Review · 2026-12-21

By the first reader, on the scene as first staged.

### A chamber that heeds the signal by throwing is logged as a fault, with a stack

**Found** — `src/serve.ts`, the `catch` around the chamber's `fetch`. When the client
leaves while the chamber is still working and the chamber stops by throwing, the
rejection is caught as a failure of `fetch`. Throwing is what
`request.signal.throwIfAborted()` does, and what `fetch(upstream, { signal:
request.signal })` does when it rejects. The reader ran both forms; each logged two
lines for one closed tab: `chamber probe failed on GET probe.test.local/throws` with the
`AbortError` and its full stack, then `response to GET probe.test.local/throws not
completed: the connection closed first`. So the chambers the signal was added for, those
ported from Deno that pass it on, get a stack in the log per closed tab, against the
promise and against the spec's "logged in one line with no stack". The tests did not
reach this: the `/slow` fixture resolves on abort and returns a `Response`.

**Done when**

- [x] The client closes while the chamber is still working, and the chamber's `fetch` then rejects with its `request.signal`'s abort reason (`throwIfAborted()`, or a `fetch` given the signal) → the log has the one line `response to <method> <hostname><path> not completed: the connection closed first`, and no line with an error or a stack
- [x] A stop cuts the connection of a chamber still working, and its `fetch` then rejects with the abort reason → the same: no `chamber <name> failed on …` line with a stack
- [x] A chamber's `fetch` throws an error of its own while the client is still connected → `chamber <name> failed on …` with the error and a 500, as now
- [x] A chamber's `fetch` throws an error of its own, not the abort reason, after the client has gone → `chamber <name> failed on …` with the error, as now, then the one line
- [x] The client leaves while the chamber works and the chamber resolves with a `Response` → the one line and its body cancelled, as now
- [x] The client leaves mid-response and the chamber errors its own body stream on `abort` → the one line with no stack, as now
- [x] A chamber's body stream fails on its own → `response to … broke off` with its error, as now

**Not asked** — Hiding any error a chamber throws that is not its signal's abort, or any
failure while the connection is open. A change to what the signal aborts for, to the
wording of the one line, or to the 500 for a connected client.

## What was done

2026-12-21. The answer to the review above.

- `src/serve.ts`: the `catch` around a chamber's `fetch` no longer logs `chamber <name>
  failed on …` when the request's signal is aborted and the error is that signal's own
  reason (the decision "A chamber that throws what its aborted signal gave it has not
  failed"). The answer it then prepares goes nowhere, and the one line follows.
- `docs/SPEC.md`: two sentences at the end of the signal's paragraph saying so.
- `src/http.test.ts`: five more tests, nine in all. The fixture chamber gained three
  paths that wait for the abort and then throw: the signal's reason by
  `throwIfAborted()`, a `fetch` of its own handed the signal (to a server of the test's
  that never answers), and an error of its own.

Line by line: the first by two tests, one for each form, whose log is exactly the one
line. The second by a test that starts a second Atrium with a stop limit of 100 ms and
closes it while the chamber works: the signal aborts, and the log is exactly the cut
line and the one line. The third by a test with the client still there: a 500 and the
`failed on` line. The fourth by a test whose log is the `failed on` line with the
chamber's error, then the one line. The fifth and the seventh by the first record's
tests, unchanged. The sixth has no test here; the first reader ran it and found it to
hold before this fix, and the fix does not touch the sending of a response.

`pnpm run typecheck` printed no errors. `pnpm test` printed 101 tests, 101 pass, 0 fail.

Reviewed by: a second `unities:validator` subagent that had not seen the work, 2026-12-21, reading the staged scene with the fix: no findings, all seven lines of the review hold (the sixth by its own run of the case, with the client leaving and with a stop's cut), the fix did nothing the item's *Not asked* names, boxes 1 to 4 hold, the spec's paragraph true of the program, recommendation merge; it ran `pnpm test` (101 tests, 101 pass, 0 fail) and `pnpm run typecheck` (no errors)
