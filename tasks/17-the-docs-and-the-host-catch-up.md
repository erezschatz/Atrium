# The docs and the host catch up

## Context

From the review of 2026-12-19 (see `tasks/12-who-can-reach-atrium.md` for how it came
about). Nothing here is in the runtime's code: these are pages that still describe the
repository as it was, and points that were left open inside a decision's prose and so
never arrived as a task.

Pages that are no longer true:

- `README.md`: "Status: nothing runs yet … What exists is the specification, the
  decisions taken at the start and the plan."
- `docs/SPEC.md`, its head: "Nothing runs yet: this file states what is to be built".
  Its stack table: the pnpm row ends "To be proven by task 02", which task 02 proved.
- `docs/SETUP.md`: "Task 01 proves the toolchain on the Mac", and a machines table
  dated 2026-12-09 that does not know the host folder.
- `tasks/10-final-run.md`, in its context: "`atrium dev` in Dentro's checkout", which
  the first decision of task 05 replaced. That task has not started, so its context may
  still be corrected.

Left open with no task:

- Whether the host folder becomes a repository (task 05, "A host points at the checkouts
  the work is done in"). The host's lockfile is the only one that fixes Dentro's
  dependency versions, and `~/atrium-host` is under no version control.
- That same decision says the host's install is the only one a checkout has. Atrium's
  own checkout keeps a lockfile and an install of its own, and the records of tasks 02,
  05 and 06 each end with `pnpm install --force` here to take it back from the host.
  Whether Atrium's tests and type check run on the host's install, as a chamber's do, or
  the host holds a copy of Atrium, has not been decided.
- Where a chamber's CI runs (task 06's record), and whether the server's host uses
  checkouts of its own (task 05, the spec). Both are phase 2's and have no file there.

**Promise** — What the repository says about itself is true today, and nothing I left
open is kept only in the middle of a paragraph.

**Acceptance**

- [x] Claude: `README.md`, the head and stack table of `docs/SPEC.md`, and `docs/SETUP.md` say what runs today; a search of the tree for "nothing runs yet" and "to be proven" finds neither outside task records
- [x] Claude: the context of `tasks/10-final-run.md` says where `atrium dev` is typed as the first decision of task 05 has it
- [x] Claude: whether the host folder is a repository, and which install Atrium's own checkout uses, are each a decision in this file, put to the maintainer first, and `docs/SPEC.md` says the same
- [x] Claude: each of the two phase 2 points is a line under *Not in scope* in `docs/PLAN.md`, by a decision in this file
- [x] Maintainer: on the Mac, after a host's `pnpm install`, `pnpm test` in `~/dev/Atrium` and `pnpm exec atrium dev` in the host each run with no install in between, or with exactly the step `docs/SPEC.md` names

## Decisions

### 2026-12-21 · The host's folder is not a repository

**Decision** — `~/atrium-host` stays a plain folder. Its `pnpm-lock.yaml`, the only file
that fixes the versions of Dentro's dependencies, is kept on the Mac alone; a host made
again resolves them anew. `docs/SPEC.md` (*The host*) says so.
**Rejected** — Making the host a git repository of its own, with its `package.json`,
`pnpm-workspace.yaml` and lockfile committed.
**Why** — The maintainer chose it on 2026-12-21, from the two put to them: "No, stays a
plain folder".

### 2026-12-21 · The host holds a clone of Atrium; chambers stay the checkouts they are written in

**Decision** — The host's `pnpm-workspace.yaml` names a clone of Atrium's repository of
the host's own, not the checkout Atrium is worked on in. The maintainer updates the
clone by pulling, and nothing is pushed from it. A chamber's checkout is still named
itself, as before: the host's install is the only one it has, and its tests and type
check run on it. Atrium's own checkout is no member of the host, so it keeps its own
install and lockfile, and `pnpm install --force` is needed there only once, to take it
back from a host it was a member of.
**Rejected** — Atrium's checkout as a member of the host, like a chamber's, with its
tests and type check run on the host's install. Atrium's checkout as a member keeping
its own install too, taken back with `pnpm install --force` after every host install,
as the records of tasks 02, 05 and 06 did.
**Why** — The maintainer, on 2026-12-21, asked which install Atrium's checkout uses:
"That's a non issue. I'll be cloning atrium, updating as needed, no pushing back." A
clone takes Atrium out of the question: the host's install and the checkout's never meet.
For a chamber nothing changes, and the reasons of D40 stand for it. This replaces D40,
which named "the development checkouts themselves, such as `~/dev/Atrium` and
`~/dev/Dentro`".
Supersedes: D40

### 2026-12-21 · Where a chamber's CI runs, and whether the server's host uses checkouts, are phase 2's

**Decision** — Both are lines under *Not in scope* in `docs/PLAN.md`, and the spec
points there instead of saying "Open".
**Rejected** — A task file for each now. Leaving them in the prose of task 06's record
and the spec.
**Why** — Claude's. Both are about the server or about running a chamber's checks away
from the Mac, which D11 puts after phase 1; task 06 named the first as phase 2's and the
spec the second, but neither reached the plan, which is where what phase 1 leaves out is
listed.
Not in scope: where a chamber's CI runs, since a chamber installs only in a host that also holds Atrium (phase 2).
Not in scope: whether the server's host uses checkouts of its own or copies (phase 2).

### 2026-12-21 · The clone of Atrium is the server's; on the Mac the host names `~/dev/Atrium`

**Decision** — On the Mac the host's `pnpm-workspace.yaml` names the checkouts the work
is done in, Atrium's included, as D40 had it. `~/dev/Atrium` keeps an install and a
lockfile of its own for its tests and type check; after a host's install, `pnpm install
--force` there takes it back, and the host's `pnpm install` comes before the host is
started again. On the server, Atrium is a clone of its repository, updated by pulling,
with nothing pushed from it and no install but the host's; how that host holds its
chambers stays under *Not in scope* (D70).
**Rejected** — A clone of Atrium in the Mac's host (D69), which read the maintainer's
answer as being about the Mac.
**Why** — The maintainer, on 2026-12-21, on reading the run handed over for D69: "From
the top, I clone atrium on the server … Why do I need a second install? We've been
doing this gimmick locally because ~/dev/Atrium is a live development repo, but who
cares what happens in a remote installation?" Asked whether the clone was the server's
and the Mac was to stay as it is: "Yes, the clone is the server's; fix the record". The
two installs meeting is the Mac's alone, and the maintainer takes its one step there.
Supersedes: D69

## What was done

2026-12-21. The pages say what runs today, and the points left open in prose are
decided or in the plan.

- `README.md`: the status says what runs (the runtime, its API, `atrium dev`, Dentro),
  what comes next, and why Atrium answers this machine only until the login; the
  paragraph on writing a chamber says Atrium is a clone in the host.
- `docs/SPEC.md`: its head says it is kept true and how what is not yet built is
  marked; the pnpm row of the stack table says task 02 proved it. *The host* says that
  Atrium is a clone of the host's own and that the host's folder is not a repository,
  with the example tree changed to match; the point found in task 02 about a checkout's
  one install and *Developing a chamber* say the same, and each phase 2 point now names
  the plan.
- `docs/SETUP.md`: the machines table, dated 2026-12-21, knows the host folder and the
  clone to come; the paragraph on task 01 says what it ran on the Mac.
- `docs/deno-app-to-chamber.md`: its first step points the host at a clone of Atrium
  and at the app's checkout.
- `tasks/10-final-run.md`, its context: `atrium dev` in the host's folder, with Dentro's
  checkout among its members, as task 05's first decision has it. That task has no
  record yet.
- Three decisions above; the second supersedes D40, the third puts two lines under
  *Not in scope*.

Checked: a search of the tree for "nothing runs yet" and "to be proven", case ignored,
outside `node_modules` and `.git`, finds both only in this task file. `pnpm run record`
compiled the two *Not in scope* lines into `docs/PLAN.md`. No source changed.

Not done here: the clone itself. `~/atrium-host/pnpm-workspace.yaml` still names
`../dev/Atrium`; making the clone and pointing the host at it is the maintainer's, and
the last box below is checked after it.

The last box is the maintainer's: on the Mac, clone Atrium where the host is to hold it
(the spec's example has `~/atrium-host/atrium`), change `../dev/Atrium` in
`~/atrium-host/pnpm-workspace.yaml` to that folder, and run `pnpm install` in the host.
Then `pnpm install --force` once in `~/dev/Atrium`, the step `docs/SPEC.md` names for a
checkout taken back from a host. After that, `pnpm test` in `~/dev/Atrium` and `pnpm
exec atrium dev` in the host should each run with no further install, in either order
and again after a second host `pnpm install`: the tests pass, and `atrium dev` prints
`mounted dentro from <Dentro's checkout> at http://dentro.localhost:<port>/`.

Reviewed by: a `unities:validator` subagent that had not seen the work, 2026-12-21, reading the staged scene: boxes 1 to 4 hold, the last box handed over with what to do and what should be seen, nothing unasked; it sent the change back with one finding, the review below

## Review · 2026-12-21

### The CI point in the spec does not name the plan

**Found** — `docs/SPEC.md`, *Developing a chamber*: "Where a chamber's CI runs, since a
chamber installs only in a host, is phase 2's." does not point at `docs/PLAN.md`, so the
record's "each phase 2 point now names the plan" and the decision's "the spec points
there" are untrue of it; the other phase 2 point, in *The host*, does. The line is also
left unwrapped.

**Done when**

- [x] `docs/SPEC.md`, *Developing a chamber*, the CI point → names `docs/PLAN.md`, *Not in scope*, as the point in *The host* does
- [x] `docs/SPEC.md`, *The host*, the point on the server's host using checkouts → unchanged, still naming `docs/PLAN.md`, *Not in scope*
- [x] The record's "each phase 2 point now names the plan" → true of both points in the spec

**Not asked** — No new decision, and no change to the PLAN lines or to the decision's wording.

## What was done

2026-12-21. The answer to the review above.

- `docs/SPEC.md`, *Developing a chamber*: the CI sentence now ends `(docs/PLAN.md, *Not
  in scope*)` and is moved to follow the sentence on a chamber's one install, which it
  follows from, and to come before the sentence on the types of the runtime API; the
  paragraph is wrapped to the page's width. *The host* is not touched.

Checked: `grep -n "Not in scope" docs/SPEC.md` finds, besides the head and the list of
what is not phase 1, the two phase 2 points, one in *The host* and one in *Developing a
chamber*, each naming `docs/PLAN.md`. No other page changed.

Reviewed by: a second `unities:validator` subagent that had not seen the work, 2026-12-21, reading the staged scene with the fix: all three lines of the review hold, the fix kept to its *Not asked*, boxes 1 to 4 hold and the last is handed over; it sent the change back with one finding on this section's wording, the review below, since corrected in place

## Review · 2026-12-21 · the fix

### The fix's record says the CI sentence ends the paragraph; it does not

**Found** — The second `## What was done` said the CI sentence "is moved to the end of
the paragraph"; in `docs/SPEC.md` it is followed by the sentence on the types of the
runtime API. The spec is right; the record's wording is not.

**Done when**

- [x] The fix's `## What was done`, where it says where the CI sentence now sits → matches `docs/SPEC.md` as staged (after the sentence on a chamber's one install, before the sentence on the types of the runtime API)
- [x] The rest of that section (the `(docs/PLAN.md, *Not in scope*)` ending, the wrapping, *The host* untouched, the Checked line) → unchanged, and still true

**Not asked** — No change to `docs/SPEC.md` or to any decision. The sentence is not moved to fit the record.

## What was done

2026-12-21. The answer to the review of the fix.

- `tasks/17-the-docs-and-the-host-catch-up.md`: in the section above that answers the
  first review, the sentence on where the CI sentence sits now says it follows the
  sentence on a chamber's one install and comes before the one on the types of the
  runtime API. That section was not yet committed, so it was corrected in place.
  Nothing else in it, and no other file, changed.

Reviewed by: a third `unities:validator` subagent that had not seen the work, 2026-12-21, reading the staged scene with both fixes: no findings; both lines of the second review and all three of the first hold, the last section changed nothing its *Not asked* names, acceptance boxes 1 to 4 hold and the last is handed over with what to do and what should be seen; commit

## What was done

2026-12-21. The clone of Atrium put on the server, where the maintainer meant it, and
the pages put back to the Mac's arrangement (the decision "The clone of Atrium is the
server's; on the Mac the host names `~/dev/Atrium`", which supersedes D69).

- `docs/SPEC.md`, *The host*: the example tree names `../dev/Atrium` again and has no
  clone; the paragraph after it says that on the Mac the host names the checkouts,
  Atrium's included, and that on the server Atrium is to be a clone updated by pulling,
  with how that host holds its chambers left to phase 2. The sentence that the host's
  folder is not a repository is kept. The point found in task 02 says again that
  `~/dev/Atrium` is taken back with `pnpm install --force` after a host's install, and
  the host's `pnpm install` run before it starts again, a cost of the Mac's alone.
  *Developing a chamber* no longer names a clone; its CI sentence, naming the plan, is
  kept.
- `README.md`: the sentence on Atrium as a clone in the host is taken out; the status
  paragraph is kept.
- `docs/SETUP.md`: the machines table says the host names `~/dev/Atrium` and
  `~/dev/Dentro`.
- `docs/deno-app-to-chamber.md`: its first step is as it was before this task.

Checked: a search of `README.md`, `docs/` and `CLAUDE.md` for "clone", case ignored,
finds the server's sentence in `docs/SPEC.md`, the decisions compiled into
`docs/DECISIONS.md`, and a Mandy clone in `docs/DENO-ATRIUM.md` that has nothing to do
with this; nothing else. No source changed.

The hand-over of the last box in this task's first record (make a clone, repoint the
host) no longer applies. The box is the maintainer's, run on the Mac as it is today: in
`~/atrium-host`, `pnpm install`; then in `~/dev/Atrium`, `pnpm install --force` and
`pnpm test`, which should pass; then in `~/atrium-host`, `pnpm install` again and `pnpm
exec atrium dev`, which should print `mounted dentro from <Dentro's checkout> at
http://dentro.localhost:<port>/`. Those two installs are the step `docs/SPEC.md` names;
any other install needed on the way fails the box.

Reviewed by: a `unities:validator` subagent that had not seen the work, 2026-12-21, reading the staged correction: no findings; the pages say what the new decision says and none describes a clone in the Mac's host, boxes 1 to 4 and both reviews still hold, the last box handed over with exactly the two installs the spec names; commit

## What was done

The maintainer's check for the last box, on the Mac, reported in the chat on 2026-12-21
in two runs; the box ticked from both.

- The steps Claude gave, after the correction above: in `~/atrium-host`, `pnpm
  install`; in `~/dev/Atrium`, `pnpm install --force`, then `pnpm test`; in
  `~/atrium-host`, `pnpm install` again, then `pnpm exec atrium dev`.
- The first run, its terminal pasted whole: each host `pnpm install` printed "Already up
  to date"; `pnpm install --force` printed "Packages: +4 (100% reused)" and ran the
  `prepare` script; `pnpm test` ran with no other install, 103 tests, 97 pass, 6 fail;
  `pnpm exec atrium dev` printed `mounted dentro from /Users/<name>/dev/Dentro at
  http://dentro.localhost:52755/` and `listening on 127.0.0.1 port 52755`. The six
  failures were the tests of task 14 that read a stack, failing because colour was on in
  that terminal; they are task 18's, and the maintainer chose to have them fixed and the
  run made again before this box was ticked.
- The second run, after task 18's commit `96f8471`: asked "Did you re-run the three
  steps after the fix?", the maintainer answered "Yes, all passed".
- What this record claims: the two runs together show the box. The installs were the
  two the spec names and no other, `pnpm test` ran on them and, after task 18, passed,
  and `atrium dev` mounted Dentro. The second run's output was not pasted: its counts
  and its `mounted` line are the maintainer's "all passed", not seen here.

The change is this file, task 18's and `docs/PLAN.md`; nothing in the code or the
other docs was touched.

Reviewed by: a `unities:validator` subagent that had not seen the work, 2026-12-21: the last box holds on what this record says was run, the steps are the hand-over before it and the installs the ones `docs/SPEC.md` names; it sent the record back with one finding, the review below, since corrected in place

## Review · 2026-12-21 · the maintainer's check

### Task 17's new record writes the maintainer's home-folder path in full

**Found** — The first-run bullet above quoted the `mounted` line with the maintainer's
home folder written out, where task 11's first decision has a home-folder path in quoted
output written `/Users/<name>/…`.

**Done when**

- [x] Task 17's first-run bullet, the quoted `mounted` line → reads `mounted dentro from /Users/<name>/dev/Dentro at http://dentro.localhost:52755/`
- [x] The quoted `listening on 127.0.0.1 port 52755` line, the counts (103, 97, 6) and the other quotes in that bullet → unchanged
- [x] A lower-case search of the tree for the name → finds it only inside the GitHub account name, as task 11's check has it

**Not asked** — No change to any decision, to task 11, or to what `bin/atrium.ts` prints.

## What was done

2026-12-21. The answer to the review above: in the section before it, not yet
committed, the quoted `mounted` line now shows the home folder as `/Users/<name>`.
Nothing else in that section changed. A case-insensitive search of the tree for the
name finds it only in the GitHub account name and in the places task 11's first decision
keeps it.

Reviewed by: a second `unities:validator` subagent that had not seen the work, 2026-12-21, reading the staged scene with this fix: all three lines of the review above hold, and the box in task 18 too; it sent the change back with one finding on this section's list of kept places, the review below, since corrected in place

## Review · 2026-12-21 · the answer

### Task 17's answer lists only two of task 11's kept places

**Found** — The section above named `LICENSE` and D3's title as the kept places the
search finds; the copyright lines of the four planted Unities scripts are kept by the
same decision and found by the same search.

**Done when**

- [x] That section's sentence on the search → names every kept place a case-insensitive search finds, or refers to task 11's first decision without a partial list
- [x] The rest of that section (the `/Users/<name>` correction, "Nothing else in that section changed", the lower-case result) → unchanged, and still true

**Not asked** — No change to any decision, to task 11, to the scripts' copyright lines, or to the first-run bullet.

## What was done

2026-12-21. The answer to the review above: the sentence on the search now refers to
task 11's first decision for the kept places instead of listing two of them. Nothing
else changed.

Reviewed by: a third `unities:validator` subagent that had not seen the work, 2026-12-21, reading the staged scene with this fix: no findings; both lines of the review above and every line of the two earlier items hold, both boxes of the maintainer's check hold on what the records say was run and quoted; commit
