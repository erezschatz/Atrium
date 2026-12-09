# Toolchain green

## Context

From the kickoff of 2026-12-09 (`tasks/00-skeleton-and-documentation.md`). Before any
feature, the tools this repository depends on are shown to work on the machine where
Atrium is developed: Erez's Mac. The skeleton's own checks were run in a Linux
environment, not there.

**Promise** — I can clone this, install, and run the tests and the type check on my Mac
with one command each, and I know which Node it needs.

**Acceptance**

- [ ] Claude: a Node version floor is written in `package.json` and `docs/SETUP.md`, with the reason for that number in this file's record
- [ ] Claude: one command runs the tests and one runs the type check; both are in `CLAUDE.md`, and a first test of a first TypeScript file under `src/` passes
- [ ] Claude: the source, test and manifest patterns in `.claude/hooks/unities.json` match the files this task created, or are changed in the same commit
- [ ] Erez: on the Mac, after a fresh clone, `pnpm install`, the test command and the type-check command all finish without error; the Node and pnpm versions used are written in this file's record
- [ ] Erez: on the Mac, `git commit` of a file added under `src/` with nothing else staged is refused by the hook
