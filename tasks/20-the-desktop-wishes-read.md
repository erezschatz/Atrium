# The desktop wishes, read against Domo

## Context

Brought by the maintainer on 2026-12-25, in the chat. The maintainer keeps a "Desktop
wishes" document outside this repository: what is wanted from the Linux desktop beyond
what Deno Atrium's Domo did. Its rule is that the list is read once before Domo is
rebuilt, only so that the rebuild closes no door. That was not done before task 08. It
was done on 2026-12-25, against commit `bbb2747`. The result: nothing built has to
change now, and three things are to be recorded.

1. D83, "Domo does something only when its own page asks", stands. It is the decision
   known to come up again, because two wishes run into it: Domo shown inside another page
   of the desktop, which `frame-ancestors 'none'` refuses; and another app handing Domo
   something, for example a torrent web UI asking Domo to show a folder, which runs into
   the check of `Origin`. That check is on requests that are not a `GET`.
2. A name: Domo is the file manager, and the launcher and the page the desktop starts
   from will be a separate part, Lar.
3. D86, "Domo changes one thing on the disk at a time": one wish is moving files to and
   from a slow network folder (sshfs). The cost D86 names, a disk that never answers
   holding up every other change, is to be looked at when Domo first runs on the Linux
   desktop, in phase 2.

Not asked: Lar itself, any change to D83 or D86, any change to Domo's code.

**Promise** — The rebuild of Domo closes no door on what I want from my desktop.

**Acceptance**

- [x] Claude: `docs/PLAN.md`, compiled, names Lar, the two wishes that run into D83, and the slow disk of D86 under *Not in scope*
- [x] Claude: the entries of D83 and D86 and everything under `domo/` are as they were at `bbb2747`

## Decisions

### 2026-12-25 · Domo is the file manager; the launcher and the start page will be Lar

**Decision** — *Domo* names the file manager. The launcher, and the page the desktop
starts from, will be a separate part named *Lar*, which is not designed, not built, and
no work for now. Today's Domo keeps the launcher, the list of chambers and the bare
domain, as parity with Deno Atrium.
**Rejected** — Renaming or splitting anything now.
**Why** — The maintainer decided it on 2026-12-25, on reading the desktop wishes against
what task 08 built.
Not in scope: Lar, the launcher and the desktop's start page as a part of its own; until then Domo carries the launcher.

### 2026-12-25 · D83 and D86 stand, and are known to come up again

**Decision** — Neither changes now. D83 is looked at again when Domo is to be shown inside
another page, or to take something from another app. The cost of D86 is looked at when
Domo first runs on the Linux desktop.
**Rejected** — Changing either now, for wishes that are no work yet.
**Why** — The maintainer's, on 2026-12-25: the wishes were read so that the rebuild closes
no door, and nothing built has to change for them now.
Not in scope: showing Domo inside another page of the desktop, and another app handing Domo something; both run into D83.
Not in scope: what a slow or silent network folder (sshfs) does to Domo's other changes, D86's cost; looked at when Domo first runs on the Linux desktop (phase 2).

## What was done

2026-12-25. The record only; no source changes.

- This file: what was found, and the two decisions.
- `docs/SPEC.md`, *Scope*: Lar among what is not phase 1.
- `tasks/08-domo.md`: a line at the end of its *Context*, which the maintainer asked for
  in the chat before bringing this, saying that the wishes were read and pointing here.

Checked by Claude: `git diff bbb2747 -- domo src bin` is empty, and the compiled entries
of D83 and D86 are unchanged. The wishes document is outside the repository and was not
read by Claude: what it says is the maintainer's account.

Reviewed by: a `unities:validator` subagent that had not seen the work, 2026-12-25: two findings of wording, the review below; both acceptance boxes hold

## Review · 2026-12-25

### Task 08 says D83 is to be revisited for Lar; task 20 and D91 give other occasions

**Found** — `tasks/08-domo.md`, the line added to its *Context*: D83 "is the decision to
revisit for Lar", where this file ties D83 to two wishes about Domo, and Lar is a separate
part. The record above does not say that the line names D83.

**Done when**

- [x] The line in task 08 and D91 are read together → they give the same occasion for looking at D83 again, or task 20 says how Lar comes into it
- [x] The `## What was done` on task 08 is read → it says that the line names D83 as the decision to revisit
- [x] The rest of task 08, and D83 itself, are read → as at `bbb2747`

**Not asked** — Any change to D83; designing Lar; dropping the line the maintainer asked for.

### "Which the check of `Origin` refuses" says more than the check does

**Found** — This file, *Context*, item 1: the check is only on requests to the API that are
not a `GET`, and a link that opens Domo is one. That a link cannot show a folder today is
for another reason: the page reads no folder from its address.

**Done when**

- [x] Item 1 is read → it says the check refuses another app's requests that are not a `GET`, or it keeps to the maintainer's words, that the wish runs into the check
- [x] The part on `frame-ancestors 'none'` is read → as now
- [x] The *Not in scope* line "both run into D83" is read → it may stay

**Not asked** — A way to open Domo at a folder; any change to the check, to D83 or to Domo's code.

## What was done

2026-12-25. The answer to the review, in words only.

- `tasks/08-domo.md`: the line names D83 as the decision known to come up again, as the
  maintainer's fuller account has it, and leaves the occasions to this file. The
  maintainer's first wording was "the decision to revisit for Lar".
- This file, *Context*, item 1: the second wish runs into the check of `Origin`, and what
  the check is on.

Reviewed by: a second `unities:validator` subagent that had not seen the work, 2026-12-25: no findings; the six boxes of the review hold, and are ticked on its reading; both acceptance boxes hold
