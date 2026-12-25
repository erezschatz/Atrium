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

- [ ] Claude: a test on ExFAT and FAT disk images shows a file with the tracked flag, a compressed one, and one with `nodump` or `opaque` arriving with the same content and its tags, alone and in a folder, and a moved original gone
- [ ] Claude: a test shows a copy that fails for another reason, an unreadable file or a full disk, still refused with that reason, its half removed and the original whole
- [ ] Claude: a test shows the same files, and locked, hidden and append-only ones, still arriving on HFS+ and APFS disk images
- [ ] Claude: one of the system's own files is copied, and it arrives, or it is refused and nothing is left
- [ ] Claude: the two boxes that the third review of task 08 left open hold, and are ticked there
