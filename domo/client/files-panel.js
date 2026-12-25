import { api } from "./api.js";
import { showEntryMenu } from "./entry-menu.js";
import { showNewFolderPrompt } from "./file-dialogs.js";
import {
  escHtml,
  formatDate,
  formatSize,
  iconFor,
  joinPath,
  parentPath,
  typeOf,
} from "./format.js";
import { openFile } from "./open-with.js";
import { AppState } from "./state.js";

// <domo-files>
class DomoFiles extends HTMLElement {
  constructor() {
    super();
    this._path = null;
    this._entries = [];
    this._sortCol = null;
    this._sortDir = "asc";
    this._selection = new Set();
  }

  connectedCallback() {
    // Set up scaffold (once; navigation only updates the list region)
    this.innerHTML = `
      <div class="fm-toolbar">
        <button class="btn btn--ghost btn--icon btn--sm" id="fm-up"   
        title="Up">↑</button>
        <button class="btn btn--ghost btn--icon btn--sm" id="fm-home" 
        title="Home">⌂</button>
        <span class="fm-breadcrumb" id="fm-path" title="Click to type a path">
        </span>
        <input class="fm-path-input" id="fm-path-input" type="text" 
        spellcheck="false" autocomplete="off" 
        placeholder="Type a path and press Enter">
        <button class="btn btn--ghost btn--icon btn--sm" id="fm-refresh"
        title="Refresh">⟳</button>
        <button class="btn btn--ghost btn--icon btn--sm" id="fm-newfolder"
        title="New folder">+</button>
      </div>
      <div class="fm-col-heads" id="fm-col-heads">
        <div></div>
        <div class="fm-col-head" data-col="name">Name <span class="fm-sort-icon"></span></div>
        <div class="fm-col-head" data-col="size">Size <span class="fm-sort-icon"></span></div>
        <div class="fm-col-head" data-col="type">Type <span class="fm-sort-icon"></span></div>
        <div class="fm-col-head" data-col="date">Modified <span class="fm-sort-icon"></span></div>
        <div></div>
      </div>
      <div class="fm-list" id="fm-list"></div>
      <div class="fm-statusbar">
        <span id="fm-status"></span>
      </div>
    `;

    const pathEl = this.querySelector("#fm-path");
    const inputEl = this.querySelector("#fm-path-input");

    const startEditing = () => {
      inputEl.value = this._path ?? "";
      pathEl.classList.add("is-hidden");
      inputEl.classList.add("is-visible");
      inputEl.focus();
      inputEl.select();
    };

    const stopEditing = () => {
      inputEl.classList.remove("is-visible");
      pathEl.classList.remove("is-hidden");
    };

    pathEl.addEventListener("click", startEditing);

    inputEl.addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        const typed = inputEl.value.trim();
        stopEditing();
        if (typed && typed !== this._path) {
          this._navigate(typed);
        }
      } else if (e.key === "Escape") {
        stopEditing();
      }
    });

    inputEl.addEventListener("blur", stopEditing);

    this.querySelector("#fm-up").addEventListener("click", () => {
      if (this._path) {
        this._navigate(parentPath(this._path));
      }
    });
    this.querySelector("#fm-home").addEventListener("click", () => {
      this._navigate(AppState.home);
    });
    this.querySelector("#fm-refresh").addEventListener("click", () => {
      if (this._path) {
        this._navigate(this._path);
      }
    });
    this.querySelector("#fm-newfolder").addEventListener("click", () => {
      if (this._path) {
        showNewFolderPrompt(this._path, () => this._navigate(this._path));
      }
    });

    this.querySelectorAll(".fm-col-head").forEach((head) => {
      head.addEventListener("click", () => this._handleSort(head.dataset.col));
    });

    const slot = this.dataset.slot || "left";
    const lastPath = localStorage.getItem(`domo:lastPath:${slot}`);
    this._navigate(lastPath || AppState.home);
  }

  async _navigate(path) {
    this._path = path;
    const slot = this.dataset.slot || "left";
    localStorage.setItem(`domo:lastPath:${slot}`, path);

    const pathEl = this.querySelector("#fm-path");
    if (pathEl) {
      pathEl.textContent = path;
    }
    const listEl = this.querySelector("#fm-list");
    const statusEl = this.querySelector("#fm-status");
    listEl.innerHTML = '<div class="fm-loading">Loading…</div>';
    // The folder before is gone: a click on a column would draw its files here.
    this._entries = null;
    this._selection.clear();

    try {
      const { entries } = await api.get("files", { path });
      // A slow folder may answer after another was opened; its rows would act there.
      if (this._path !== path) {
        return;
      }
      this._entries = entries;
      this._renderEntries();
      this._updateStatus();
    } catch (e) {
      if (this._path !== path) {
        return;
      }
      listEl.innerHTML =
        `<div class="fm-empty">Cannot read directory.<br><small>${escHtml(e.message)
        }</small></div>`;
      statusEl.textContent = "";
    }
  }

  _getOtherPanel() {
    const slot = this.dataset.slot || "left";
    const other = slot === "left" ? "right" : "left";
    return document.querySelector(`domo-files[data-slot="${other}"]`);
  }

  _getOtherPath() {
    return this._getOtherPanel()?._path ?? null;
  }

  _updateStatus() {
    const statusEl = this.querySelector("#fm-status");
    if (!statusEl) {
      return;
    }
    const count = this._entries?.length ?? 0;
    const sel = this._selection.size;
    statusEl.textContent = sel > 0
      ? `${sel} selected  ·  ${count} item${count !== 1 ? "s" : ""}  ·  ${this._path}`
      : `${count} item${count !== 1 ? "s" : ""}  ·  ${this._path}`;
  }

  _makeRow(entry, isUp) {
    const el = document.createElement("div");
    el.className = "fm-entry";

    const icon = isUp ? "📁" : iconFor(entry);
    const nameCls = isUp
      ? "fm-entry__name--up"
      : entry.isDir
        ? "fm-entry__name--dir"
        : "fm-entry__name--file";

    el.innerHTML = `
      <span class="fm-entry__icon">${icon}</span>
      <span class="fm-entry__name ${nameCls}">${escHtml(entry.name)}</span>
      <span class="fm-entry__size">${isUp ? "" : formatSize(entry.size)}</span>
      <span class="fm-entry__type">${isUp ? "" : escHtml(typeOf(entry))}</span>
      <span class="fm-entry__date">${isUp ? "" : formatDate(entry.mtime)}</span>
      ${!isUp ? `<button class="fm-entry__menu" title="Actions">•••</button>` : ""}
    `;

    if (isUp) {
      el.addEventListener(
        "click",
        () => this._navigate(parentPath(this._path)),
      );
    } else if (entry.isDir) {
      const fp = joinPath(this._path, entry.name);
      el.addEventListener("click", (e) => {
        if (e.target.closest(".fm-entry__menu")) {
          return;
        }
        this._navigate(fp);
      });
      el.querySelector(".fm-entry__menu")?.addEventListener("click", (e) => {
        e.stopPropagation();
        showEntryMenu(
          e.currentTarget,
          fp,
          this._getOtherPath(),
          () => this._navigate(this._path),
          () => {
            const op = this._getOtherPanel();
            if (op?._path) {
              op._navigate(op._path);
            }
          },
          { isDir: true },
        );
      });
    } else {
      const fp = joinPath(this._path, entry.name);
      if (this._selection.has(fp)) {
        el.classList.add("is-selected");
      }
      el.addEventListener("click", (e) => {
        if (e.target.closest(".fm-entry__menu")) {
          return;
        }
        if (this._selection.has(fp)) {
          this._selection.delete(fp);
          el.classList.remove("is-selected");
        } else {
          this._selection.add(fp);
          el.classList.add("is-selected");
        }
        this._updateStatus();
      });
      el.addEventListener("dblclick", (e) => {
        if (e.target.closest(".fm-entry__menu")) {
          return;
        }
        openFile(fp);
      });
      // ••• actions menu
      el.querySelector(".fm-entry__menu")?.addEventListener("click", (e) => {
        e.stopPropagation();
        showEntryMenu(
          e.currentTarget,
          fp,
          this._getOtherPath(),
          () => this._navigate(this._path),
          () => {
            const op = this._getOtherPanel();
            if (op?._path) {
              op._navigate(op._path);
            }
          },
          { selection: this._selection },
        );
      });
    }

    return el;
  }

  _handleSort(col) {
    if (this._sortCol !== col) {
      this._sortCol = col;
      this._sortDir = "asc";
    } else if (this._sortDir === "asc") {
      this._sortDir = "desc";
    } else {
      this._sortCol = null;
      this._sortDir = "asc";
    }
    if (this._entries !== null) {
      this._renderEntries();
    }
  }

  _sortedEntries(entries) {
    if (!this._sortCol) {
      return entries;
    }
    const col = this._sortCol;
    const dir = this._sortDir === "asc" ? 1 : -1;
    return [...entries].sort((a, b) => {
      if (a.isDir !== b.isDir) {
        return a.isDir ? -1 : 1;
      }
      let cmp = 0;
      if (col === "name") {
        cmp = a.name.localeCompare(b.name);
      } else if (col === "size") {
        cmp = (a.size ?? -1) - (b.size ?? -1);
      } else if (col === "type") {
        cmp = typeOf(a).localeCompare(typeOf(b));
      } else if (col === "date") {
        cmp = (a.mtime ?? 0) - (b.mtime ?? 0);
      }
      return cmp * dir;
    });
  }

  _updateSortHeaders() {
    this.querySelectorAll(".fm-col-head").forEach((h) => {
      const col = h.dataset.col;
      const icon = h.querySelector(".fm-sort-icon");
      h.classList.toggle("is-sorted", col === this._sortCol);
      if (icon) {
        icon.textContent = col === this._sortCol
          ? (this._sortDir === "asc" ? "↑" : "↓")
          : "";
      }
    });
  }

  _renderEntries() {
    const listEl = this.querySelector("#fm-list");
    if (!listEl) {
      return;
    }
    this._updateSortHeaders();
    listEl.innerHTML = "";
    if (this._path !== "/") {
      listEl.appendChild(
        this._makeRow(
          { name: "..", isDir: true, isFile: false, size: null, mtime: null },
          true,
        ),
      );
    }
    for (const entry of this._sortedEntries(this._entries)) {
      listEl.appendChild(this._makeRow(entry, false));
    }
  }
}

customElements.define("domo-files", DomoFiles);
