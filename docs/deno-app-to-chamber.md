# Turning a Deno app into a chamber

What an app's repository changes to run under this Atrium, written from Dentro's
conversion of 2026-12-15 (task 06; Dentro's commits `b722bae`, `c1114fb`, `935ee5e`,
`ead68d0`). The contract itself is `docs/SPEC.md`, *What a chamber is* and *What Atrium
gives a chamber*; where this page and the spec disagree, the spec is right and this page
is fixed.

Dentro needed nothing from Atrium that Atrium did not already do. The work is all in the
app's repository, and most of it is packaging: a Deno app that already uses `node:`
built-ins and a router that runs on Node keeps its code.

## Before: what Dentro was

- `mod.ts`, the module Deno Atrium imported: `export default { domain, displayName,
  fetch }`, with a top-level `await loadConfig()`.
- `main.ts`, a standalone runner around `Deno.serve`, on `DENTRO_PORT`.
- `deno.json` with an import map, tasks and formatter settings; `deno.lock`.
- Hono imported as `npm:hono@^4.13.5`, inline, because a chamber was loaded into the
  host's module graph where the app's own import map did not apply.
- Its recents list in `~/.dentro`, or wherever `DENTRO_CONFIG` said.
- Tests on `Deno.test`, with `Deno.env.set` and `Deno.removeSync`.

## The changes

1. **A host.** The app runs only inside one (`docs/SPEC.md`, *Developing a chamber*).
   Make one folder with a `package.json` listing `atrium` and the app as
   `workspace:*` dependencies and a `pnpm-workspace.yaml` pointing at both checkouts
   by relative paths. `pnpm install` there is the app's only install; it has no
   lockfile of its own. Add `node_modules/` to the app's `.gitignore`.
2. **A `package.json`.** `name` (it becomes the hostname: `dentro.atrium.localhost`),
   `"type": "module"`, `"exports"` naming the chamber's module (`./mod.ts`), and
   `"atrium": {}`. Runtime dependencies in `dependencies`; what only tests use
   (Dentro's `jsdom`) in `devDependencies`, with `atrium` as `workspace:*` for the
   types, `typescript` and `@types/node`. Scripts: `test` (`node --test` over the test
   files) and `typecheck` (`tsc -p tsconfig.json`). `engines.node` `>=26`.
3. **Imports.** `npm:<name>@<range>` becomes a plain `<name>` with the range in
   `package.json`. The reason it was inline (the host's import map) is gone, so its
   comments go too. Imports of the app's own TypeScript keep the `.ts` extension.
4. **TypeScript Node can strip.** No enums, namespaces, parameter properties or
   decorators. Dentro's `tsconfig.json` copies Atrium's: `noEmit`, `strict`,
   `erasableSyntaxOnly`, `verbatimModuleSyntax`, `allowImportingTsExtensions`,
   `module` `nodenext`, `types` `["node"]`. This is for code Node runs; a front's
   TypeScript is bundled by Atrium (`docs/SPEC.md`, *The front*, which says what a
   decorator there needs), so an app that called
   `Deno.bundle` drops that and its build script, and names its folder as `atrium.front`.
5. **The chamber's module.** Its default export is a `Chamber`:
   - drop Deno Atrium's `domain` and `displayName`; the hostname comes from the
     package name, or from the host's `atrium.hostnames`;
   - a top-level `await` that reads state moves into `start(atrium)`;
   - a file the app kept in `$HOME`, or wherever an environment variable pointed,
     moves into `atrium.dataDir`. Dentro's recents became
     `<data folder>/dentro/recent.json`, and its loader takes the file as an
     argument instead of reading `DENTRO_CONFIG`;
   - nothing reads `Deno.env` or `process.env`; a setting the app still needs comes
     from `atrium.config` (`DENTRO_X` is `config.X`);
   - paths to the app's own files resolve from `import.meta.dirname`, never the
     working directory, which is the host's folder.
6. **Standalone mode goes.** `main.ts`, `deno.json`, `deno.lock` and the `deno task`
   commands are removed; the README and `CLAUDE.md` say how the app runs now
   (`pnpm exec atrium dev` in the host). So does a CI workflow that installs the app
   on its own: the app installs only in a host that also holds Atrium, so CI for a
   chamber has to build such a host first. Dentro had none that ran and made none.
7. **Tests on `node:test`.** `Deno.test` becomes `test` from `node:test`;
   `Deno.env.set` becomes an argument or a scratch `dataDir`; `Deno.removeSync`
   becomes `rmSync` from `node:fs`, in an `after`. Keep every test; Dentro kept 121 and
   added two.
8. **Run it.** In the host, `ATRIUM_PORT=<fixed port> pnpm exec atrium dev`, then
   `http://<name>.atrium.localhost:<port>/`.

## What was not obvious

**Testing the chamber against the contract.** The spec writes a chamber as
`export default { … } satisfies Chamber`. `satisfies` checks the object but keeps its
own narrower type, so a chamber whose `fetch` takes only the request has a one-argument
`fetch`, and a test that calls it as Atrium does fails the type check
(`TS2554: Expected 1 arguments, but got 2`). Test it as Atrium sees it:

```ts
import type { Atrium, Chamber, RequestContext } from 'atrium';
import dentro from './mod.ts';

const chamber: Chamber = dentro;
const atrium: Atrium = { name: 'dentro', config: {}, dataDir, chambers: [] };
const context: RequestContext = { user: { name: 'local' } };

await chamber.start!(atrium);
const response = await chamber.fetch(new Request('http://dentro.atrium.localhost/api/recent'), context);
```

Calling `start` twice with the same `dataDir` is how a test shows that what the chamber
keeps survives a restart.

**Pending timers hold a Node test file open.** With its op and resource sanitizers off,
as Dentro's tests had them, Deno's runner ends a file when its last test finishes, even
with timers pending (with them on, the test fails instead). Node runs each test file as
its own process, which exits only when nothing is pending: nothing fails, the run just
waits. A 60-second cleanup timer in Dentro's download code held one file open for 61 s.
After converting the tests, time each file (`node --test <file>`); one that takes
seconds when its tests take milliseconds has a pending timer or open handle. Remove it
from the app if it need not be there (Dentro did), or fake it with
`mock.timers.enable({ apis: ['setTimeout'] })` from `node:test`. Dentro's suite went
from 60 s to 0.4 s.

**Node has a `localStorage` of its own.** As Deno did, Node puts a `localStorage`
accessor on `globalThis`. A test stub has to replace it with `Object.defineProperty`;
plain assignment may leave the runtime's own in place.

**An installable app names its manifest and icons.** Behind the login a browser may be
refused them, since it can ask for a manifest without the cookie. The chamber lists them
in its `package.json`: `"atrium": { "public": ["/manifest.json", "/icon-192.png"] }`.

**A service worker must not keep the way to the login.** Without a session a page's
request is answered with a redirect, and an API's with a 401. A worker that sends page
requests on and stores every answer stores that redirect as its offline page (the Cache
API took one in Safari and Firefox, task 07). Store an answer only when `response.ok`.

**A new origin starts empty.** Under Atrium the app is served from
`<name>.atrium.localhost:<port>`, not the port it had on its own, and the browser keeps
`localStorage`, service workers and caches per origin. What the old origin held does
not carry over, and code for a first visit runs for the first time: Dentro's came up as
a blank page, a bug every earlier visit had skipped (fixed in its `c1114fb`). Open the
app once with nothing stored. Keep `ATRIUM_PORT` fixed under `atrium dev`, or the
origin changes from one run to the next. Bump the service worker's cache version with
any front change, as before.

**A write into the checkout restarts Atrium.** `atrium dev` watches the app's folder,
so anything the app writes at run time goes to `atrium.dataDir`, never beside its code.

## What a chamber's repository records

The conversion is the app's own work, committed in its repository. What it found that
Atrium does not do, or does differently from the spec, is not worked around there: it
is written up (what was needed, what happened, what the spec says) and taken to Atrium,
where it is fixed with a test or becomes a task file. Dentro found none.
