# An app comes back whole from a USB stick

## Context

From the reading of task 19, 2026-12-26, on disk images. ExFAT and FAT have no place for a
file's tags and other attributes, so macOS keeps those of `x` in a file `._x` beside it.
When Domo copies a folder from such a disk back to the Mac, `/bin/cp -a` copies many of
the `._x` files as files of their own (9 for one app, 571 for another). No content is
lost, but an app that made the trip no longer passes `codesign --verify --deep`: "a
sealed resource is missing or invalid", and macOS may refuse to start it. The copy on the
stick passes, and `ditto` from the same stick gave one that passes. It was so before task
19, which only lets more apps reach a stick.

Not asked: removing `._` files from the stick or from an original.

**Promise** — An app or a folder I bring back from a USB stick is as it was.

**Acceptance**

- [x] Claude: an app is copied by Domo to an ExFAT and to a FAT disk image and back, and `codesign --verify --deep` passes on it as on the original
- [x] Claude: a test shows a folder with tagged files making the same trip, with its tags there and no `._x` beside its `x`
- [x] Claude: a test shows a `._x` with no `x` beside it still copied

## Decisions

### 2026-12-26 · Domo takes the side files out of the copy, where they are leftovers

**Decision** — After `cp`, a `._x` is removed from a copied folder when `x` is beside it, it
begins as macOS begins such a file, and the disk it came from keeps attributes that way
while the one it went to does not. Which disk does is asked of a side file itself: macOS
refuses to tell the attributes of a `._` file where it uses such files for others'.
**Rejected** — `ditto` in place of `cp`: it leaves out every `._` file, a person's own
`._x` with nothing beside it too, and says nothing. Removing every `._x` that has an `x`:
on a stick that takes the tags off `x`, and on the Mac's own disk it is a file like any
other. A list of the kinds of disk. Writing a file to find out, which a read-only disk
does not allow.
**Why** — Claude's. `cp` has by then given `x` what was in its `._x`; where macOS cannot read
a `._x`, `cp` refuses the copy, so nothing unread is removed.

## What was done

2026-12-26. A folder or an app comes back from a USB stick as it was.

- `domo/side-files.ts`, new: `removeSideFiles`. `domo/files.ts` calls it on a copy before
  the copy is put in place, so on a move to another disk too. A folder keeps its date and
  mode when side files are taken out of it.
- `domo/other-disk.test.ts`: a folder with tags on files and on a folder goes to an ExFAT
  and a FAT image and back, by copy and by move, with its tags, dates and names as
  before; a `._alone` with nothing beside it is still copied; from one stick to another
  the tags stay; and on the Mac's own disk a side file someone left is copied.
- `docs/SPEC.md`, *Domo*, and the table of `domo/README.md` say so.

Checked by Claude: `pnpm run typecheck` printed no errors; 165 tests, 165 pass, 0 fail.
By hand, with Domo's own copy: an app from `/Applications`, with no side files, had 923 of
them on an ExFAT and on a FAT image and none when back, and `codesign --verify --deep`
exited 0 on the original, on the stick and on the one brought back from each. A `._x`
that macOS cannot read, beside an `x`, is refused by `cp` on the way back, before this
change as after it. Not tried: a real USB stick, and a network disk.

Reviewed by: a `unities:validator` subagent that had not seen the work, 2026-12-26: one finding, the review below; no case found in which something is removed that a person would miss, by its own runs with three apps, resource forks, damaged side files and a read-only stick; the three acceptance boxes hold

## Review · 2026-12-26

### A locked `._x` on the stick makes the whole copy refused

**Found** — `domo/side-files.ts`, `removeFrom`: `cp -a` gives the copied `._x` the lock its
original has, macOS refuses to remove it, and the whole copy is thrown away. Before this
task it was copied, the `._x` left in. It takes something that locks every file on the
stick, such as `chflags -R`; locking `x` alone does not lock its `._x`.

**Done when**

- [x] a folder on an ExFAT or FAT disk whose `._x` is locked and whose `x` is not, copied to the Mac → arrives, `x` with its tags, no `._x`
- [x] the same folder moved to the Mac → arrives the same way; the original is removed no less often than at HEAD, and where part of it stays, that is said (the rest is task 22)
- [x] a folder there in which `x` and `._x` are both locked, copied to the Mac → arrives, `x` with its tags and still locked, no `._x`
- [x] a folder there in which only `x` is locked, copied to the Mac → arrives as now, `x` still locked, no `._x`
- [x] in each case the files on the stick → keep their locks when copied

**Not asked** — Unlocking anything on the stick or in an original; taking the lock off `x`
in the copy; making a move remove a locked original (refused before this task too).

## What was done

2026-12-26. The answer to the review.

- `domo/side-files.ts`: a side file in the copy that will not be removed is unlocked, in
  the copy alone, and removed.
- `domo/other-disk.test.ts`: on ExFAT and FAT, a side file locked, its file locked, and
  both, copied to the Mac; and the same files moved, only the one side file locked.
- `tasks/22-the-original-after-a-move-off-a-stick.md`: the reader also met an original that
  a move leaves on the stick. Claude found the same with a locked side file: of eight
  moves of a folder with one such file from ExFAT seven left nothing at `185a428` and
  eight with this change, and of eight with three files three and two. It is chance, in
  code this task does not touch.

Checked by Claude: `pnpm run typecheck` printed no errors; 165 tests, 165 pass, 0 fail.

Reviewed by: a second `unities:validator` subagent that had not seen the work, 2026-12-26: no fault in the code, and no case found in which something a person would miss is removed, or a copy refused that was not before; four of the five boxes above hold and are ticked on its reading, the acceptance boxes hold; two findings of wording, the review below

## Review · 2026-12-26 · the answer

### The second review box says something the program does not do, before this task or after

**Found** — The box on a move said "and the original is removed, as at HEAD". All of 40 moves
arrived whole, tagged and without a `._x`; whether the original went whole was chance
before this change and is after it (of 10 moves each, before and after: ExFAT with one
file 5 and 5, with three 0 and 0; FAT with one 10 and 10, with three 2 and 1), and each
time that it did not, Domo said so.

**Done when**

- [x] a reader of the box → learns that the folder arrives whole without its `._x`, that the original is removed no less often than at HEAD, and that the rest is task 22
- [x] a move that leaves part of the original → still says so, with everything arrived

**Not asked** — A change to how `moveInto` removes the original; that is task 22.

### Task 22 says `/bin/rm -rf` removes a folder that it does not remove

**Found** — `tasks/22-the-original-after-a-move-off-a-stick.md`, case 1: on an ExFAT image it
failed 20 times of 20 with "Directory not empty". `rm -f` on the file's NFC path removed it.

**Done when**

- [x] a reader of case 1 → is not told that `/bin/rm -rf` removes such a folder, or is told under which conditions it did and that it failed in this reading
- [x] the rest of the task (NFC on ExFAT, not FAT, not NFD, the locked side file, older than task 21, nothing lost) → stays as it is

**Not asked** — Solving task 22 now.

## What was done

2026-12-26. The answer to the review above, in words only: the box on a move, reworded as
that review has it; case 1 of task 22; and, in the section before it, which of the locked
files the test moves. No code changed.

Reviewed by: a third `unities:validator` subagent that had not seen the work, 2026-12-26: no findings; the five boxes still open above hold, by its own moves on ExFAT and FAT images before and after the change, and are ticked on its reading; the acceptance boxes hold
