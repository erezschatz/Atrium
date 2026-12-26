# Domo

*どうも* — Atrium's dashboard: the chambers, a file manager, and a launcher for the apps of
the machine Atrium runs on. A chamber like any other; how a host mounts it on the bare
domain is in [docs/SPEC.md](../docs/SPEC.md), *Domo*.

| File | What it is |
| --- | --- |
| `mod.ts` | the chamber: the page's files, and the API |
| `api.ts` | the API's routes, and the refusal of requests that are not from Domo's page |
| `files.ts` | the file manager's work on the disk |
| `side-files.ts` | on a Mac: takes out of a copied folder the `._x` files in which a USB stick kept the tags of `x` |
| `config.ts` | the settings, in `config.json` in Domo's data folder |
| `system.ts` | which of the two below: what differs from one machine to another |
| `mac.ts` | macOS: apps from the Applications folders; `open` and `trash` |
| `linux.ts`, `desktop-entries.ts`, `xdg-trash.ts` | a Linux desktop: `.desktop` entries, `gio launch`, the freedesktop.org trash |
| `start-program.ts` | starts a program that outlives Atrium |
| `client/` | the page: web components, as the browser's own modules, with no build. `sw.js` only removes the old Domo's service worker |

## API

Every answer is JSON, a failure `{ "error": … }`. Anything but a `GET` is refused with 403
unless its `Origin` is Domo's own.

| Method | Path | What it does |
| --- | --- | --- |
| GET | `/api/chambers` | the other chambers: `{ name, hostname }` |
| GET | `/api/home` | the home folder |
| GET | `/api/files?path=…` | a folder's entries, without the hidden ones |
| GET | `/api/files-all?path=…` | the same with them, for choosing a program |
| GET | `/api/desktop-apps` | the installed apps |
| POST | `/api/exec` | starts an app: `{ appPath, filePath? }` |
| GET, PUT | `/api/config` | the settings: `{ apps, associations, defaultAppPath }` |
| POST | `/api/trash` | moves to the trash: `{ filePath }` |
| POST | `/api/copy`, `/api/move` | puts into a folder: `{ filePath, destDir }` |
| POST | `/api/mkdir` | makes a folder: `{ dirPath, name }` |
| POST | `/api/rename` | renames in place: `{ filePath, newName }` |

## A Linux desktop

Atrium runs there as a systemd user service, outside the desktop's session, so the apps
Domo starts lack `WAYLAND_DISPLAY`. The session has to publish it at login, in two places:

1. `~/.config/atrium/wayland-display`, `KEY=value` lines that Domo reads at every launch
   and gives the app.
2. The D-Bus and systemd activation environment. An entry with `DBusActivatable=true` is
   started by D-Bus, not by `gio launch`, and gets that environment. Without the variable
   it ends with `cannot open display:` in `journalctl --user`, though `gio launch` exits 0.

A script run from the compositor's autostart does both; not one that starts the
compositor, since the variable does not exist until that runs:

```sh
#!/bin/sh
dbus-update-activation-environment --systemd WAYLAND_DISPLAY XDG_CURRENT_DESKTOP=wayfire
printf 'WAYLAND_DISPLAY=%s\nXDG_RUNTIME_DIR=%s\n' "$WAYLAND_DISPLAY" "$XDG_RUNTIME_DIR" \
  > "$HOME/.config/atrium/wayland-display"
```
