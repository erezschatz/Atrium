# Decisions

Dated, append-only. A decision is reversed only by a new entry naming the one it supersedes.
Written in the task file of the work that made it (`## Decisions`); compiled here before each commit.

<!-- Compiled from tasks/ by scripts/compile-record.mjs. Do not edit below this line by hand. -->

## D1 · 2026-12-09 · Strict staging: the commit is the scene

**Decision** — Strict. Every commit that touches source carries its test, its doc line
and its task record; `git commit` refuses an incomplete scene.
**Rejected** — Adapted (the pull request is the scene).
**Why** — One developer, whose commits are statements. Carried from Deno Atrium D1
(the maintainer, 2026-11-14) and not asked again at this kickoff.

Source: [tasks/00-skeleton-and-documentation.md](../tasks/00-skeleton-and-documentation.md)

## D2 · 2026-12-09 · Claude Code is the only agent; no design reader at the commit

**Decision** — Only Claude Code works here, so the standing instructions are in
`CLAUDE.md` and no Codex binding is installed. No design reader reads commits:
`"designReader": false`.
**Rejected** — `AGENTS.md` with Codex bindings; a design reader beside the cold reader.
**Why** — Carried from Deno Atrium D21 and D22 (the maintainer, 2026-12-07) and not asked again at
this kickoff.

Source: [tasks/00-skeleton-and-documentation.md](../tasks/00-skeleton-and-documentation.md)

## D3 · 2026-12-09 · Claude runs the tests; Erez runs the program

**Decision** — Claude runs the tests and the type check and reports what they printed;
that run is the check. The maintainer runs Atrium and says whether a feature works.
**Rejected** — The maintainer repeating test runs; Claude claiming a feature works where it runs.
**Why** — Carried from Deno Atrium D23 (the maintainer, 2026-12-07) and not asked again at this
kickoff.

Source: [tasks/00-skeleton-and-documentation.md](../tasks/00-skeleton-and-documentation.md)

## D4 · 2026-12-09 · Node, not Deno or Bun

**Decision** — Atrium and everything of the maintainer's that ran on Deno moves to Node.
**Rejected** — Staying on Deno; waiting for a community fork of Deno; Bun.
**Why** — The maintainer, in the chat. The Deno company's team joined Cloudflare in October 2026
and Deno-led development ends about a year later. Bun is one company's runtime, the same
shape as what just ended: "I'm not doing bun, we'll do it node all the way, fool me once".

Source: [tasks/00-skeleton-and-documentation.md](../tasks/00-skeleton-and-documentation.md)

## D5 · 2026-12-09 · A rewrite to the idea, not a port of the code

**Decision** — Deno Atrium is set aside as reference (`docs/DENO-ATRIUM.md`). This
repository is written new, to the idea: "a runtime that imports applications like you
import libraries", one process and one dependency tree. Code size is not a criterion.
**Rejected** — Porting Deno Atrium's files with the fewest changes: its import map kept
alive by a module-resolution hook in `atrium.ts`, or by Node's `--preserve-symlinks`.
**Why** — The maintainer, in the chat: "I think you're looking at the existing code and saying 'how
do we keep this running with minimal changes' and I'm saying 'this is the vision, how do
we recreate it'." And of the old one: "it wasn't really a runtime as much as a
multi-tenant host."

Source: [tasks/00-skeleton-and-documentation.md](../tasks/00-skeleton-and-documentation.md)

## D6 · 2026-12-09 · A chamber is a package that declares its own dependencies

**Decision** — A chamber has its own `package.json` and declares what it needs. Atrium
and all chambers are installed by one install with one lockfile and run in one process.
Atrium keeps no list of its chambers' dependencies. The mechanism is one pnpm workspace
holding Atrium and the chambers, and task 02 proves it before anything is built on it.
**Rejected** — A hand-kept import map in Atrium (Deno Atrium D12). Chambers symlinked in
and registered by path (Deno Atrium D13, D14). An install per chamber: "an
over-engineered pm2 with nginx routing". Chambers installed into `node_modules` as git
dependencies, on the understanding, not checked at kickoff, that Node does not run
TypeScript from inside `node_modules`.
**Why** — The maintainer, in the chat: "The chamber should've declared its own dependencies", and
a single dependency tree is half of what the maintainer means by Atrium. The workspace was Claude's
proposal for getting both; the maintainer took it as the direction. That it works for TypeScript
chambers is not yet shown.
Milestone: After 02: a TypeScript chamber with a dependency of its own runs inside Atrium's process, from one install and one lockfile. Nothing later is worth building if this fails.

Source: [tasks/00-skeleton-and-documentation.md](../tasks/00-skeleton-and-documentation.md)

## D7 · 2026-12-09 · Atrium is a runtime: chambers call it, and run under it everywhere

**Decision** — A chamber calls Atrium as well as being called by it, and has no server
code of its own. It runs under Atrium on every machine: `atrium dev` in the chamber's
directory runs a one-chamber Atrium with a stand-in identity. There is no mode in which a
chamber runs without Atrium.
**Rejected** — Deno Atrium's contract, where a chamber was a `fetch` handler and a domain
and Atrium only called it (its D8, D10). A runtime API that stays optional so a chamber
can also run alone.
**Why** — The maintainer, in the chat: "Why not have atrium being like a real runtime?" The
chambers are the maintainer's own apps, so nobody needs one to run without Atrium. Today a chamber is
checked alone and first meets Atrium at deployment; under `atrium dev` the machine it is
written on and the server run the same code path.

Source: [tasks/00-skeleton-and-documentation.md](../tasks/00-skeleton-and-documentation.md)

## D8 · 2026-12-09 · The runtime API starts from what chambers already do

**Decision** — The API begins with four services, each something every existing chamber
does for itself today: listening, config, lifecycle (`start` / `stop`), identity and
data. A fifth is added only when a second chamber needs it.
**Rejected** — Designing the API in full before any chamber uses it.
**Why** — Every chamber depends on this contract, so each addition is paid for in all of
them. This was Claude's advice in the chat. The maintainer did not rule on the four one by one, and
closed the discussion with "I think we covered all bases". Tasks 03 and 04 fix the names
and shapes, and may change this list by a decision.

Source: [tasks/00-skeleton-and-documentation.md](../tasks/00-skeleton-and-documentation.md)

## D9 · 2026-12-09 · Which apps are chambers

**Decision** — Boxing-Clever, Dentro, Yubin and Bract are chambers. Mandy is not. A
chamber may be front-only: a package of static files with no handlers.
**Rejected** — Treating every app that had a Deno backend as a chamber.
**Why** — The maintainer, in the chat: "Mandy was never an atrium project, deno was just my go to
backend solution. Boxing-clever yes, dentro, yubin, bract even, I specifically wanted my
own stuff to be ran that way." On front-only: there is one today and it will probably be
rewritten as a fuller app, so it gets no special design.

Source: [tasks/00-skeleton-and-documentation.md](../tasks/00-skeleton-and-documentation.md)

## D10 · 2026-12-09 · Dentro is the first real chamber

**Decision** — Dentro is the chamber that shows the design holds for a real app.
**Rejected** — Yubin (the heaviest dependency tree, no tests); Boxing-Clever (just
deployed, the largest); a toy chamber written for the purpose.
**Why** — The maintainer chose it from those four at the kickoff. It is small, has two dependencies
of its own and has tests. Turning Dentro into a chamber is therefore part of phase 1. It
is done in Dentro's repository and recorded there; task 06 here is Atrium's side of it
and the run that shows the two together.
Milestone: After 06: Dentro runs under `atrium dev` on the Mac, with its dependencies declared in its own package.

Source: [tasks/00-skeleton-and-documentation.md](../tasks/00-skeleton-and-documentation.md)

## D11 · 2026-12-09 · Phase 1 ends on the Mac

**Decision** — Phase 1 closes with a local final run: `atrium dev`, the test suite, and
Atrium on the Mac with Dentro and Domo mounted. Domo and runtime-owned bundling of fronts
are in phase 1.
**Rejected** — A week of use on the server, or a day on the server, as the final run.
Cutting Domo or bundling from phase 1.
**Why** — The maintainer chose "local only" for the final run, and chose two cuts out of four
offered: the browser-side API and mounting without a restart. The maintainer did not cut Domo or
bundling.
Not in scope: deploying to the server, and retiring Deno Atrium there (phase 2).
Not in scope: a browser-side runtime API (front code asking Atrium who the person is, or to store something).
Not in scope: mounting or updating a chamber while Atrium keeps running.
Not in scope: turning Yubin, Bract and Boxing-Clever into chambers (each in its own repository, after task 06).

Source: [tasks/00-skeleton-and-documentation.md](../tasks/00-skeleton-and-documentation.md)

## D12 · 2026-12-09 · Working defaults set with the skeleton

**Decision** — These hold until a task changes one by a decision of its own: TypeScript
as Node runs it, with no build step for the server; `node:` built-ins and no HTTP
framework in Atrium's core; one hostname per chamber; `src/` for the runtime and `bin/`
for its command, with tests beside the unit; a file is split at about 400 lines.
**Rejected** — A compile step for the server. An HTTP framework in the core. Chambers
under paths of one hostname. A separate test folder.
**Why** — None of these was put to the maintainer at the kickoff. The first three are how Deno
Atrium worked (no build step; its D9; a hostname per chamber) and the design discussed
in the chat assumed them. The folder and file-size rules are the defaults the Unities
skeleton asks `CLAUDE.md` to state. They are written down so that a session has
something to follow, and named here so that nobody takes them for rulings.

Source: [tasks/00-skeleton-and-documentation.md](../tasks/00-skeleton-and-documentation.md)

## D13 · 2026-12-12 · Node 26 is the floor

**Decision** — `engines.node` is `>=26`, written in `package.json` and `docs/SETUP.md`.
**Rejected** — 24 (maintenance LTS until April 2028); 22 (the version the skeleton's
checks happened to run on, in Linux).
**Why** — 26 has been the active LTS line since October 2026, it is what the Mac runs
(26.14.0), and it is the only version the tests and the type check have run on. A floor
lower than anything tested would be a claim nobody checked. Lowering it later is cheap:
a run of the tests on the older line and a new decision. The server will need 26 in
phase 2.

Source: [tasks/01-toolchain-green.md](../tasks/01-toolchain-green.md)

## D14 · 2026-12-12 · Tests on `node:test`, types checked by TypeScript 7

**Decision** — `pnpm test` is `node --test "{src,bin}/**/*.test.ts"`. `pnpm run
typecheck` is `tsc -p tsconfig.json` from `typescript` 7 as a dev dependency, with
`noEmit`, `strict` and `erasableSyntaxOnly`, so the type check also refuses the syntax
Node cannot strip (enums, namespaces, parameter properties). `@types/node` 26 is the
second dev dependency. Both have a row in the stack table of `docs/SPEC.md`.
**Rejected** — A test framework (Vitest, Jest). No type check at all, since Node only
strips types. TypeScript 6 or 5.x, the JavaScript compiler.
**Why** — `node:` built-ins first: the runner Node ships needs no dependency. The type
check is the only thing that reads the types, and `erasableSyntaxOnly` turns the code
rule in `CLAUDE.md` into a check. 7 is TypeScript's current release. The test glob is
explicit so that `pnpm test` does not also run the gate's own tests, which take about
two minutes.

Source: [tasks/01-toolchain-green.md](../tasks/01-toolchain-green.md)

## D15 · 2026-12-12 · `tsconfig.json` is a manifest to the gate; the lockfile is not

**Decision** — The `manifest` pattern in `.claude/hooks/unities.json` also matches
`tsconfig.json`, so a change to it needs a doc line and a task record. `pnpm-lock.yaml`
matches no role.
**Rejected** — Leaving `tsconfig.json` unclassified; classifying the lockfile.
**Why** — `tsconfig.json` decides what the type check accepts, which is a rule of the
code. The lockfile changes with `package.json`, which is already a manifest, or with an
update of versions within the same ranges, which is not worth a doc line.

Source: [tasks/01-toolchain-green.md](../tasks/01-toolchain-green.md)

## D16 · 2026-12-12 · The first unit is the Node floor check

**Decision** — The first file under `src/` is `node-version.ts`: the floor read from
`engines` in `package.json`, and a numeric comparison of a version against it, for the
command to call at start.
**Rejected** — A placeholder file that exists only to have a test.
**Why** — The acceptance needs a first TypeScript file with a test, and the promise is
"I know which Node it needs". This is the smallest real piece of the runtime that serves
it, and it exercises a JSON import and a `.ts` import under type stripping.

Source: [tasks/01-toolchain-green.md](../tasks/01-toolchain-green.md)

## D17 · 2026-12-12 · A host folder is the workspace root and the list of chambers

**Decision** — Atrium runs from a host: a folder of the maintainer's, not the Atrium repository,
whose `package.json` lists `atrium` and each chamber as `workspace:*` dependencies and
whose `pnpm-workspace.yaml` points at their folders, wherever they are. The host's
lockfile is the one lockfile. Atrium mounts the host's `dependencies` that mark
themselves as chambers, and nothing else.
**Rejected** — The Atrium repository as the workspace root, with a gitignored
`chambers/` folder of links or clones and every marked workspace package mounted.
Scanning the workspace's packages instead of reading the host's dependencies.
**Why** — The maintainer chose it on 2026-12-12, from the two layouts Claude offered, both
tried in a scratch folder first. The host's `package.json` is literally a program
importing applications as libraries, and the Atrium repository names no chamber. The
other layout keeps the list of mounted chambers as gitignored state inside Atrium, close
to Deno Atrium's `chambers.json`.

Source: [tasks/02-a-chamber-is-a-package.md](../tasks/02-a-chamber-is-a-package.md)

## D18 · 2026-12-12 · A chamber marks itself with an `atrium` field and exports its module

**Decision** — A package is a chamber when its `package.json` has an `atrium` field
holding an object (empty for now). Its main export (`exports`) is a TypeScript module
whose default export is the chamber; task 03 gives that its shape.
**Rejected** — No marker: importing every dependency of the host and mounting those
whose default export looks like a chamber.
**Why** — The maintainer chose it on 2026-12-12, from the two Claude offered. A field is read
without running the package's code, so a host can depend on an ordinary library without
Atrium importing it to find out.

Source: [tasks/02-a-chamber-is-a-package.md](../tasks/02-a-chamber-is-a-package.md)

## D19 · 2026-12-12 · Fixture hosts are written and installed by the tests

**Decision** — The tests write a host into a temporary folder, with a copy of Atrium
(`package.json`, `src`, `bin`) and the fixture chambers as its workspace members, and
run `pnpm install --prefer-offline` in it (`src/test-host.ts`), using the pnpm that runs
the tests (`npm_execpath`), and remove it afterwards. The command's tests run the `bin`
that install linked for the host. The fixtures' third-party packages
are `ms` 2.1.3 and 3.0.0-canary.1, and `left-pad` 1.3.0 as a dependency that is not a
chamber.
**Rejected** — Fixture folders committed to this repository, with a lockfile of their
own. Linking this repository itself into the fixture host instead of a copy. A fixture
host without Atrium in it.
**Why** — A committed fixture under `src/` would be type-checked against packages Atrium
does not have, and would put a chamber's dependencies into Atrium's tree, which is what
the test has to show does not happen. A host's install rewrites each member's
`node_modules`, so linking this repository would leave its own install pointing into a
temporary folder that the test then deletes; a copy is what a host holds in every way
that matters here. Without Atrium in the host, nothing would show Atrium and a chamber
under one lockfile (found by the review below). The cost: the tests need pnpm, and the
registry the first time on a machine.

Source: [tasks/02-a-chamber-is-a-package.md](../tasks/02-a-chamber-is-a-package.md)

## D20 · 2026-12-12 · The `atrium` command arrives now, mounting only

**Decision** — `bin/atrium.ts`, declared as the package's `bin`, is run in a host's
folder (`pnpm exec atrium`). It refuses a Node below the floor, mounts the chambers and
prints one line per chamber. It serves nothing.
**Rejected** — Leaving the command to task 03, which serves.
**Why** — The maintainer's box needs "one install and one start" in a host, and the floor check of
task 01 was waiting for a caller.

Source: [tasks/02-a-chamber-is-a-package.md](../tasks/02-a-chamber-is-a-package.md)

## D21 · 2026-12-12 · `prepare` sets the git hook only in a folder with its own `.git`

**Decision** — `prepare` is `test -e .git && git config core.hooksPath .githooks ||
true`.
**Rejected** — Keeping `git config core.hooksPath .githooks` as it was. Asking
`git rev-parse` whether the folder is inside a repository.
**Why** — pnpm runs a workspace member's `prepare` during the host's install. In a copy
of Atrium without `.git`, the old script exited 128 and failed the whole install (seen
in the scratch run). `git rev-parse` would also answer yes for a copy inside some other
repository, and would then set that repository's hook.

Source: [tasks/02-a-chamber-is-a-package.md](../tasks/02-a-chamber-is-a-package.md)

## D22 · 2026-12-12 · Atrium reads a chamber's entry from `exports` itself

**Decision** — Atrium takes the chamber's entry from its `exports`: a string, or the
`"."`, `"import"`, `"node"` or `"default"` entry, in that order, followed one level down
when that is itself an object. A chamber with none of these is refused by name.
**Rejected** — `require.resolve` from the host, which applies the `"require"` condition
and misses a chamber that exports for `"import"` only. A module-resolution hook.
`import.meta.resolve` with a parent, which Node 26 has only behind a flag.
**Why** — A chamber is an ES module, so its entry is what an import would see. The plain
reading covers every form a chamber's `package.json` is likely to use, in a few lines.
Found by the review below.

Source: [tasks/02-a-chamber-is-a-package.md](../tasks/02-a-chamber-is-a-package.md)

## D23 · 2026-12-12 · A chamber's default export is `{ fetch }` over the Fetch API

**Decision** — A chamber's default export has `fetch(request: Request)` returning a
`Response` or a promise of one. Atrium converts between `node:http` and these types;
a chamber never sees Node's request objects. Atrium calls `fetch` with the default
export as `this`.
**Rejected** — A `node:http` request listener, `(req, res)`.
**Why** — The maintainer chose `{ fetch }` over the Fetch API on 2026-12-12, from the two Claude
offered. Every existing chamber is written this way on Deno (Dentro's `mod.ts`
already exports exactly this handler), Node 26 has the types built in, and they do not
tie a chamber to Node. Calling `fetch` with the default export as `this` is Claude's
addition, so that a chamber written as an object with methods works as it reads.

Source: [tasks/03-serve-and-dispatch.md](../tasks/03-serve-and-dispatch.md)

## D24 · 2026-12-12 · The host gives hostnames; `<name>.<domain>` by default

**Decision** — A chamber answers on `<package name>.<ATRIUM_DOMAIN>`, the part after the
`/` for a scoped package. The host's `package.json` can map any chamber to a full
hostname under `atrium.hostnames`. A hostname for a non-chamber and two chambers on one
hostname stop the start.
**Rejected** — The chamber naming its own hostname in its `atrium` field.
**Why** — The maintainer chose it on 2026-12-12, from the two Claude offered. A hostname is a
fact of the deployment: the same chamber can answer on different names in different
hosts, and Deno Atrium's `<name>.<ATRIUM_DOMAIN>` with a full-domain override carries
over. The scoped-name rule and the two refusals are Claude's, so that a typo in the map
or a clash is said at start instead of showing as a 404.

Source: [tasks/03-serve-and-dispatch.md](../tasks/03-serve-and-dispatch.md)

## D25 · 2026-12-12 · Atrium's settings from the environment, under Deno Atrium's names

**Decision** — `ATRIUM_DOMAIN` (default `localhost`), `ATRIUM_PORT` (default 443 with a
certificate, 80 without), `CERT_PATH` and `KEY_PATH` (both or neither) are read from
the environment by the command.
**Rejected** — A settings file in the host. Deno Atrium's defaults of `atrium.local`
and port 443 always.
**Why** — `docs/DENO-ATRIUM.md` marks config as ported for Atrium itself; the same names
let the server's setup carry over in phase 2. `localhost` because every `*.localhost`
name resolves to the machine itself with no `/etc/hosts` entry (checked on the Mac), so a
local run needs no setup; `atrium.local` needed one per chamber. Port 80 for plain HTTP
because 443 without TLS is no browser's default.

Source: [tasks/03-serve-and-dispatch.md](../tasks/03-serve-and-dispatch.md)

## D26 · 2026-12-12 · An unknown hostname is a 404 that reaches no chamber

**Decision** — A request whose `Host` names no chamber, the bare domain included, is
answered 404 with a one-line text body, before any chamber is called.
**Rejected** — 421 Misdirected Request; closing the connection; sending it to a default
chamber.
**Why** — As Deno Atrium did, which is what a browser and a proxy already handle. The
bare domain is Domo's in task 08.

Source: [tasks/03-serve-and-dispatch.md](../tasks/03-serve-and-dispatch.md)

## D27 · 2026-12-12 · `X-Forwarded-Proto` is trusted on plain HTTP only

**Decision** — On plain HTTP, the first value of `X-Forwarded-Proto` decides whether the
chamber's `Request` URL is `https`; only `https` counts. Over Atrium's own TLS it is
ignored. `X-Forwarded-Host` is not read.
**Rejected** — Trusting the header only from listed proxy addresses. Reading
`X-Forwarded-Host`.
**Why** — Plain HTTP is the behind-a-proxy mode, as in Deno Atrium, which trusted the
header the same way. It changes only the URL the chamber sees, not where the request
goes. A list of proxies is setup phase 1 does not need. The proxies the maintainer runs pass
`Host` through.

Source: [tasks/03-serve-and-dispatch.md](../tasks/03-serve-and-dispatch.md)

## D28 · 2026-12-12 · A failing chamber gets a 500, not a crash

**Decision** — If a chamber's `fetch` throws or returns something that is not a
`Response`, Atrium logs it with the chamber's name, method, hostname and path, and
answers 500. If a response breaks off after it has started, the connection is closed.
**Rejected** — Letting the error reach the process.
**Why** — All chambers share one process; one chamber's bug must not take the others
down.

Source: [tasks/03-serve-and-dispatch.md](../tasks/03-serve-and-dispatch.md)

## D29 · 2026-12-12 · The `node:http` to Fetch conversion is Atrium's own code

**Decision** — `src/http.ts` converts `IncomingMessage` to `Request` (headers, streamed
body) and `Response` to `ServerResponse` (status, headers, `Set-Cookie` one by one,
streamed body, no body for `HEAD`).
**Rejected** — An adapter package such as `@hono/node-server` or `srvx`.
**Why** — `node:` built-ins first, and no HTTP framework in the core. The conversion is
small, and owning it keeps the one place where chambers meet Node readable.

Source: [tasks/03-serve-and-dispatch.md](../tasks/03-serve-and-dispatch.md)

## D30 · 2026-12-12 · A request body is read as the chamber reads it, and the rest thrown away after the answer

**Decision** — `toRequest` gives the `Request` a body stream that takes each piece from
Node with `read()` only when the chamber asks, with no read ahead. When the answer has
been sent, whatever the chamber has not read is thrown away (the request is resumed with
no one listening) and the connection is kept. A read still waiting at that moment, and
any read after it, rejects with "the request body was thrown away: the chamber answered
before reading it"; a chamber never sees a cut-off body end as if it were whole. The
chamber cancelling its body only stops its reading. A client that goes away mid-body
makes the chamber's read reject.
**Rejected** — Handing the chamber `Readable.toWeb(incoming)` at once, as first built.
A lazy `Readable.toWeb`, with `Connection: close` after a body read part-way, as built
in answer to the first review. Closing the connection after any answer whose request
body had not fully arrived.
**Why** — Each was found wanting by the two reviews below. Taking the body up front
stops Node from throwing away an unread one, and a body over about 64 KB then blocked
the next request on the connection. Closing the connection while the client is still
sending makes the client's side reset, and the answer it was sent is lost, so a chamber
that read part of a body, or cancelled it, got no answer to the browser at all. A web
stream from `Readable.toWeb` can be let go of only by destroying the request, which
takes the socket with it. Reading with `read()` keeps Atrium free to stop, and throwing
the rest away after the answer is what Node itself does with a body nobody reads, so a
chamber sees one rule whether it read none, part or all of a body.

Source: [tasks/03-serve-and-dispatch.md](../tasks/03-serve-and-dispatch.md)

## D31 · 2026-12-12 · The HTTPS test makes its certificate with `openssl` at test time

**Decision** — `src/serve.test.ts` runs `openssl req -x509` into a temporary folder for
a certificate naming `*.test.local`, and trusts it as the client's CA.
**Rejected** — A test key and certificate committed to the repository.
**Why** — `.gitignore` refuses `*.pem`, and no private key belongs in the history,
throwaway or not. `openssl` is on the Mac and on any server; it is written in
`docs/SETUP.md` as a tool the tests need.

Source: [tasks/03-serve-and-dispatch.md](../tasks/03-serve-and-dispatch.md)

## D32 · 2026-12-12 · The record names no person; it says *the maintainer*

**Decision** — Records, docs and commit messages name no person. The one who runs and
owns the project is *the maintainer*, and `Maintainer:` is the actor of an acceptance
box that only the maintainer can check. The name is replaced in every file of the tree,
decision entries included: their wording changes, not their substance. Git history is
left as it is. Kept, each for its own reason: the copyright lines of `LICENSE` and of
the four planted Unities scripts (a license's holder, and files the gate refuses to see
edited); the GitHub account in the remote's and the Unities URLs (an address, not a
mention); and the title of D3, which the compiler refuses to change (the next decision).
A home-folder path inside quoted program output is written `/Users/<name>/…`: a
placeholder that reads as one, where `~/…` would pass for what the program printed.
**Rejected** — *The owner*; *the developer* (Claude develops here too, and its boxes say
`Claude:`). Only new text using the role word. Rewriting git history and force-pushing
`main`, so that every commit id changes.
**Why** — The maintainer chose the word and the in-place replacement on 2026-12-12, from
the options Claude put. The repository is public, and the records read as a diary of
one person rather than a project's.

Source: [tasks/11-the-maintainer-not-a-name.md](../tasks/11-the-maintainer-not-a-name.md)

## D33 · 2026-12-12 · Claude runs the tests; the maintainer runs the program

**Decision** — As D3, in the words of the decision above: Claude runs the tests and the
type check and reports what they printed, and that run is the check; the maintainer runs
Atrium and says whether a feature works.
**Rejected** — Retitling D3 in task 00 and in `docs/DECISIONS.md` by hand, as a one-off
exception to "a compiled decision is never retitled".
**Why** — The compiler refuses a retitle, and the rule it keeps is what makes a decision
number stable. The maintainer chose to supersede on 2026-12-12. D3's title keeps the name;
its body is rewritten like every other entry's.
Supersedes: D3

Source: [tasks/11-the-maintainer-not-a-name.md](../tasks/11-the-maintainer-not-a-name.md)

## D34 · 2026-12-12 · Atrium hands a chamber its services; the chamber imports only types

**Decision** — Atrium calls `start(atrium)` with the chamber's own services (`name`,
`config`, `dataDir`) and `fetch(request, { user })` with who made the request. `start` and
`stop` are optional. A chamber imports nothing from Atrium at run time: `atrium`'s
`exports` names `src/api.ts`, which holds only the types `Chamber`, `Atrium`,
`RequestContext` and `User`, and a chamber lists `atrium` among its development
dependencies for them.
**Rejected** — Functions a chamber imports and calls anywhere (`import { config } from
'atrium'`), which would have Atrium work out which chamber is calling, from one module
shared by all of them. A separate package, or a `.d.ts` file, for the types.
**Why** — The maintainer chose handing in on 2026-12-12, from the two shapes Claude
offered: a chamber can reach only its own settings and folder, and a test can hand in
its own. The types-only `exports` is Claude's: Node never loads it for a chamber, since
`import type` is erased, and the type check of the example in `docs/SPEC.md` shows it
resolves.

Source: [tasks/04-the-runtime-api.md](../tasks/04-the-runtime-api.md)

## D35 · 2026-12-12 · A chamber's settings are the environment variables named after it

**Decision** — A chamber's `config` holds every environment variable that starts with
its prefix, the prefix taken off: the package name after any `/`, upper-cased, every
character other than a letter or digit made `_`, then `_`. Atrium's own settings
(`ATRIUM_DOMAIN`, `ATRIUM_PORT`, `ATRIUM_DATA`, `CERT_PATH`, `KEY_PATH`) are never part
of it. Two chambers whose prefixes overlap, one beginning the other, stop the start with
both named.
**Rejected** — Settings in the host's `package.json` (`atrium.config`), which would put
secrets in a file likely committed. Both, with the environment winning. For overlapping
prefixes: the longest prefix winning, so that a variable silently belongs to one chamber
the maintainer may not have meant.
**Why** — The maintainer chose the prefixed variables on 2026-12-12, from the three Claude
offered; the server's existing variables, such as Dentro's `DENTRO_CONFIG`, keep their
names. Refusing overlap and leaving out Atrium's own variables are Claude's, so that no
variable is ever a setting of two chambers or of a chamber and Atrium both.

Source: [tasks/04-the-runtime-api.md](../tasks/04-the-runtime-api.md)

## D36 · 2026-12-12 · Each chamber's data folder is under the host's `data`

**Decision** — A chamber's `dataDir` is `<data folder>/<package name after any />`. The
data folder is `data` in the host's folder, or `ATRIUM_DATA` (a relative path taken from
where Atrium is started). Atrium makes the chamber's folder before its `start`.
**Rejected** — `~/.local/share/atrium/<name>`, the same for every host.
**Why** — The maintainer chose it on 2026-12-12, from the two Claude offered: a host's data
stays beside the host, and on the server `ATRIUM_DATA` moves it to wherever data is kept.
Two chambers cannot share a folder: the same name after `/` would give them the same
settings prefix, which stops the start.

Source: [tasks/04-the-runtime-api.md](../tasks/04-the-runtime-api.md)

## D37 · 2026-12-12 · Chambers start before Atrium listens and stop after it closes

**Decision** — Atrium starts the chambers one at a time, in the host's order, and
listens only when all have started. A `start` that throws stops the start with
`chamber <name> failed to start`, its error as the cause, after stopping the chambers
already started. On shutdown the server stops taking connections and idle ones are
closed; a request arriving on a connection still open is answered 503 and reaches no
chamber. Every request already given to a chamber is then answered, its body sent, and
only then is each chamber stopped, last-started first; a `stop` that throws is logged by
name and the rest still stop. `close` does this once however often it is called. The
command handles `SIGINT` and `SIGTERM` from its first line: the first signal closes
Atrium and exits 0 (1 if closing the server failed, after every `stop` has still run);
one that arrives while the chambers start is kept until they have started, and then
closes them the same way; a second signal exits 1 at once with `atrium: stopped before
every chamber had stopped`.
**Rejected** — Starting the chambers at once, in parallel, which makes the order of their
start and of a failure's report vary between runs. Listening first and holding requests
until the chambers have started. Leaving the started chambers running after another's
start fails, since the process then exits without their stop. Stopping as soon as the
connections are cut, while a chamber's `fetch` still runs, so that its work lands after
its `stop` (the first version of this change did that). Waiting only for `fetch` to
settle, which cut the answer off before it was sent. A drain timeout. Ignoring a second
signal, which leaves a hung `stop` killable only by `kill -9`.
**Why** — Claude's, within the maintainer's choice of handing in. A chamber's `start` is
where it opens what its requests need, so no request may arrive before it, and none
after its `stop`. Phase 1's chambers start in well under a second, so starting them one
by one costs nothing noticeable. A response that never ends (none in phase 1) holds the
close until the second signal.

Source: [tasks/04-the-runtime-api.md](../tasks/04-the-runtime-api.md)

## D38 · 2026-12-12 · Until the login, every request is made by the stand-in `local`

**Decision** — `user` is `{ name: 'local' }` for every request until task 07 gives the
identity of whoever logged in. `User` has only `name` until a chamber needs more.
**Rejected** — A variable naming the stand-in; the name of the account running Atrium,
which would put a real person's name into chambers' pages and the tests' output.
**Why** — Claude's. The box needs a chamber to get an answer, and task 07 replaces how
the answer is found, not its shape; a fixed name is the least to replace.

Source: [tasks/04-the-runtime-api.md](../tasks/04-the-runtime-api.md)

## D39 · 2026-12-12 · A chamber is developed in a host; `atrium dev` is typed there

**Decision** — As D7 in everything but where a chamber is run while it is written. A
chamber is handed Atrium's services as well as being called by it, has no server code of
its own, and runs under Atrium on every machine; there is no mode in which it runs
without Atrium. What changes: a chamber is always a member of a host, on the machine it
is written on as on the server. `atrium dev` is typed in the host's folder, not the
chamber's: it is the host's own start, with a stand-in identity and a restart when a
file changes, and it mounts every chamber the host lists. A chamber has no install and
no lockfile of its own; its dependencies, its tests and its type check use the host's
install.
**Rejected** — `atrium dev` in the chamber's own folder, mounting it from there (D7 as
written): a second way of mounting, the `atrium` command on the machine's `PATH`, the
types written into the chamber as a file, and dependency versions that can differ
between the chamber's lockfile and the host's. `atrium dev` writing a hidden host around
the chamber and installing it at every start. Atrium published as a package, to a
registry or by a git tag, so that a chamber could depend on it alone. Carried from D7:
Deno Atrium's contract, where a chamber was a `fetch` handler and Atrium only called it;
a runtime API that stays optional so that a chamber can also run alone.
**Why** — The maintainer chose it on 2026-12-12, from the three ways Claude put: "that's
what the original 'vision' was all about, not running 'atrium dev' from the 'chamber'".
On a chamber that cannot be run alone: "that's like 'you can't run express on its own'";
a wrapper can be written if one is ever wanted. "In the chamber's directory" in D7 and
in this task's first promise was not the maintainer's wording. With one way of mounting,
the machine a chamber is written on and the server do run the same code, on one
lockfile, which D7 claimed and a chamber mounted from its own folder would not have
given. Not yet tried: that a restart on change sees an edit in a chamber's folder
through the host's link.
Supersedes: D7

Source: [tasks/05-atrium-dev.md](../tasks/05-atrium-dev.md)

## D40 · 2026-12-12 · A host points at the checkouts the work is done in

**Decision** — On the machine chambers are written on, the host's `pnpm-workspace.yaml`
names the development checkouts themselves, such as `~/dev/Atrium` and `~/dev/Dentro`.
The host's install owns their `node_modules`, and stays the only install they have. D17
and D34 stand as written.
**Rejected** — The host holding copies of its own (clones or git worktrees beside it),
which keeps the checkouts' own installs and shows a change only once it is committed and
pulled. `link:` dependencies in place of a workspace, which gives each chamber its own
lockfile and its own copy of every shared package, and so gives up the one tree of D6.
**Why** — Follows from the decision above. A host's install replaces each member's
`node_modules` (found in task 02), so a checkout serves one install at a time; that is a
cost only where a checkout also has an install of its own, and now none does. For the
same reason D34's `atrium` among a chamber's development dependencies holds: as
`workspace:*` it installs only inside a host (tried alone on 2026-12-12 with pnpm
10.25.0, the install stops with `ERR_PNPM_WORKSPACE_PKG_NOT_FOUND`), and inside a host
is the only place a chamber is installed. Open: whether the server's host uses the same
layout or checkouts of its own (phase 2), and whether the host folder becomes a
repository, since its lockfile now fixes every chamber's versions.

Source: [tasks/05-atrium-dev.md](../tasks/05-atrium-dev.md)

## D41 · 2026-12-12 · `atrium dev` watches folders itself and starts a new process

**Decision** — `atrium dev` runs the plain command as a child process and watches, with
`fs.watch`, each chamber's own folder, Atrium's `src` and `bin`, and the host's
`package.json`. A change stops the child with `SIGTERM`, so the chambers' `stop` runs,
and starts another. Paths under `node_modules` and `.git` are not counted. A start that
fails is left stopped until the next change.
**Rejected** — `node --watch`, which watches only the modules a program imported: a
file a chamber reads at its start, and a chamber that failed to load and so imported
nothing, would not be watched. `node --watch-path` on the chambers' folders, which
cannot leave out `.git`, where a mere `git status` writes. Importing the changed chamber
again inside the running process, which is "updating a chamber while Atrium keeps
running" and not in scope (D11).
**Why** — Claude's. The promise is a restart "when I change a file", any file of a
chamber. A new process is what a start on the server is, so nothing of the old chamber
survives into the new one. The cost is a chamber that writes into its own folder, which
would start itself again; `dataDir` is where a chamber writes, and the spec says so.

Source: [tasks/05-atrium-dev.md](../tasks/05-atrium-dev.md)

## D42 · 2026-12-12 · `atrium dev` listens on port 8000

**Decision** — Under `atrium dev`, `ATRIUM_PORT` defaults to 8000; set, it is used as it
is. The plain command keeps 80, or 443 with a certificate.
**Rejected** — 80, the plain command's default.
**Why** — The maintainer took 8000 when Claude asked on 2026-12-12. Port 80 is a
browser's default and right for a server; on the machine chambers are written on, other
things want it.

Source: [tasks/05-atrium-dev.md](../tasks/05-atrium-dev.md)

## D43 · 2026-12-12 · The child runs in its own process group

**Decision** — `atrium dev` starts the child detached, in a process group of its own,
and passes `SIGINT` and `SIGTERM` on to it; `SIGHUP` (the terminal closed) is passed on
as `SIGTERM`. `atrium dev` exits with the child's exit code.
**Rejected** — The child in the same group. A Ctrl-C in a terminal goes to every process
of the group, so the child would get it once from the terminal and once passed on, and
it takes a second signal to mean "end at once" (D37): the chambers' `stop` would be cut
short on every Ctrl-C. Not passing `SIGINT` on, which leaves `kill -INT` of `atrium dev`
with a child that never stops.
**Why** — Claude's. The child gets each signal once, so the first Ctrl-C stops the
chambers and the second ends a stop that hangs, as for the plain command. The cost: if
`atrium dev` itself is killed with `SIGKILL`, the child is left running and holds the
port until it is stopped by hand.

Source: [tasks/05-atrium-dev.md](../tasks/05-atrium-dev.md)

## D44 · 2026-12-12 · The command refuses an argument it does not know

**Decision** — `atrium` takes no argument or `dev`. Anything else stops it with
`atrium: unknown arguments: …` and exit 1.
**Rejected** — Ignoring arguments, as before `dev` existed.
**Why** — Claude's. With one argument that means something, a mistyped one (`atrium
dve`) would otherwise start the plain command on port 80 without a word.

Source: [tasks/05-atrium-dev.md](../tasks/05-atrium-dev.md)

## D45 · 2026-12-12 · Every workspace member the host depends on is watched, chamber or not

**Decision** — `atrium dev` watches the folder of each of the host's `dependencies` whose
link in the host's `node_modules` leads outside any `node_modules`, which is what a
workspace member is; Atrium's own folder is left to its `src` and `bin`. It does not ask
whether the package is a chamber. The host's `package.json` is watched through the
host's folder, without its subfolders and for that one name. This replaces "each
chamber's own folder" in the watcher's decision above; the rest of it stands.
**Rejected** — Watching the folders `findChambers` gives, as first built: finding out
that a package is a chamber means reading its `package.json`, so one saved broken, or
one dependency not installed, left every chamber unwatched. Keeping the folders of the
last start that worked, which has none when the first start fails. Watching the host's
`package.json` as a file, which is lost when the file is deleted and written again.
Watching the host's lockfile or `node_modules` so that an install starts Atrium.
**Why** — Claude's, in answer to the first item of the review below. A workspace member
that is not a chamber is the maintainer's own code that a chamber imports, so a change
to it is a change to what runs. An install is left unwatched because it rewrites
`node_modules` in many steps, and Atrium started in the middle of one would fail; the
spec says to save a file or start `atrium dev` again.

Source: [tasks/05-atrium-dev.md](../tasks/05-atrium-dev.md)

## D46 · 2026-12-12 · `atrium dev` takes a free port, once per run

**Decision** — With no `ATRIUM_PORT`, `atrium dev` asks the system for a free port when
it starts, and gives that port to every start of Atrium in that run. `ATRIUM_PORT`, set,
is used as it is. No port number is written into Atrium for `atrium dev`.
**Rejected** — 8000 as the default (D42). `ATRIUM_PORT=0` handed to each start, which
gives a new port at every saved file and takes the open page away. Refusing to start
without `ATRIUM_PORT`.
**Why** — The maintainer, on 2026-12-12: for development "keep it open and random", and
where a port matters it is configured. D42's reason was wrong about the choice: 8000 and
80 were the only two Claude offered, the maintainer picked between them without
preferring either, and neither was asked for. A fixed number can be taken by something
else on the machine; a free one cannot. The port is taken once because the browser has
the page open at that address. The costs, both in the spec: the address differs from
one run to the next, and a page's own storage in the browser is kept per port. Between
the system giving the port and Atrium listening on it, something else could take it;
Atrium then says the port is in use and waits for the next change.
Supersedes: D42

Source: [tasks/05-atrium-dev.md](../tasks/05-atrium-dev.md)

## D47 · 2026-12-15 · The spec's chamber example keeps `satisfies`; the guide shows how to test one

**Decision** — `docs/SPEC.md` goes on writing a chamber as `export default { … }
satisfies Chamber`. A chamber's test that calls it as Atrium does assigns the import to
a variable typed `Chamber` first; `docs/deno-app-to-chamber.md` shows that pattern.
**Rejected** — changing the spec's example to an annotated `const chamber: Chamber = { … }`
exported by name; a helper in Atrium (`defineChamber`) that widens the type.
**Why** — `satisfies` gives the chamber's own code the narrow types it wrote (a
one-argument `fetch` stays one-argument, `start` is known to exist), which is what the
chamber wants; only a test that stands in for Atrium needs the contract's wider type,
and one typed line gives it. A helper would be the first thing a chamber imports from
Atrium at run time, where the spec has it import types only.

Source: [tasks/06-dentro-as-a-chamber.md](../tasks/06-dentro-as-a-chamber.md)

## D48 · 2026-12-19 · The review's tasks are done before the login

**Decision** — Tasks 12 to 17 are taken before task 07, starting with 12. Tasks 07 to 10
follow them in their own order.
**Rejected** — File-name order, which puts them after the final run of task 10. Taking
only task 12 first and the rest after the login.
**Why** — The maintainer, in the chat on 2026-12-19, after reading the review. The login
is built on the server, the lifecycle and the request conversion these tasks correct,
and the final run closes the phase, so nothing found before it may come after it.

Source: [tasks/12-who-can-reach-atrium.md](../tasks/12-who-can-reach-atrium.md)

## D49 · 2026-12-19 · Atrium listens on the loopback unless it is told otherwise

**Decision** — With no address given, `atrium` and `atrium dev` both listen on the
loopback, so only the machine itself reaches a chamber. The server, or any machine whose
chambers are meant to be reached from outside, says so.
**Rejected** — The loopback for `atrium dev` only, with plain `atrium` on every
interface as before and as Deno Atrium did. The loopback when serving plain HTTP and
every interface when given a certificate.
**Why** — The maintainer chose it on 2026-12-19, from the three Claude offered. Being
reachable from a network is then always something someone wrote down, under either
command, and there is no rule to remember about which case is open. The cost is one
setting on the server in phase 2, and on any machine whose proxy runs elsewhere.

Source: [tasks/12-who-can-reach-atrium.md](../tasks/12-who-can-reach-atrium.md)

## D50 · 2026-12-19 · `ATRIUM_ADDRESS` holds one IP address; the default is `127.0.0.1`

**Decision** — The setting is `ATRIUM_ADDRESS`, read from the environment like the
others and never part of a chamber's `config`. It holds the IP address of one interface;
empty counts as not set; anything that is not an IP address stops the start with
`ATRIUM_ADDRESS is not an IP address: <value>`. The default is `127.0.0.1` alone, not
`::1` as well. The command's last line names the address: `listening on <address> port
<port>`.
**Rejected** — `ATRIUM_HOST` and `ATRIUM_LISTEN` as the name. Accepting a name such as
`localhost`. Listening on both loopback addresses by default, which takes two servers.
**Why** — The maintainer chose the name on 2026-12-19, from the three Claude offered:
"host" already means the folder Atrium runs from, and hostnames are how chambers are
found. The rest is Claude's. A name is looked up at each start and can come to mean
another interface, and `localhost` gives two addresses of which Node would take one. On
the Mac `localhost` and `<name>.localhost` resolve to `127.0.0.1` first and `::1` second
(read with `dns.lookup` on 2026-12-19), so one server on `127.0.0.1` is where a browser
arrives; a client that tries only `::1` is refused, and sets `ATRIUM_ADDRESS=::1` or
uses the other address. The line says the address because where Atrium listens is now
something a person may have set wrong.

Source: [tasks/12-who-can-reach-atrium.md](../tasks/12-who-can-reach-atrium.md)

## D51 · 2026-12-19 · Under `atrium dev` a stop waits one second for open responses, then cuts them

**Decision** — A stop may have a limit: `ATRIUM_STOP_WAIT`, in seconds, read from the
environment like Atrium's other settings and never part of a chamber's `config`. Unset,
a stop waits for every request already given to a chamber to be answered, as task 04
decided, and a second signal is the way out. `atrium dev` sets it to `1` for the Atrium
it starts, unless it is set already; so a save, and Ctrl-C, wait one second and then cut
what is still open. This narrows D37 (task 04, "Chambers start before Atrium listens and
stop after it closes"), which rejected a drain timeout: that rejection now holds only
while the variable is unset. Plain `atrium` with `ATRIUM_STOP_WAIT=5` cuts what is open
after five seconds, stops the chambers and exits 0. The rest of D37 stands.
**Rejected** — A limit for the plain command by default (10 seconds), which would
supersede D37's rejection outright. Cutting every connection at once under
`atrium dev`, with no wait: a request a chamber is still working on could then finish
after that chamber's `stop`. Handing the limit to the Atrium that `atrium dev` starts by
something the plain command does not read for itself, an argument or a variable not in
the spec, so that the plain command could never be given one.
**Why** — The maintainer chose it on 2026-12-19, from the three Claude offered. A change
has no second signal, so under `atrium dev` a response that never ends held the restart
for good. One second lets an ordinary request finish, which keeps "no request after
`stop`" for everything but what is cut. The plain command is left as decided: what stops
Atrium on the server, and how long that waits, is phase 2's to know. A setting is how
the limit reaches the Atrium that `atrium dev` starts, as `ATRIUM_PORT` does, and it
leaves the server able to set one without a change here.

Source: [tasks/13-a-response-that-never-ends.md](../tasks/13-a-response-that-never-ends.md)

## D52 · 2026-12-19 · What the limit cuts, and what it leaves

**Decision** — When the limit has passed with requests unanswered, Atrium prints
`atrium: <n> request(s) not answered after <s> s; their connections are cut`, closes
every connection, gives the cut requests 100 ms to finish, and then stops the chambers
whether or not they have. A value that is not a number from 0 to 3600 stops the start
with `ATRIUM_STOP_WAIT is not a number of seconds: <value>`; empty, or only spaces, counts
as not set; `0` cuts at once.
**Rejected** — Waiting, after the cut, until every cut request has finished: a chamber
whose `fetch` never settles would hold the stop as the open response did. No wait after
the cut at all: a chamber's body stream is cancelled by the cut a moment later, and its
`cancel` would then arrive after its `stop`.
**Why** — Claude's. With a limit, a stop has to end; a request still unanswered when it
has passed, slow or never to be answered, is what the limit exists for, so it is the one
case where a `stop` may run while a `fetch` is pending, and the spec says so. The 100 ms is not a setting: it only orders `cancel`
before `stop` for a chamber that answers the cut at once, which the test shows.

Source: [tasks/13-a-response-that-never-ends.md](../tasks/13-a-response-that-never-ends.md)

## D53 · 2026-12-19 · The plan itself says the review's tasks come before the login

**Decision** — The order D48 set is also a milestone, so that `docs/PLAN.md` shows it:
task 07 is not started until tasks 12 to 17 are done. D48 stands as written.
**Rejected** — Leaving the order in D48 alone. Renaming the task files so that file-name
order gives it.
**Why** — The maintainer asked on 2026-12-19, when pausing after task 13, whether a
later session would know not to take up task 07 first. The plan lists its steps by file
name, so task 07 is the first open step a reader meets, and D48 is one entry among fifty
in another file. A milestone is the one way a line reaches the plan. Renaming would
break every reference to tasks 07 to 10 in the records. This entry is in task 14 because
that is the next task to be worked; it changes nothing in what task 14 builds.
Milestone: Before 07: tasks 12 to 17 are done, by D48; the next open one of them is the next step.

Source: [tasks/14-a-chamber-that-throws-outside-fetch.md](../tasks/14-a-chamber-that-throws-outside-fetch.md)

## D54 · 2026-12-20 · A chamber's error outside `fetch` is logged and Atrium goes on; Atrium's own stops it

**Decision** — An uncaught exception, or a promise rejected with nothing handling it,
that a chamber's code set going is printed with its stack under the chamber's name
(`chamber <name> failed outside fetch: an uncaught exception`, or `… a rejected promise
that nothing handles`), and Atrium goes on serving every chamber; the chamber is neither
stopped nor started again. One that no chamber's code set going is Atrium's own: it is
printed with its stack (`atrium: <the same words> outside any chamber; stopping every
chamber and ending`), every chamber's `stop` runs as on a signal, and the command exits
1. One of these while a stop is already under way is printed and the stop goes on, to
exit 1; one while the chambers are still starting is kept, as a signal is, until they
have started. A signal still ends a stop that hangs: the second, where a signal
started the stop; the first, where an error of Atrium's own did, since that stop is
already under way.
**Rejected** — Stopping every chamber in order and exiting 1 on any such error, a
chamber's included. Logging and going on for every such error, Atrium's own included.
**Why** — The maintainer chose it on 2026-12-20, from the three Claude offered. It is
what D28 (task 03, "A failing chamber gets a 500, not a crash") already does for a throw
inside `fetch`, for the same reason: the chambers share one process, and under plain
`atrium` nothing starts it again, so one chamber's failing timer would otherwise leave
every chamber down until someone noticed. What a chamber's own state is after its error
is that chamber's to deal with, as it is after a 500. An error of Atrium's own is
different: Node's documentation says a process is not safe to carry on after an uncaught
exception, and for Atrium's own code nobody can say what was left half-done, so it ends,
in order and saying why.

Source: [tasks/14-a-chamber-that-throws-outside-fetch.md](../tasks/14-a-chamber-that-throws-outside-fetch.md)

## D55 · 2026-12-20 · Atrium knows whose error it is by running each chamber's code under its name

**Decision** — A new unit, `src/faults.ts`, holds one `AsyncLocalStorage` from
`node:async_hooks`. The loading of a chamber's module, its `start`, its `stop` and each
call of its `fetch` run inside it under the chamber's name (`asChamber`); the two
handlers in `bin/atrium.ts` ask it whose code set the failing work going
(`chamberRunning`). The context was Claude's finding; the task's context doubted that a
chamber could be named at all.
**Rejected** — Naming the chamber from the paths in the error's stack. Printing the error
with no chamber's name.
**Why** — Claude's. Tried on Node 26.15.0 on 2026-12-20, with a chamber failing in a
timer and in an unhandled rejection set going while its module loaded, in `start` and in
`fetch`, and in an `error` event with no listener: in all eight runs the handler read
the chamber's name from the context. The stack named the chamber's folder in seven; it
cannot where what is thrown or rejected is not an `Error`, or where the frames are all
in a dependency, and without a name the first decision has nothing to tell a chamber's
error from Atrium's by. Where the context is wrong, as far as was found: a listener keeps
the context of the code that registered it (a signal handler registered by a chamber
carried its name), so work is put to the chamber that set it going, not to the one whose
function happens to be called; and code of Atrium's that runs while a chamber's context
is current, such as the request body's stream as the chamber reads it, would be put to
that chamber. The second means a fault of Atrium's own there is logged and survived
instead of ending Atrium; it is taken as the cost of the first decision.

Source: [tasks/14-a-chamber-that-throws-outside-fetch.md](../tasks/14-a-chamber-that-throws-outside-fetch.md)

## D56 · 2026-12-21 · `request.signal` aborts when the connection closes before the whole answer has gone out

**Decision** — `toRequest` gives each `Request` a signal of its own and aborts it when
Node says the response's connection has closed while the response is not finished. That
is the client leaving while the chamber is still working or part-way through the
response, and also the two closings that are Atrium's: a stop that cuts the connection
after `ATRIUM_STOP_WAIT`, and the close after a chamber's own body stream has failed.
After a whole answer the signal never aborts.
**Rejected** — Aborting only where the client closed the connection, leaving out
Atrium's own two closings. Aborting at the end of every request, answered or not.
**Why** — Claude's. What a chamber uses the signal for is to stop working for nobody,
and in all three cases nobody is left to answer; a chamber told of the client's leaving
but not of the stop's cut would go on working into its own `stop`. A signal that also
aborts after a whole answer would make every listener ask which of the two it was, and
the acceptance asks that it does not.

Source: [tasks/15-the-client-went-away.md](../tasks/15-the-client-went-away.md)

## D57 · 2026-12-21 · Which end failed first says whether the client left or the chamber's stream broke

**Decision** — `sendResponse` now answers whether the whole response went out. It
watches both ends of the copy: if the connection closes, unfinished, before the
chamber's body stream has failed, it answers no, and `src/serve.ts` logs one line,
`response to <method> <hostname><path> not completed: the connection closed first`, on
stderr with no error. If the body stream fails first, it throws that error as before,
and the line `response to … broke off` with the error is unchanged. A response whose
connection has already closed when the chamber answers has its body cancelled and is
logged the same one line.
**Rejected** — Telling them apart by the error's code (`ERR_STREAM_PREMATURE_CLOSE`,
`ERR_STREAM_UNABLE_TO_PIPE`, `ECONNRESET`). Not logging a closed connection at all.
Replacing `pipeline` with a copy loop of Atrium's own that knows which side it was on.
**Why** — Claude's. When one end fails Node closes the other, so both cases end in an
error about a closed stream, and a chamber whose stream passes on an upstream's failure
can carry the very same codes; the order of the two events is the one thing that differs
(the tests show both orders). The line is kept because the acceptance asks for one, and
because a stop's cut and a chamber answering nobody are worth a line; it says "the
connection closed" and not "the client went away", since a stop's cut ends the same way.
`pipeline` has been through the two reviews of task 03 and the body tests rest on it.

Source: [tasks/15-the-client-went-away.md](../tasks/15-the-client-went-away.md)

## D58 · 2026-12-21 · The new tests are in `src/http.test.ts`

**Decision** — The four tests of this task are a new file, `src/http.test.ts`, with a
fixture host of its own; they reach `src/http.ts` through the server, as the tests in
`src/serve.test.ts` do.
**Rejected** — Adding them to `src/serve.test.ts`.
**Why** — Claude's. That file is 459 lines, past the 400 at which a file is split, and
what the tests are about, the signal and which end failed, is in `src/http.ts`. The one
line they also check is printed by `src/serve.ts`; moving the body tests of task 03 out
of `src/serve.test.ts` to join them was not done, because the acceptance asks that they
pass unchanged.

Source: [tasks/15-the-client-went-away.md](../tasks/15-the-client-went-away.md)

## D59 · 2026-12-21 · A chamber that throws what its aborted signal gave it has not failed

**Decision** — When a chamber's `fetch` throws, and its request's signal is aborted, and
what was thrown is that signal's own reason (the same object), `src/serve.ts` does not
log `chamber <name> failed on …`. The one line for the closed connection follows as for
any other. Everything else a chamber throws, before or after its client has gone, is
logged as its failure as before.
**Rejected** — Leaving it as a failed `fetch` and saying so in the spec. Taking any
error thrown after the abort for the chamber heeding it. Going by the error's name,
`AbortError`.
**Why** — Claude's, in answer to the review of 2026-12-21 below. The signal exists so
that a chamber can stop, and throwing its reason is how `throwIfAborted()` and a `fetch`
handed the signal stop; a stack per closed tab for exactly those chambers is what the
task's promise is against. Only the signal's own reason is taken, because an error of
the chamber's own that happens to come after the client left is still a fault to see,
and an `AbortError` by name can come from a signal of the chamber's own, such as a
timeout on an upstream, which is its failure.

Source: [tasks/15-the-client-went-away.md](../tasks/15-the-client-went-away.md)

## D60 · 2026-12-21 · A `Host` header no URL can be made of is answered 400 before any chamber is chosen

**Decision** — `src/serve.ts` asks, after the check for a stop under way and before the
hostname is looked up, whether `http://<Host header>/` parses as a URL. If not, the
answer is 400, `The Host header names no host: <header>`, as plain text, and nothing is
logged. A request with no `Host` header at all (HTTP/1.0) is not asked and goes on as
before.
**Rejected** — Catching the throw of `new Request` inside the chamber's branch and
answering 400 there: it would cover only a header whose hostname happens to name a
chamber, and the same header naming none would still be a 404. Logging the request: it
is the client's error, and a line per malformed request would let anyone fill the log.
**Why** — Claude's. The acceptance asks for a 400 with no line naming a chamber; asking
the header before the hostname is used makes the answer the same whichever chamber the
hostname seems to name.

Source: [tasks/16-faults-at-the-edges.md](../tasks/16-faults-at-the-edges.md)

## D61 · 2026-12-21 · A `package.json` that does not parse is named by its real path, and stays a `SyntaxError`

**Decision** — `readPackageJson` in `src/chambers.ts` catches what `JSON.parse` throws
and throws a `SyntaxError` of its own, `<real path of the file> does not parse: <what
JSON.parse said>`. The command prints it after `atrium: `, as it prints every error that
stops the start. A dependency's file is named in its own folder, not through the link in
the host's `node_modules`.
**Rejected** — An error class of Atrium's own for it. Naming the dependency by its
package name rather than its file. Naming the path through `node_modules`.
**Why** — Claude's. `atrium dev` already waits out a host's `package.json` that throws a
`SyntaxError` as a file still being edited (task 05); keeping the class keeps that
without a change to `src/dev.ts`. The real path is the file the person opens to repair
it, and the one `atrium dev` watches.

Source: [tasks/16-faults-at-the-edges.md](../tasks/16-faults-at-the-edges.md)

## D62 · 2026-12-21 · Every setting of Atrium's given as an empty string is one not given; a port is digits

**Decision** — In `readServeOptions` an empty `ATRIUM_DOMAIN`, `ATRIUM_PORT`,
`ATRIUM_ADDRESS`, `ATRIUM_DATA`, `CERT_PATH` or `KEY_PATH` is taken as not set and gets
its default; `ATRIUM_STOP_WAIT` keeps its own rule, where only spaces is not set too. A
set `ATRIUM_PORT` must be digits only, up to 65535. `devEnv` in `src/dev.ts` reads them
the same way: an empty `ATRIUM_PORT` gets the free port, and an `ATRIUM_STOP_WAIT` that
the command would take for unset gets `1`.
**Rejected** — Only `ATRIUM_PORT` and `ATRIUM_DOMAIN`, as the context names them: the
spec's sentence that an empty setting is an unset one would then be untrue of
`CERT_PATH` and `KEY_PATH`, where an empty value failed on reading a file named `''`,
and under `atrium dev` an empty `ATRIUM_PORT` would have become port 80. Taking only
spaces as unset for every setting.
**Why** — Claude's. `export ATRIUM_PORT=` in a shell, or a line left blank in a service
file, means "not this one"; one rule for all of them is the one a person can remember.
`Number()` takes `1e3`, `0x50`, `' 80'` and `''`, so a test of digits is what says the
value is a port number as written.

Source: [tasks/16-faults-at-the-edges.md](../tasks/16-faults-at-the-edges.md)

## D63 · 2026-12-21 · The plain command stops on `SIGHUP` as on `SIGINT`; `atrium dev` is left as it is

**Decision** — `bin/atrium.ts` gives `SIGHUP` the same handler as `SIGINT` and
`SIGTERM`: the first stops the chambers and exits 0, a second ends a stop that hangs.
`atrium dev` goes on passing `SIGHUP` to its child as `SIGTERM`.
**Rejected** — Passing `SIGHUP` on unchanged under `atrium dev` now that the child
handles it: the same stop either way, and a change to `src/dev.ts` that nothing asks for.
Other signals (`SIGQUIT`), which task 04's review set aside.
**Why** — Claude's. A closed terminal is the one case the context names, and it now
ends both commands the same way.

Source: [tasks/16-faults-at-the-edges.md](../tasks/16-faults-at-the-edges.md)

## D64 · 2026-12-21 · `atrium dev` leaves out a `.DS_Store`, and no other file by name

**Decision** — `isIgnored` in `src/dev.ts` also leaves out any path with a part named
`.DS_Store`.
**Rejected** — A list of other files editors and systems write (`*.swp`, `*~`,
`Thumbs.db`). Reading a chamber's `.gitignore`.
**Why** — Claude's. The Finder's file is the one the context found, written on merely
opening a folder; an editor's backup file is written on a save, when a start again is
what was wanted anyway. A `.gitignore` also leaves out files a chamber reads at start,
such as a local settings file.

Source: [tasks/16-faults-at-the-edges.md](../tasks/16-faults-at-the-edges.md)

## D65 · 2026-12-21 · The spec is changed, not `mountChambers`: a front-only chamber waits for task 09

**Decision** — `docs/SPEC.md` now says that a front-only chamber arrives with task 09,
and until then a chamber with no `fetch` stops the start with a line naming it, which is
what `mountChambers` does and goes on doing.
**Rejected** — `mountChambers` accepting a chamber with no `fetch` now and answering
every request to it 404: a chamber that serves nothing until task 09 gives it files to
serve, and a design for it before the task that builds it, where D9 says it gets none.
**Why** — Claude's. Task 09 decides how a chamber's static files are served, and with it
what a chamber without handlers is; until then the true sentence is the one about the
code.

Source: [tasks/16-faults-at-the-edges.md](../tasks/16-faults-at-the-edges.md)

## D66 · 2026-12-21 · Nothing is changed for a Node below the floor

**Decision** — The floor check stays where it is, in `bin/atrium.ts`. Run on Node 24 it
prints the floor; on a Node that cannot strip types it cannot run, and Node's own error
names the `.ts` file. Both are preceded by pnpm's warning at install, which names the
floor.
**Rejected** — A launcher in plain JavaScript, named by the `bin` of `package.json`,
that checks the floor and only then imports `bin/atrium.ts`. Setting `engine-strict` so
that the install refuses: that is a setting of the host's, not of Atrium's.
**Why** — Claude's. The Node lines that cannot strip types (before 22.18, and 23.0 to
23.5) are out of support or about to be, and whoever runs one has been told at install,
in one line, which Node Atrium wants. A launcher would be the one JavaScript file of the
runtime, a second entry to keep in step with the first, for that case alone.

Source: [tasks/16-faults-at-the-edges.md](../tasks/16-faults-at-the-edges.md)

## D67 · 2026-12-21 · The new tests go where the cases already are

**Decision** — The `Host` test is in `src/http.test.ts`, with that file's fixture
chamber; the settings cases are added to the settings test in `src/serve.test.ts`; the
`package.json` and `SIGHUP` tests are in `bin/atrium.test.ts`; the `.DS_Store` and
`devEnv` cases are added to their tests in `src/dev.test.ts`.
**Rejected** — A test file of this task's own; a new test in `src/serve.test.ts` for the
`Host` header.
**Why** — Claude's. `src/serve.test.ts` is already past the 400 lines at which a file is
split (task 15's decision on its tests); a dozen lines in its one settings test keep
every case of a setting in one place, while a new fixture host there would add a test of
its own. `src/http.test.ts` already reaches the server with raw sockets, which a `Host`
header of port 99999 needs.

Source: [tasks/16-faults-at-the-edges.md](../tasks/16-faults-at-the-edges.md)

## D68 · 2026-12-21 · The host's folder is not a repository

**Decision** — `~/atrium-host` stays a plain folder. Its `pnpm-lock.yaml`, the only file
that fixes the versions of Dentro's dependencies, is kept on the Mac alone; a host made
again resolves them anew. `docs/SPEC.md` (*The host*) says so.
**Rejected** — Making the host a git repository of its own, with its `package.json`,
`pnpm-workspace.yaml` and lockfile committed.
**Why** — The maintainer chose it on 2026-12-21, from the two put to them: "No, stays a
plain folder".

Source: [tasks/17-the-docs-and-the-host-catch-up.md](../tasks/17-the-docs-and-the-host-catch-up.md)

## D69 · 2026-12-21 · The host holds a clone of Atrium; chambers stay the checkouts they are written in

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

Source: [tasks/17-the-docs-and-the-host-catch-up.md](../tasks/17-the-docs-and-the-host-catch-up.md)

## D70 · 2026-12-21 · Where a chamber's CI runs, and whether the server's host uses checkouts, are phase 2's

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

Source: [tasks/17-the-docs-and-the-host-catch-up.md](../tasks/17-the-docs-and-the-host-catch-up.md)

## D71 · 2026-12-21 · The clone of Atrium is the server's; on the Mac the host names `~/dev/Atrium`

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

Source: [tasks/17-the-docs-and-the-host-catch-up.md](../tasks/17-the-docs-and-the-host-catch-up.md)

## D72 · 2026-12-21 · The tests take the colour codes out of what the command printed

**Decision** — `stderrOf` in `bin/atrium.test.ts`, the one place those six tests read
the command's stderr from, keeps what arrives and hands the tests the text with its
terminal codes taken out, by `stripVTControlCharacters` from `node:util`. The checks
themselves are unchanged.
**Rejected** — Starting the command in the tests with colour turned off (`FORCE_COLOR`
removed and `NO_COLOR` set in its environment): the tests would then pass whatever the
command printed with colour on, which is what a person sees in a terminal. Matching the
path with a pattern that allows codes inside it.
**Why** — Claude's. What is checked is what the command says, the line, the error and
the file in its stack; colour is how Node shows it, not part of it. `node:util` is a
built-in, so nothing is added.

Source: [tasks/18-the-tests-in-a-coloured-terminal.md](../tasks/18-the-tests-in-a-coloured-terminal.md)

## D73 · 2026-12-24 · The default domain is `atrium.localhost`

**Decision** — `ATRIUM_DOMAIN` defaults to `atrium.localhost`, so a chamber answers on
`<name>.atrium.localhost` with nothing set. The rest of D25 is unchanged and restated:
`ATRIUM_PORT` (default 443 with a certificate, 80 without), `CERT_PATH` and `KEY_PATH`
(both or neither) are read from the environment by the command.
**Rejected** — Keeping `localhost`, with the login handed from one hostname to the next
and a cookie of its own per chamber.
**Why** — The maintainer chose it on 2026-12-24, on Claude's recommendation, after the
trial above: Firefox and Chromium do not share a cookie set for `localhost` with its
subdomains, and all three browsers share one set for `atrium.localhost`. Names under it
resolve to the machine with no `/etc/hosts` entry, as D25 wanted. The hand-over would be
more code in the login, for shorter local addresses. The cost is that a chamber's local
address changes, so what a browser kept for `<name>.localhost` (`localStorage`, service
workers, bookmarks) stays at the old one; `ATRIUM_DOMAIN=localhost` still gives it.

Supersedes: D25

Source: [tasks/07-login-and-sessions.md](../tasks/07-login-and-sessions.md)

## D74 · 2026-12-24 · A session is a random id, kept by Atrium in a file

**Decision** — The cookie `atrium_session` holds 256 random bits. Atrium keeps a hash of
them, the name that logged in and when the session ends, in
`<data folder>/.atrium/sessions.json`. A session lasts seven days and is renewed when it
is used, at most once a day. The login page has a button that ends the session it is
shown to.
**Rejected** — Deno Atrium's signed token (its D15), with the name and a nonce added:
nothing to keep, but no session could be ended alone. `ATRIUM_SECRET`, which only
signing needs. Sessions in memory, which a restart would end. A database.
**Why** — The maintainer chose it on 2026-12-24, on Claude's recommendation. A cookie
copied off one machine was good for a week with no way to say otherwise (old task 07).
The hash is so that whoever reads the file, or a backup of it, cannot log in with it.

Source: [tasks/07-login-and-sessions.md](../tasks/07-login-and-sessions.md)

## D75 · 2026-12-24 · A chamber is public only where the host says so

**Decision** — The host's `atrium.public` names the chambers served without a login. A
chamber on a hostname outside `ATRIUM_DOMAIN` that is not named there stops the start,
under `atrium dev` as well.
**Rejected** — Deno Atrium D16: public because the hostname is outside the domain. The
chamber saying it of itself.
**Why** — The maintainer chose it on 2026-12-24, on Claude's recommendation. The cookie
cannot reach another domain, so such a chamber is public or useless, and which is said
rather than guessed from a hostname. An app under the domain can be public too, which
the promise asks. It is a fact of the deployment, as the hostname is (D24).

Source: [tasks/07-login-and-sessions.md](../tasks/07-login-and-sessions.md)

## D76 · 2026-12-24 · A chamber lists the paths it serves without a login

**Decision** — A chamber's own `atrium.public` lists whole paths, served to anyone for
`GET` and `HEAD`.
**Rejected** — Deno Atrium D11: images, fonts and three file names, in every chamber.
Reading the manifest's list of icons. Patterns.
**Why** — The maintainer chose it on 2026-12-24, on Claude's recommendation. By extension,
every picture a chamber serves was readable by anyone, which nobody had declared (old
task 08). Which files an installed app needs is the chamber's knowledge; the manifest
names the icons but not itself, and Atrium would have to ask the chamber for it.

Source: [tasks/07-login-and-sessions.md](../tasks/07-login-and-sessions.md)

## D77 · 2026-12-24 · No script is put into chambers' pages

**Decision** — Atrium sends a chamber's answer on as it is. A request without a session
is redirected to the login when its `Accept` names `text/html`, and answered 401 with
`X-Atrium-Login-Required: 1` otherwise.
**Rejected** — Deno Atrium's session-check script and its second, readable cookie (its
D15). Telling a page load by `Sec-Fetch-Mode` or `Sec-Fetch-Dest`.
**Why** — The maintainer chose to drop the script on 2026-12-24, on Claude's
recommendation: it held every page in memory whole, and was stored in apps' offline
copies (old tasks 13 and 14). The cost is that a page left open past its session shows
its own errors until it is loaded again; renewal with use makes that rare. The header is
Claude's choice, from the second trial above: `Accept` is the one that a service worker
leaves alone. A script that asks for `text/html` is redirected to another hostname and
its `fetch` fails.

Source: [tasks/07-login-and-sessions.md](../tasks/07-login-and-sessions.md)

## D78 · 2026-12-24 · The login is on the bare domain, and its cookie is the domain's

**Decision** — `/login` and `/logout` on `ATRIUM_DOMAIN` are Atrium's. The cookie is set
with `Domain=<ATRIUM_DOMAIN>`. After logging in, only an address on the domain is gone on
to. Someone already logged in is shown so, with a link, and is not sent on.
**Rejected** — The login's pages on every chamber's hostname, as in Deno Atrium, which
took `/login` away from the chambers. A cookie per hostname.
**Why** — Claude's. The first trial above shows one cookie reaching every chamber under
`atrium.localhost`. Where it does not (a domain of `localhost`), sending someone logged in
back to the chamber would go round without end; the page says what is so instead.

Source: [tasks/07-login-and-sessions.md](../tasks/07-login-and-sessions.md)

## D79 · 2026-12-24 · `atrium` needs a password; `atrium dev` has no login

**Decision** — `ATRIUM_USER` (default `admin`) and `ATRIUM_PASS` are the login, under Deno
Atrium's names, and `atrium` does not start without `ATRIUM_PASS`. `atrium dev` keeps the
stand-in `local` of D39, by starting its child as `atrium --stand-in`. In the code,
`startAtrium` has to be told which of the two it is. `User` is still `{ name }`; `user`
is `undefined` where someone not logged in is served.
**Rejected** — Starting without a password and serving everyone. A variable that turns
the login off, which would be passed on unseen from a shell. A stand-in name for someone
not logged in, which a chamber could take for a person.
**Why** — The maintainer chose the password and the stand-in on 2026-12-24, on Claude's
recommendation; the rest is Claude's.
Supersedes: D38

Source: [tasks/07-login-and-sessions.md](../tasks/07-login-and-sessions.md)

## D80 · 2026-12-24 · Domo is a package in `domo/`, mounted by the host like any chamber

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

Source: [tasks/08-domo.md](../tasks/08-domo.md)

## D81 · 2026-12-24 · Every chamber is told which chambers are mounted

**Decision** — `start(atrium)` is given `atrium.chambers`: each chamber's package name and
hostname, in the host's order.
**Rejected** — A call for Domo alone, as Deno Atrium's `setChambers`. A permission for it.
The scheme and port, which the page knows from its own address. A display name, which no
chamber has asked for: Domo shows the package's name.
**Why** — The maintainer chose it on 2026-12-24, on Claude's recommendation. Chambers share a
process and are trusted with each other's names; a permission would guard nothing.

Source: [tasks/08-domo.md](../tasks/08-domo.md)

## D82 · 2026-12-24 · Domo never replaces a file

**Decision** — Copying, moving, renaming and making a folder are refused where the name is
taken. A copy that fails half-way removes its half, and a move to another disk removes
the original only after the whole copy.
**Rejected** — Replacing without a word, as Deno Atrium's did. Asking whether to replace.
**Why** — The maintainer chose it on 2026-12-24, on Claude's recommendation. What was
replaced was gone, not in the trash.

Source: [tasks/08-domo.md](../tasks/08-domo.md)

## D83 · 2026-12-24 · Domo does something only when its own page asks

**Decision** — A request that is not a `GET` needs an `Origin` equal to the address it was
sent to, or it is refused with 403. Domo's page may not be shown inside another's, and
runs no script but its own files (`Content-Security-Policy`).
**Rejected** — Relying on the login: `atrium dev` has none, and a page of another chamber
sends the login's cookie. A token in the page.
**Why** — The maintainer chose it on 2026-12-24, on Claude's recommendation. A browser
sends a page's request to any site and only hides the answer, so any page open while
Atrium ran could have moved files or started a program.

Source: [tasks/08-domo.md](../tasks/08-domo.md)

## D84 · 2026-12-24 · The launcher and the trash work on macOS as well as on a Linux desktop

**Decision** — On macOS, `/usr/bin/open` and `/usr/bin/trash`, and the apps in the
Applications folders. On Linux what Deno Atrium did, with the trash's notes as the
freedesktop.org specification has them: the path percent-encoded, the date in local time.
**Rejected** — Leaving the launcher out, or porting only the Linux one. Moving files into
`~/.Trash`, which macOS guards and whose *Put Back* needs the system's own note.
**Why** — The maintainer chose it on 2026-12-24, on Claude's recommendation: the final run
(task 10) exercises on the Mac everything that was ported. The Linux half is tested here
with stand-ins for its commands, and runs for the first time in phase 2.

Source: [tasks/08-domo.md](../tasks/08-domo.md)

## D85 · 2026-12-24 · Domo has no service worker

**Decision** — The page registers none. `client/sw.js` is one that removes itself and its
copies, for a browser that still has the old Domo's at the same address.
**Rejected** — Porting the old one, which answered with its copy of the page's files until
its version was changed by hand.
**Why** — Claude's. Domo does nothing without Atrium, so there is nothing to keep for
offline, and a file changed under `atrium dev` would not have shown.

Source: [tasks/08-domo.md](../tasks/08-domo.md)

## D86 · 2026-12-24 · Domo changes one thing on the disk at a time

**Decision** — A copy, move, rename, new folder or trashing asked for while another is
under way waits until that one ends (`oneAtATime` in `domo/files.ts`). Listing a folder
does not wait.
**Rejected** — Refusing only two that want the same name, which was built first and still
lost a file put into a folder on its way to another disk. Working out which paths
touch each other, through links and letter case.
**Why** — Claude's, on the second reading's first finding. One person uses Domo, and a
queue is right for every pair of changes. The cost: a small change waits for a large
copy, and a disk that never answers holds up the rest until Atrium is started again.

Source: [tasks/08-domo.md](../tasks/08-domo.md)

## D87 · 2026-12-24 · The system's `cp` does the copying

**Decision** — `/bin/cp -a`, on macOS and Linux alike. On the file or folder itself, not
on what is in it, a lock and every access rule are taken off the copy, which could not be
put in its place with some of them. The creation date is not kept where the file was
changed since. A copy that lacks a name its original has is refused, as where a disk
takes `Notes` and `notes` for one.
**Rejected** — Node's `cp`, which leaves behind a Mac file's tags, comments and resource
fork, so that a move to another disk destroyed them. Writing down that they are lost.
**Why** — Claude's, on the second and third readings. A move to another disk destroys the
original, so what the copy leaves behind is gone; the content and the tags are not left.

Source: [tasks/08-domo.md](../tasks/08-domo.md)

## D88 · 2026-12-24 · Some Mac files are refused by a USB stick, for now

**Decision** — A file that carries a system flag which an ExFAT or FAT disk does not take
is refused there, and so is a folder it is in. Task 19 mends it. Until then two boxes of
the third review stay open: "A file is copied or moved to an ExFAT or FAT disk on the
Mac" and "A folder, with a read-only folder in it or not".
**Rejected** — Mending it here, with one more reading.
**Why** — The maintainer ruled so on 2026-12-24, on the fourth reading's one finding and
Claude's recommendation: it is a fault, but nothing is lost, and Finder can make such a
copy meanwhile.

Source: [tasks/08-domo.md](../tasks/08-domo.md)

## D89 · 2026-12-25 · Domo is committed and pushed before the maintainer has tried it

**Decision** — The scene goes in with the two review boxes of task 19 open, and with the
record's last changes, made after the fourth reading, read by nobody. The code is as that
reading found it.
**Rejected** — Waiting for the maintainer's own run, or for task 19.
**Why** — The maintainer ordered it on 2026-12-25, told of both: it is needed in the
repository.

Source: [tasks/08-domo.md](../tasks/08-domo.md)

## D90 · 2026-12-25 · Domo is the file manager; the launcher and the start page will be Lar

**Decision** — *Domo* names the file manager. The launcher, and the page the desktop
starts from, will be a separate part named *Lar*, which is not designed, not built, and
no work for now. Today's Domo keeps the launcher, the list of chambers and the bare
domain, as parity with Deno Atrium.
**Rejected** — Renaming or splitting anything now.
**Why** — The maintainer decided it on 2026-12-25, on reading the desktop wishes against
what task 08 built.
Not in scope: Lar, the launcher and the desktop's start page as a part of its own; until then Domo carries the launcher.

Source: [tasks/20-the-desktop-wishes-read.md](../tasks/20-the-desktop-wishes-read.md)

## D91 · 2026-12-25 · D83 and D86 stand, and are known to come up again

**Decision** — Neither changes now. D83 is looked at again when Domo is to be shown inside
another page, or to take something from another app. The cost of D86 is looked at when
Domo first runs on the Linux desktop.
**Rejected** — Changing either now, for wishes that are no work yet.
**Why** — The maintainer's, on 2026-12-25: the wishes were read so that the rebuild closes
no door, and nothing built has to change for them now.
Not in scope: showing Domo inside another page of the desktop, and another app handing Domo something; both run into D83.
Not in scope: what a slow or silent network folder (sshfs) does to Domo's other changes, D86's cost; looked at when Domo first runs on the Linux desktop (phase 2).

Source: [tasks/20-the-desktop-wishes-read.md](../tasks/20-the-desktop-wishes-read.md)

## D92 · 2026-12-26 · A copy is whole when flags are all that `cp` could not set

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

Source: [tasks/19-mac-files-on-a-usb-stick.md](../tasks/19-mac-files-on-a-usb-stick.md)

## D93 · 2026-12-26 · Domo takes the side files out of the copy, where they are leftovers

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

Source: [tasks/21-an-app-back-from-a-usb-stick.md](../tasks/21-an-app-back-from-a-usb-stick.md)

## D94 · 2026-12-26 · Rolldown bundles the fronts

**Decision** — `rolldown` is a dependency of Atrium, its first at run time, and bundles
inside Atrium's process.
**Rejected** — esbuild: it has an install script, and pnpm 12 ends `pnpm install` with an
error in every host until someone approves it. Vite: a server and a build of its own around
a bundler. Node's own type stripping: it bundles nothing, so a package's name would reach
the browser.
**Why** — Claude's. Tried on 2026-12-26 with pnpm 12.28.0: a folder with esbuild 0.28.2
failed its install, one with rolldown 1.6.0 did not.

Source: [tasks/09-bundling-fronts.md](../tasks/09-bundling-fronts.md)

## D95 · 2026-12-26 · A chamber names its front in package.json, and a page asks for the `.ts` file itself

**Decision** — `atrium.front` names a folder inside the package. Atrium answers a request
for a `.ts` file in it with that file bundled as JavaScript. A package with a front and no
`exports` is a front-only chamber.
**Rejected** — A folder found by its name, which would make a front of one nobody meant.
`/app.js` answered from `app.ts`: two names for one file, and a rule for when both exist.
Rewriting the page's HTML. The whole package as the front, which would serve its server code.
**Why** — Claude's. What the page says is the file that is there.

Source: [tasks/09-bundling-fronts.md](../tasks/09-bundling-fronts.md)

## D96 · 2026-12-26 · A chamber with handlers calls its front; Atrium does not go first

**Decision** — `start` is given `front(request)`, there only when `package.json` names a
front. The chamber's `fetch` sees every request and hands on what it likes.
**Rejected** — Atrium trying the front before `fetch`, or after a 404 of it: a file could
hide a handler, and the chamber could not tell. A `front` that is always there and throws.
**Why** — Claude's. The chamber calls the runtime, and the order is in its own code.

Source: [tasks/09-bundling-fronts.md](../tasks/09-bundling-fronts.md)

## D97 · 2026-12-26 · The index page answers only a request for a page

**Decision** — What is not in the front is answered with its `index.html` if `Accept` names
`text/html`, the login's own test for a page, and with 404 if not. Names that begin with a
dot are never served.
**Rejected** — Deno Atrium's `makeSpaHandler`, which answered everything missing with the
index page.
**Why** — Claude's. A missing script answered with HTML fails in the browser as a syntax
error, far from its cause.

Source: [tasks/09-bundling-fronts.md](../tasks/09-bundling-fronts.md)

## D98 · 2026-12-26 · A bundle is made once per process, and the same way under `atrium` and `atrium dev`

**Decision** — A bundle is made when first asked for and kept until Atrium stops; one that
failed is not kept. It is not minified and has no source map. A package that is not found
is an error.
**Rejected** — Bundling at every request, which on a public chamber lets anyone set the
work going. Bundling at the start, which would need a list of the entries. A second
way of bundling for `atrium dev`, which starts a new process at each change anyway.
**Why** — Claude's. What is seen while writing is what is served later.

Source: [tasks/09-bundling-fronts.md](../tasks/09-bundling-fronts.md)
