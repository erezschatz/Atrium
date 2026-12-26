# Domo

## Context

From the kickoff of 2026-12-09. Domo is Deno Atrium's built-in chamber at the Atrium
domain: the dashboard that lists the chambers, a file manager, and an app launcher for
the host machine (`~/dev/Atrium-deno/core/chambers/domo/`, with its own README and API
table). The maintainer kept it in phase 1 when offered the choice to cut it. In Deno Atrium it was
told about the other chambers by a special call from the entry point; here it is a
chamber like any other and asks the runtime.

**Promise** — Opening Atrium's own address shows me my apps and my files, as it does
today.

**Acceptance**

- [x] Claude: each endpoint in Domo's API table in the old repository is marked ported or dropped in `docs/DENO-ATRIUM.md`; each drop is a decision in this file
- [x] Claude: a test shows Domo listing the mounted chambers through the runtime, with no special case for Domo in Atrium's startup
- [x] Claude: tests cover each ported file operation against a temporary directory
- [x] Maintainer: on the Mac, Atrium's own address shows the dashboard with Dentro listed; opening it from there works
- [x] Maintainer: on the Mac, in the file manager, a file is copied, moved, trashed and found where expected

Added 2026-12-25, from the maintainer: the desktop wishes were read, and D83, "Domo does
something only when its own page asks", is the decision known to come up again. Task 20
says for which wishes, and what Lar is.

## Decisions

### 2026-12-24 · Domo is a package in `domo/`, mounted by the host like any chamber

**Decision** — Domo lives in this repository, in a new top-level folder with its own
`package.json`. The host lists it, and gives it the bare domain under
`atrium.hostnames`. Nothing in `src/` or `bin/` names it. The gate's settings
(`.claude/hooks/unities.json`), the tests and the type check cover the folder as they do
`src/` and `bin/`.
**Rejected** — Deno Atrium D10: built in, and started by the entry point. A repository of
its own. A rule in Atrium that gives some chamber the bare domain.
**Why** — The maintainer chose it on 2026-12-24, on Claude's recommendation. The task asks
for a chamber like any other. It is Atrium's own dashboard, so it changes with the
runtime's API; and hostnames given by the host already reach the bare domain. The cost
is that the domain is written in the host as well as in `ATRIUM_DOMAIN`.

### 2026-12-24 · Every chamber is told which chambers are mounted

**Decision** — `start(atrium)` is given `atrium.chambers`: each chamber's package name and
hostname, in the host's order.
**Rejected** — A call for Domo alone, as Deno Atrium's `setChambers`. A permission for it.
The scheme and port, which the page knows from its own address. A display name, which no
chamber has asked for: Domo shows the package's name.
**Why** — The maintainer chose it on 2026-12-24, on Claude's recommendation. Chambers share a
process and are trusted with each other's names; a permission would guard nothing.

### 2026-12-24 · Domo never replaces a file

**Decision** — Copying, moving, renaming and making a folder are refused where the name is
taken. A copy that fails half-way removes its half, and a move to another disk removes
the original only after the whole copy.
**Rejected** — Replacing without a word, as Deno Atrium's did. Asking whether to replace.
**Why** — The maintainer chose it on 2026-12-24, on Claude's recommendation. What was
replaced was gone, not in the trash.

### 2026-12-24 · Domo does something only when its own page asks

**Decision** — A request that is not a `GET` needs an `Origin` equal to the address it was
sent to, or it is refused with 403. Domo's page may not be shown inside another's, and
runs no script but its own files (`Content-Security-Policy`).
**Rejected** — Relying on the login: `atrium dev` has none, and a page of another chamber
sends the login's cookie. A token in the page.
**Why** — The maintainer chose it on 2026-12-24, on Claude's recommendation. A browser
sends a page's request to any site and only hides the answer, so any page open while
Atrium ran could have moved files or started a program.

### 2026-12-24 · The launcher and the trash work on macOS as well as on a Linux desktop

**Decision** — On macOS, `/usr/bin/open` and `/usr/bin/trash`, and the apps in the
Applications folders. On Linux what Deno Atrium did, with the trash's notes as the
freedesktop.org specification has them: the path percent-encoded, the date in local time.
**Rejected** — Leaving the launcher out, or porting only the Linux one. Moving files into
`~/.Trash`, which macOS guards and whose *Put Back* needs the system's own note.
**Why** — The maintainer chose it on 2026-12-24, on Claude's recommendation: the final run
(task 10) exercises on the Mac everything that was ported. The Linux half is tested here
with stand-ins for its commands, and runs for the first time in phase 2.

### 2026-12-24 · Domo has no service worker

**Decision** — The page registers none. `client/sw.js` is one that removes itself and its
copies, for a browser that still has the old Domo's at the same address.
**Rejected** — Porting the old one, which answered with its copy of the page's files until
its version was changed by hand.
**Why** — Claude's. Domo does nothing without Atrium, so there is nothing to keep for
offline, and a file changed under `atrium dev` would not have shown.

### 2026-12-24 · Domo changes one thing on the disk at a time

**Decision** — A copy, move, rename, new folder or trashing asked for while another is
under way waits until that one ends (`oneAtATime` in `domo/files.ts`). Listing a folder
does not wait.
**Rejected** — Refusing only two that want the same name, which was built first and still
lost a file put into a folder on its way to another disk. Working out which paths
touch each other, through links and letter case.
**Why** — Claude's, on the second reading's first finding. One person uses Domo, and a
queue is right for every pair of changes. The cost: a small change waits for a large
copy, and a disk that never answers holds up the rest until Atrium is started again.

### 2026-12-24 · The system's `cp` does the copying

**Decision** — `/bin/cp -a`, on macOS and Linux alike. On the file or folder itself, not
on what is in it, a lock and every access rule are taken off the copy, which could not be
put in its place with some of them. The creation date is not kept where the file was
changed since. A copy that lacks a name its original has is refused, as where a disk
takes `Notes` and `notes` for one.
**Rejected** — Node's `cp`, which leaves behind a Mac file's tags, comments and resource
fork, so that a move to another disk destroyed them. Writing down that they are lost.
**Why** — Claude's, on the second and third readings. A move to another disk destroys the
original, so what the copy leaves behind is gone; the content and the tags are not left.

### 2026-12-24 · Some Mac files are refused by a USB stick, for now

**Decision** — A file that carries a system flag which an ExFAT or FAT disk does not take
is refused there, and so is a folder it is in. Task 19 mends it. Until then two boxes of
the third review stay open: "A file is copied or moved to an ExFAT or FAT disk on the
Mac" and "A folder, with a read-only folder in it or not".
**Rejected** — Mending it here, with one more reading.
**Why** — The maintainer ruled so on 2026-12-24, on the fourth reading's one finding and
Claude's recommendation: it is a fault, but nothing is lost, and Finder can make such a
copy meanwhile.

### 2026-12-25 · Domo is committed and pushed before the maintainer has tried it

**Decision** — The scene goes in with the two review boxes of task 19 open, and with the
record's last changes, made after the fourth reading, read by nobody. The code is as that
reading found it.
**Rejected** — Waiting for the maintainer's own run, or for task 19.
**Why** — The maintainer ordered it on 2026-12-25, told of both: it is needed in the
repository.

## What was done

2026-12-24. Domo, and what the runtime needed for it.

- The runtime: `atrium.chambers` in `src/api.ts` and `src/runtime.ts`; `servicesFor` takes
  the chambers by hostname, and `src/serve.ts` calls it so. `src/test-host.ts` can mount a
  folder of this repository as a chamber.
- `domo/`: `mod.ts`, `api.ts`, `config.ts`, `files.ts`, `system.ts`, `mac.ts`, `linux.ts`,
  `desktop-entries.ts`, `xdg-trash.ts` and `start-program.ts`; what each is, and the API,
  is in `domo/README.md`. Every endpoint of the old Domo is there; `docs/DENO-ATRIUM.md`
  lists them.
- `domo/client/`: the old page, its one file of 1,643 lines cut into modules. Changed in it:
  a chamber's link carries the page's port; a session that has ended reloads the page,
  which leads to the login; *Open with* has an *Open* button, where only a double click
  opened; no service worker. `style.css` is the old one, but for a panel too narrow for
  its columns, which left the names of files no room: it now shows the name and size.
- `package.json`, `tsconfig.json` and `.claude/hooks/unities.json` take in the folder;
  `CLAUDE.md` and `docs/working-on-a-task.md` say so.

For Dentro's repository to take up: `mod.test.ts` builds an `Atrium` object, whose type
now needs `chambers: []`.

Checked by Claude, 2026-12-24: `pnpm run typecheck` printed no errors; all the tests: 147
tests, 147 pass, 0 fail; `pnpm run test:hooks`, for the gate's settings: 125 tests, 124
pass, 0 fail, 1 skipped, as it is in any planted copy. Then in a throwaway host, with
Domo inside Atrium's folder as on the Mac and a stand-in for Dentro, under `atrium dev`
in the Claude app's pane, by the page's own buttons: a file copied to the other panel,
the same copy refused the second time, a file moved, a file put in the Trash by macOS's
`trash`, the Mac's apps listed, and the other chamber opened from the list. A file named
as an HTML tag showed as text. Not tried: starting an app on the Mac, and anything on
Linux.

The two last boxes are the maintainer's. In `~/atrium-host`: `"domo": "workspace:*"`
under `dependencies` and `"atrium": { "hostnames": { "domo": "atrium.localhost" } }` in
`package.json`, `../dev/Atrium/domo` in `pnpm-workspace.yaml`, then `pnpm install` and
`ATRIUM_PASS=<password> ATRIUM_PORT=8080 pnpm exec atrium`. At
`http://atrium.localhost:8080/`, after the login, the dashboard should list Dentro, and
a click on it should open it. A file copied or moved to the other panel should show
there, and one deleted should be in the Mac's Trash.

Reviewed by: a `unities:validator` subagent that had not seen the work, 2026-12-24: three findings, the review below; the three ticked acceptance boxes hold; it found no way for another page to make Domo act, no file served that is not the client's, and nothing lost in cutting up the old page

## Review · 2026-12-24 · Domo

### Two moves of the same name at the same moment: one file is lost

**Found** — `domo/files.ts`: looking whether a name is free and taking it are separate
steps, and nothing keeps two of Domo's operations apart. Two files of one name moved into
one folder at once both reported success and one was gone, 200 times of 200; two folders,
to another disk, once in 200, the failing copy removing the other's.

**Done when**

- [x] Two files of one name are moved into one folder at the same time, same disk → one arrives, the other is refused as taken and stays where it was
- [x] The same to another disk → the same
- [x] Two folders of one name are moved into one folder at the same time, to another disk → one arrives whole, the other is refused and stays whole; neither's copy is removed by the other's failure
- [x] Two copies of one name into one folder at the same time → one arrives whole, the other is refused
- [x] A rename or a new folder at the same time as a move or copy to that name → nothing is replaced
- [x] A copy that fails half-way by itself → its half is still removed, the original stays
- [x] One operation alone → as now

**Not asked** — Asking whether to replace; protection against other programs writing to
the same folder; a queue shown on the page.

### Copying a file into a folder that does not exist makes the folder

**Found** — `domo/files.ts`, `copyInto`: for a file nothing checks that the destination
is there, and `cp` makes missing parents. The page reaches it by a mistyped path, which
stays the panel's path. The old Domo did not do so.

**Done when**

- [x] A file is copied to a folder that does not exist → refused, and no folder is made
- [x] A link is copied there → the same
- [x] A folder is copied there, or anything is moved there → refused, as now
- [x] A file, a folder or a link is copied to a folder that exists, or to a link to one → copied, as now

**Not asked** — Offering to make the folder; changing how the panel shows an unreadable path.

### A slow folder's answer can show its files under another folder's path

**Found** — `domo/client/files-panel.js`, `_navigate`, as in the old Domo: an answer is
drawn without checking that the panel is still on the path it was asked for, and each row
acts on the panel's path, so on a file of the same name in another folder.

**Done when**

- [x] A folder answers after a later one was opened in the same panel → the panel shows the later one's files, and its rows act on those
- [x] A folder fails after a later one was opened → the later one's files stay shown
- [x] The same in the file picker (`navigate` in `domo/client/pickers.js`) → the file chosen is the one shown
- [x] Folders that answer in order, and a refresh → as now

**Not asked** — Cancelling requests; caching listings.

## What was done

2026-12-24. The answer to the review above.

- `domo/files.ts`: whatever puts something in a folder goes through `putAt`, which wants
  the folder to be there, and refuses a place that another request is putting something
  at, names that differ only in case counting as one. A copy is made beside its place
  under a hidden name of its own (`.domo-…`) and renamed to it once whole, so that what a
  failure removes is only that copy. An Atrium killed in the middle of a copy leaves the
  hidden one behind.
- `domo/client/files-panel.js` and `domo/client/pickers.js` drop an answer for a folder
  the panel has left.
- Tests: three in `domo/files.test.ts`; `domo/client.test.ts` for the panel. The picker's
  has none; it is the same check.

Checked by Claude: `pnpm run typecheck` printed no errors; 151 tests, 151 pass, 0 fail.

Reviewed by: a second `unities:validator` subagent that had not seen the work, 2026-12-24: four findings, the second review below; of the first review's fifteen boxes fourteen hold, and "a copy that fails half-way" does not where the copy holds a read-only folder; the three ticked acceptance boxes hold

## Review · 2026-12-24 · Domo, the second reading

### A file put into a folder while that folder is being moved to another disk is deleted

**Found** — `domo/files.ts`, `moveInto`: after the copy it removes whatever the source
folder holds by then. A file moved into a folder of 300 files on its way to another disk
was in neither place, 27 times of 27, both requests having reported success.

**Done when**

- [x] A file or folder is moved into a folder, at any depth, while Domo is moving that folder to another disk → it is in the moved folder, or it is refused and stays where it was
- [x] A file is copied into it, or a new folder is made in it, meanwhile → it is in the moved folder, or it is refused
- [x] Something in it is renamed meanwhile → it is still there under one of the two names, or the rename is refused
- [x] The folder or file being moved is itself renamed, moved or trashed meanwhile, and another takes its old name → the other is not removed
- [x] The same through a link to the folder, or its name in other letter case → the same
- [x] A move on the same disk, and a move to another disk with nothing else going on → as now

**Not asked** — Protection against other programs writing to the folder; a queue or
progress shown on the page.

### Sorting a panel while a folder loads, or after it failed, shows the old folder's files under the new path

**Found** — `domo/client/files-panel.js`: the path is set at once and the entries stay the
old folder's, which a click on a column head draws at any time. As in the old Domo.

**Done when**

- [x] A column head is clicked while a folder is loading → no row of the folder before it is shown
- [x] A column head is clicked after a folder could not be read → no row of the folder before it is shown
- [x] The folder then answers → its files are shown, in the order chosen
- [x] A column head is clicked on a folder that has loaded → as now

**Not asked** — Caching listings; cancelling requests.

### A failed copy that holds a read-only folder leaves its half behind

**Found** — `domo/files.ts`, `copyWhole`: the copied folder has its original's mode, so it
cannot be emptied; the half stays, and the message is the clean-up's.

**Done when**

- [x] A copy fails half-way after copying a read-only folder → nothing of it is left in the destination, and the message says why the copy failed
- [x] The same for a move to another disk → the same, and the original stays whole
- [x] A copy fails with no read-only folder in it → its half is removed, as now
- [x] A folder with read-only folders in it is copied without failure → it arrives with their modes, as now

**Not asked** — Cleaning up after an Atrium that was killed; changing the modes of the original.

### On the Mac, a copy drops a file's Finder tags and resource fork, and a move to another disk then deletes the original

**Found** — `domo/files.ts`, `copyWhole`: Node's `cp` does not carry extended attributes,
and no record says so.

**Done when**

- [x] A file with tags or a resource fork is moved to another disk on the Mac → it has them there, or the original is not removed and the page says why, or a decision records that they are lost
- [x] The same for a folder, and for files inside one → the same
- [x] Such a file or folder is copied → the same, the original staying as it is
- [x] A move on the same disk → keeps them, as now

**Not asked** — A new dependency; the same for Linux.

## What was done

2026-12-24. The answer to the second review.

- `domo/files.ts`: every change waits its turn in `oneAtATime`, which takes the place of
  the names being put, and `domo/api.ts` has trashing wait there too. `/bin/cp -a` copies.
  `loosen` takes from a copy what would keep it from being renamed or, when it failed,
  removed. A move to another disk whose original cannot be removed whole says that the
  copy is there.
- `domo/client/files-panel.js`: opening a folder forgets the entries and the selection of
  the one before.
- Tests: three more in `domo/files.test.ts`, one of them for the Mac only; the click on a
  column in `domo/client.test.ts`.

Checked by Claude: `pnpm run typecheck` printed no errors; 154 tests, 154 pass, 0 fail.

Reviewed by: a third `unities:validator` subagent that had not seen the work, 2026-12-24, on real second disks: four findings, the third review below; of the thirty-three boxes twenty-eight hold, and five do not for an ExFAT or FAT disk or an append-only file; the three ticked acceptance boxes hold

## Review · 2026-12-24 · Domo, the third reading

### On the Mac, no file or folder can be copied or moved to an ExFAT or FAT disk

**Found** — `domo/files.ts`, `loosen`: `/bin/chmod -N` fails on these disks, which have no
access rules, and the whole copy is thrown away and refused. The second answer made this.
Nothing is lost.

**Done when**

- [ ] A file is copied or moved to an ExFAT or FAT disk on the Mac → it arrives, and a moved original is gone
- [ ] A folder, with a read-only folder in it or not → the same, except that an original that cannot be removed whole is said, as now
- [x] A file with tags → it has them there, or the original is not removed and the page says why
- [x] A copy to such a disk fails half-way → its half is removed, and the message is why the copy failed
- [x] A locked file, or a folder with a rule against removal, is copied to an APFS or HFS+ disk → it arrives, as now
- [x] A copy or move from such a disk to the Mac's own → as now

**Not asked** — Detecting kinds of disk; carrying access rules to a disk that has none.

### A folder holding two names that differ only in case loses one of them on a move to an ordinary Mac disk

**Found** — `domo/files.ts`: macOS's `cp` writes the second file over the first and exits 0,
and the move then removes the original.

**Done when**

- [x] A folder holding two files whose names differ only in case is moved to a disk that takes them for one → refused, the original stays whole, and nothing is left in the destination
- [x] The same for two folders in it, at any depth → the same
- [x] Such a folder is copied there → refused, and nothing is left
- [x] Such a folder is moved or copied to a disk that tells the names apart → both arrive
- [x] A folder with no such names → as now

**Not asked** — Renaming one of the two; asking which to keep.

### A copy of an append-only file or folder is refused and leaves its hidden half behind

**Found** — `domo/files.ts`, `loosen`: it takes off `uchg` but not `uappnd`, which prevents
renaming and removal as well.

**Done when**

- [x] An append-only file or folder is copied, or moved to another disk → it arrives, or it is refused and nothing of it is left in the destination
- [x] A copy of a folder with an append-only file inside fails half-way → nothing of it is left
- [x] A locked file or folder → as now

**Not asked** — Flags only the system's administrator can set.

### "A move should lose nothing" says more than the code does

**Found** — The decision on the system's `cp`: the creation date of a file changed since is
not kept, and every access rule on the item itself is taken off.

**Done when**

- [x] The decision is read → it says that the creation date is not kept, and that all access rules on the item itself are taken off

**Not asked** — Carrying the owner over.

## What was done

2026-12-24. The answer to the third review.

- `domo/files.ts`: `loosen` takes off what it can and leaves a refusal to the rename after
  it, and takes off `uappnd` too. `refuseIncomplete` compares the names in a copied folder
  with its original's before the copy is put in place.
- The decision on `cp` says what is not kept.
- `domo/other-disk.test.ts`: copies and moves to and from real disk images, ExFAT, FAT,
  HFS+ and case-sensitive APFS. On a Mac only; elsewhere its tests are skipped.

Checked by Claude: `pnpm run typecheck` printed no errors; 159 tests, 159 pass, 0 fail.

Reviewed by: a fourth `unities:validator` subagent that had not seen the work, 2026-12-24, on real second disks: one finding, left by the maintainer's ruling (the decision on some Mac files and a USB stick) and taken up in task 19; of the forty-eight boxes of the three reviews forty-six hold, and are ticked on its reading; the three ticked acceptance boxes hold; no case found in which a file is lost or replaced. No reader has seen that decision, the one of 2026-12-25, task 19, or this line

## What was done

The maintainer's check for the two last acceptance boxes, on the Mac, reported in the chat
on 2026-12-26; the boxes ticked from it.

- The steps Claude gave: Domo added to `~/atrium-host` as `docs/SPEC.md` has it, `pnpm
  install`, `pnpm exec atrium` with `ATRIUM_PASS` and `ATRIUM_PORT=8080`. Then log in at
  `http://atrium.localhost:8080/` and open Dentro from the list; copy a file to the other
  panel, copy it again, move one, delete one; and, if wished, open a file with an app.
- What the maintainer reported: everything works. The dashboard and the login work;
  copying works, and copying again is refused; moving and deleting work; a JPG was opened
  from Domo with the Mac's Preview; and Atrium stopped when told to.
- What this record claims: the two boxes. The terminal's output was not pasted. Opening
  Dentro from the list, and the deleted file being in the Mac's Trash, are the
  maintainer's "everything works", said in answer to steps that name them.

This is the first time Domo started a real app; the first record above had it as not
tried. Still open here are the two boxes of the third review that task 19 takes up. No
code changed.

Reviewed by: a `unities:validator` subagent that had not seen the work, 2026-12-26, reading this record against the maintainer's report: no findings; what is ticked from the run holds, and the record claims no more than was reported
