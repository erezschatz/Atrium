# A move off a USB stick leaves nothing behind

## Context

From the reading of task 21, 2026-12-26, on disk images; Claude then ran both cases. A
move from a stick to the Mac copies the folder and then removes the original, by Node's
`rm` in `moveInto` (`domo/files.ts`). Everything arrives, but in two cases part of the
original stays on the stick, and Domo says that it "could not be removed whole":

1. On ExFAT, a file whose name has an accented letter written as one character (`café`, in
   the form NFC): 5 times of 5, tagged or not. macOS lists the name in its other form
   (NFD) and does not find the file by that form when it is to be removed, so `rm` takes
   it for gone. `/bin/rm -rf` is no way out: it failed 20 times of 20 in a reading
   ("Directory not empty"), and worked once, on a folder that such a move had left, after
   the disk was attached again. `rm -f` of the file by its NFC name removed it. On FAT, and
   for a name written in NFD, it does not happen.
2. On ExFAT and FAT, a side file `._x` that is locked while `x` is not. macOS removes a
   `._x` with its `x`, so it depends on which of the two comes first.

Both are older than task 21. Nothing is lost.

Not asked: removing an original in which the person locked a file.

**Promise** — When I move a folder off a USB stick, it is gone from the stick.

**Acceptance**

- [ ] Claude: a test on an ExFAT and a FAT disk image shows a folder with accented names, in both forms, moved to the Mac, whole there and gone from the stick
- [ ] Claude: a test shows the same for a folder with a locked `._x` beside an `x` that is not locked, ten times running
- [ ] Claude: a test shows a move of a folder with a locked `x` still arriving whole, with what stays on the stick said
