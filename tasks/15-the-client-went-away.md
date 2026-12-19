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

- [ ] Claude: a test shows a chamber's `request.signal` aborted when the client closes the connection before the answer is complete, and not aborted for a request answered in full
- [ ] Claude: a test shows a client leaving mid-response logged in one line without a stack, and a chamber's body stream that fails on its own still logged with its error
- [ ] Claude: the body tests of task 03 (`src/serve.test.ts`, from "a large body the chamber never reads" on) pass unchanged
- [ ] Claude: `docs/SPEC.md` says when `request.signal` aborts
