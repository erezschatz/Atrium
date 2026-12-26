# Every Mac file can go to a USB stick

## Context

From the fourth reading of task 08, 2026-12-24, on real disk images; the maintainer ruled
that Domo is accepted without it and that it is a task of its own.

`copyWhole` in `domo/files.ts` copies with `/bin/cp -a`, which also sets the original's
file flags on the copy. ExFAT and FAT, the usual formats of a USB stick, take `hidden`
and `uchg` but not the tracked flag (0x40, `UF_TRACKED`), `compressed`, `nodump` or
`opaque`. `cp` then exits 1, and Domo refuses the copy: `cp: chflags: …: Invalid
argument`. One such file refuses the whole folder it is in. Nothing is lost, and no half
is left. On HFS+ and APFS all of them arrive.

Of about 62,000 files looked at in `/Applications` 3,895 are compressed, so many an app
cannot be copied to a stick; of 5,766 in the maintainer's development folder one, a
document, is tracked. The same step refuses the system's own files on any disk
(`Operation not permitted`), which is rare. Network disks were not tried.

Not asked: finding out the kind of a disk; keeping a flag on a disk that has no place for
it; ignoring every failure of `cp`.

**Promise** — I can copy or move any of my files and apps to a USB stick from Domo.

**Acceptance**

- [x] Claude: a test on ExFAT and FAT disk images shows a file with the tracked flag, a compressed one, and one with `nodump` or `opaque` arriving with the same content and its tags, alone and in a folder, and a moved original gone
- [x] Claude: a test shows a copy that fails for another reason, an unreadable file or a full disk, still refused with that reason, its half removed and the original whole
- [x] Claude: a test shows the same files, and locked, hidden and append-only ones, still arriving on HFS+ and APFS disk images
- [x] Claude: one of the system's own files is copied, and it arrives, or it is refused and nothing is left
- [x] Claude: the two boxes that the third review of task 08 left open hold, and are ticked there

## Decisions

### 2026-12-26 · A copy is whole when flags are all that `cp` could not set

**Decision** — Where `/bin/cp -a` ran to its end and every line it complains in is `cp:
chflags: …` or of a socket it left out, the copy is taken. A file with one flag the disk
refuses arrives with none of its flags, hidden and locked included, since `cp` sets them
all at once; its content, tags and date of change are there. Any other complaint, beside such lines or alone, refuses the copy and is
the reason given. So is one of the system's own files taken, on any disk, without the
flag that only the system may set.
**Rejected** — Taking the flags off first, which would change the original or need a
second copy. `cp -R` without `-p`, which complains of nothing but does not keep the
dates. A list of the flags or kinds of disk that go together.
**Why** — Claude's. `cp` sets the flags last, on what it has already copied, and goes on to
the next file, which was seen on ExFAT and FAT disk images.
Supersedes: D88

## What was done

2026-12-26. Every Mac file can go to an ExFAT or FAT disk.

- `domo/files.ts`: the call of `cp` is a function of its own, `copyByCp`, which reads what
  `cp` complained of. The names in a copied folder are still compared after it.
- `domo/other-disk.test.ts`: on ExFAT, FAT, HFS+ and APFS images, files that are tracked
  (0x40), compressed, `nodump`, `opaque`, hidden, locked and append-only, each with a tag,
  copied and moved, alone and in a folder that is `opaque` itself (the lock and the
  append-only flag taken off before the move, since such an original cannot be removed);
  one of the system's own files, copied; and, among such files, an unreadable one and one too large for the disk, still
  refused. The older test of plain files runs on APFS as well.

Checked by Claude: `pnpm run typecheck` printed no errors; 164 tests, 164 pass, 0 fail.
Without the change to `domo/files.ts` the four new tests fail. By hand, a compressed file
of an app in `/Applications` copied to both kinds of disk with the same content. Not
tried: a real USB stick, and a network disk.

Reviewed by: a `unities:validator` subagent that had not seen the work, 2026-12-26: no case found in which a copy that is not whole is accepted, or a file lost or replaced, by its own runs with real apps, nearly full disks and disks pulled out; four findings, three in the review below and one, older than this task, now task 21; the four ticked boxes hold, and so do the two left open in task 08

## Review · 2026-12-26

### A flag the stick could take is lost beside one it cannot

**Found** — The decision above said that a copy arrives without the flags `cp` could not
set. `cp` sets all of a file's flags at once, so one that is refused takes the others with
it: a file both hidden and tracked arrives on ExFAT visible.

**Done when**

- [x] The decision is read → it says that a file with one flag the disk refuses arrives with none of its flags, hidden and locked included
- [x] A file that is only hidden or only locked → as now

**Not asked** — Setting the remaining flags one by one.

### A folder with a socket and a flagged file in it is refused

**Found** — `domo/files.ts`: `cp` says that a socket is not copied, and does not count it as a
failure. Beside a flag it could not set, that line was taken for another complaint.

**Done when**

- [x] A folder with a socket and a flagged file goes to ExFAT or FAT → it arrives without the socket
- [x] A folder with a socket and no flagged file → arrives, as now
- [x] A folder with a socket, a flagged file and an unreadable file → refused, and the reason is the unreadable file

**Not asked** — Copying sockets; accepting any other complaint.

### On a full FAT disk an empty hidden folder can stay behind

**Found** — A folder of small files that fills a FAT disk is refused, but macOS will not
remove the empty `.domo-…` folder. Plain `cp` and `rm` do the same without Domo.

**Done when**

- [x] The record is read → it says that on a full FAT disk macOS may keep an empty hidden folder of a refused copy
- [x] A copy that fills an ExFAT disk → nothing is left, as now

**Not asked** — Repairing the disk; retrying the removal.

## What was done

2026-12-26. The answer to the review.

- `domo/files.ts`: a socket that `cp` left out is no reason to refuse a copy whose only
  failures are flags. `domo/other-disk.test.ts` has the case, with and without an
  unreadable file beside it.
- The decision says that all of a file's flags go where one is refused.
- `docs/SPEC.md`, *Domo*: what a copy keeps, and the empty hidden folder that macOS may
  keep on a full FAT disk.
- `tasks/21-an-app-back-from-a-usb-stick.md`: the reader's fourth finding, as a task.

Checked by Claude: `pnpm run typecheck` printed no errors; 164 tests, 164 pass, 0 fail.

Reviewed by: a second `unities:validator` subagent that had not seen the work, 2026-12-26: the code holds, and no case found in which a copy that is not whole is accepted, or a file lost or replaced; the seven boxes of the review above, the acceptance boxes and the two boxes left open in task 08 hold, and are ticked on its reading; one finding of wording, the review below

## Review · 2026-12-26 · the answer

### The spec says a flag is lost only where the disk refuses one

**Found** — `docs/SPEC.md`, *Domo*: on the copied item itself flags are lost otherwise too. A
file that is only hidden, copied by itself to ExFAT or FAT, arrives visible, since the
disk drops the flag when the copy is renamed; one that is only locked arrives unlocked on
every disk, by D87. It was so before this task.

**Done when**

- [x] The SPEC sentence is read → it says that the copied file or folder itself loses its lock on any disk, and its hidden flag on an ExFAT or FAT disk
- [x] It is read for what is inside a copied folder → hidden and locked are kept, unless the disk refuses a flag of that same file
- [x] A hidden or locked file is copied, alone or in a folder → as now

**Not asked** — Setting the hidden flag again after the rename; keeping the lock; any change
to `domo/files.ts`.

## What was done

2026-12-26. The answer to the review above: the sentence in `docs/SPEC.md`, which also names
the small `._.domo-…` that the reader saw on a full FAT disk. No code changed. The two
boxes that task 08 had left for this task are ticked there.

Reviewed by: a third `unities:validator` subagent that had not seen the work, 2026-12-26: the code holds, as do the acceptance boxes, the first review's and the two in task 08; of the review above the first and third box hold, and the second not for a locked folder inside a copied one; the review below

## Review · 2026-12-26 · the spec's sentence

### The spec says a locked folder inside a copied folder stays locked; on ExFAT and FAT it does not

**Found** — `docs/SPEC.md`, *Domo*: the disk takes the lock of a folder without complaint and
sets nothing, so a locked folder inside a copied one arrives unlocked. The exception for
another flag that the disk refuses holds for a folder as well as for a file.

**Done when**

- [x] The SPEC sentence is read for a locked folder inside a copied folder → it says that its lock is lost on an ExFAT or FAT disk
- [x] It is read for a file inside that is only locked, only hidden, or both → kept on every disk, as now
- [x] It is read for a hidden folder inside → stays hidden on every disk, as now
- [x] It is read for a file or a folder inside with another flag that the disk refuses → loses all of its flags
- [x] It is read for an HFS+ or APFS disk → files and folders inside stay locked and hidden, as now
- [x] A locked or hidden file or folder is copied, alone or in a folder → as now

**Not asked** — Any change to `domo/files.ts`; locking folders on a disk that cannot;
reporting the lost lock on the page.

## What was done

2026-12-26. The answer to the review above: `docs/SPEC.md` says it case by case. No code
changed. Checked by Claude: files and folders that are hidden, locked, both, and either
with a tracked, append-only or `nodump` flag beside it, copied by Domo by themselves and
inside a folder to ExFAT, FAT, HFS+ and APFS images, and their flags read there; the
sentences are what was seen. The case of a flag that only the system may set is seen on
`/bin/ls` alone, which loses its own flags.

Reviewed by: a fourth `unities:validator` subagent that had not seen the work, 2026-12-26: no findings; the nine boxes of the two reviews above hold, by its own copies to ExFAT, FAT, HFS+ and APFS images, and are ticked on its reading
