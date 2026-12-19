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

- [ ] Claude: `README.md`, the head and stack table of `docs/SPEC.md`, and `docs/SETUP.md` say what runs today; a search of the tree for "nothing runs yet" and "to be proven" finds neither outside task records
- [ ] Claude: the context of `tasks/10-final-run.md` says where `atrium dev` is typed as the first decision of task 05 has it
- [ ] Claude: whether the host folder is a repository, and which install Atrium's own checkout uses, are each a decision in this file, put to the maintainer first, and `docs/SPEC.md` says the same
- [ ] Claude: each of the two phase 2 points is a line under *Not in scope* in `docs/PLAN.md`, by a decision in this file
- [ ] Maintainer: on the Mac, after a host's `pnpm install`, `pnpm test` in `~/dev/Atrium` and `pnpm exec atrium dev` in the host each run with no install in between, or with exactly the step `docs/SPEC.md` names
