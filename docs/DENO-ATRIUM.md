# Deno Atrium — the predecessor

The Atrium that ran before this one. Its repository is kept as reference at
`~/dev/Atrium-deno` on the maintainer's Mac (Phorge: `source/Atrium`), last commit `79e9e78`
(2026-12-07). Read it there; nothing is copied from it without a task.

This page says how the old one did each thing and what becomes of it here. Three
statuses:

- **ported** — rebuilt here, by the task named;
- **dropped** — left behind on purpose, by the decision named (in
  `tasks/00-skeleton-and-documentation.md`, compiled into `docs/DECISIONS.md`);
- **open** — nobody has ruled. The task that builds that area rules, with a decision.

The *ported* rows are the scope of the final run (`tasks/10-final-run.md`).

## What it was

One Deno process, about 1,150 lines of server code. Request flow:

```
Deno.serve → authMiddleware → registry.dispatch → chamber.fetch
                                                 ↳ text/html responses get a session-check script injected
```

| File | What it did |
| --- | --- |
| `atrium.ts` (92 lines) | Entry point. Read env config, registered Domo, imported each chamber listed in `chambers.json` with `await import(path + 'mod.ts')`, served. |
| `core/registry.ts` | Hostname → chamber map; dispatch on `new URL(req.url).hostname`. |
| `core/auth.ts` (374 lines) | Login page and session middleware. |
| `core/static.ts` | `makeStaticHandler`, `makeSpaHandler`. |
| `core/types.ts` | `Chamber`: `{ domain, displayName, fetch }`. |
| `core/chambers/domo/` | Domo, the built-in dashboard: launcher, file manager. |
| `variants/mandy/` | A wrapper and service worker to run Mandy as a chamber. |

## Feature by feature

| Feature | How Deno Atrium did it | Here |
| --- | --- | --- |
| Chambers in one process | imported as libraries, never spawned | **ported** — the point of the project (tasks 02, 03) |
| A hostname per chamber | `<name>.<ATRIUM_DOMAIN>` or a full domain from `chambers.json` | **ported** (task 03) |
| Chamber contract | `{ domain, displayName, fetch }`; Atrium called the chamber, never the reverse | **dropped** — "Atrium is a runtime: chambers call it"; replaced by tasks 03 and 04 |
| Mounting a chamber | symlink the repo into `chambers/`, add an entry to a gitignored `chambers.json` | **dropped** — "A chamber is a package"; replaced by task 02 |
| Chamber dependencies | a gitignored `import_map.json` in Atrium, edited by hand, holding every chamber's packages | **dropped** — same decision |
| A chamber running standalone | `if (import.meta.main)` block in the chamber's `mod.ts` | **dropped** — replaced by `atrium dev` (task 05) |
| Serving and TLS | `Deno.serve`, with `CERT_PATH` / `KEY_PATH`, or plain HTTP behind a proxy; `X-Forwarded-Proto` respected | **ported** (task 03) |
| Config | `Deno.env.get` in Atrium and in every chamber | **ported** for Atrium; for chambers replaced by the runtime's config (task 04) |
| Login and sessions | one username and password from the environment; a stateless signed token (`expiry.HMAC-SHA256(expiry)`), seven days, HttpOnly cookie on `.ATRIUM_DOMAIN` | **ported** (task 07); the token's shape **dropped** — "A session is a random id, kept by Atrium in a file" (old task 07) |
| Chambers on unrelated domains are public | auth skipped when the hostname is outside `ATRIUM_DOMAIN` | **dropped** — "A chamber is public only where the host says so" (task 07) |
| Public-asset bypass | images, fonts, `/manifest.json`, `/sw.js` pass auth by extension or name | **dropped** — "A chamber lists the paths it serves without a login" (task 07; old task 08) |
| Session-check script | injected into every HTML response, buffering the whole body | **dropped** — "No script is put into chambers' pages" (task 07; old tasks 06, 13 and 14) |
| Static and SPA handlers | `core/static.ts`, used by chambers | **ported** as a runtime service, `atrium.front`; the index page answers only a request for a page (task 09) |
| Domo | built-in chamber at `ATRIUM_DOMAIN`: launcher, file manager, app launching on the host | **ported** (task 08) |
| `variants/mandy/` | files to drop into a Mandy clone | **dropped** — Mandy is not a chamber |
| Running at boot | systemd user service; `setcap` on the Deno binary for port 443 | not phase 1 (deployment is phase 2) |

## Domo's endpoints

The table of its README, and the three endpoints that were missing from it. Here they
are in `domo/api.ts`, under the same paths (task 08).

| Endpoint | Here |
| --- | --- |
| `GET /api/chambers` | **ported** — from the runtime's `chambers`: `{ name, hostname }`, no `displayName` |
| `GET /api/home` | **ported** |
| `GET /api/files` | **ported** |
| `GET /api/files-all` | **ported** |
| `POST /api/exec` | **ported**, and works on macOS as well |
| `GET /api/config`, `PUT /api/config` | **ported** — in Domo's data folder, not `~/.domo` |
| `POST /api/trash` | **ported**, and works on macOS as well |
| `POST /api/copy`, `POST /api/move` | **ported** — a name that is taken is refused, not replaced |
| `GET /api/desktop-apps` | **ported**, and works on macOS as well |
| `POST /api/mkdir` | **ported** |
| `POST /api/rename` | **ported** — a name that is taken is refused, not replaced |

Dropped, by "Domo has no service worker" (task 08): `client/sw.js`, which kept copies of
the page's files.

## Its decisions

`~/dev/Atrium-deno/docs/DECISIONS.md` holds D1–D23. They are not in force here. The ones
restated at this kickoff are in `tasks/00-skeleton-and-documentation.md`; any other is
carried or dropped by the task that builds its area, by a decision that names it as
"Deno Atrium D<n>".

## Its open tasks

Open in the old repository when it was set aside. None is carried automatically; each
becomes a task here if it still applies when its area is built.

- 01 Support Node.js apps
- 02 Automated chambering process
- 04 File manager improvements
- 05 Create a simple deploy process
- 06 Navigation detection rests on a header a chamber can erase
- 07 Sessions carry no identity and cannot be revoked
- 08 The public-asset bypass is decided by file extension
- 09 One `catch` covers two unrelated failures, and the process starts anyway
- 10 `chambers.json` is read through `URL.pathname`
- 11 `import_map.json` is gitignored, and it is the dependency manifest
- 12 `deno task dev` cannot write
- 13 Offline plus an expired session is a dead app, for every PWA chamber
- 14 HTML injection buffers the whole response
- 15 Test harness
