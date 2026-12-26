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

- [ ] Claude: an app is copied by Domo to an ExFAT and to a FAT disk image and back, and `codesign --verify --deep` passes on it as on the original
- [ ] Claude: a test shows a folder with tagged files making the same trip, with its tags there and no `._x` beside its `x`
- [ ] Claude: a test shows a `._x` with no `x` beside it still copied
