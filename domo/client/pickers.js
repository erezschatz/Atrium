import { api } from "./api.js";
import { baseName, escHtml, iconFor, joinPath, parentPath } from "./format.js";
import { Modal } from "./modal.js";
import { AppState } from "./state.js";

// Name prompt modal

function showNamePrompt(defaultVal, onConfirm) {
  const modal = new Modal("Name this app");
  modal.body.innerHTML = `
    <div class="input-group">
      <label class="input-label">Display name</label>
      <input class="domo-input" id="name-input" value="${escHtml(defaultVal)
    }" placeholder="e.g. VLC, Firefox, Vim…">
    </div>
  `;
  const cancelBtn = modal.addBtn("Cancel", "btn--ghost", () => modal.close());
  const okBtn = modal.addBtn("Add", "btn--primary", () => {
    const val = modal.body.querySelector("#name-input").value.trim();
    if (!val) {
      return;
    }
    modal.close();
    onConfirm(val);
  });

  requestAnimationFrame(() => {
    const inp = modal.body.querySelector("#name-input");
    inp?.focus();
    inp?.select();
    inp?.addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        okBtn.click();
      }
      if (e.key === "Escape") {
        cancelBtn.click();
      }
    });
  });
}

// File picker modal (browse filesystem to select a file)

export function showFilePicker(
  { title = "Select file", startPath, showAll = true, onSelect },
) {
  let currentPath = startPath ?? AppState.home;
  let selectedEntry = null;

  const modal = new Modal(title, { wide: true });
  modal.body.innerHTML = `
    <div class="picker-path" id="picker-path" title="Click to type a path">${escHtml(currentPath)
    }</div>
    <input class="picker-path-input" id="picker-path-input" type="text" 
    spellcheck="false" autocomplete="off" 
    placeholder="Type a path and press Enter…">
    <div class="picker-list" id="picker-list"></div>
  `;
  const pathEl = modal.body.querySelector("#picker-path");
  const inputEl = modal.body.querySelector("#picker-path-input");
  const listEl = modal.body.querySelector("#picker-list");

  const startEditing = () => {
    inputEl.value = currentPath;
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
      if (typed && typed !== currentPath) {
        navigate(typed);
      }
    } else if (e.key === "Escape") {
      stopEditing();
    }
  });
  inputEl.addEventListener("blur", stopEditing);

  modal.addBtn("Cancel", "btn--ghost", () => modal.close());
  const selectBtn = modal.addBtn("Select", "btn--primary", () => {
    if (selectedEntry) {
      onSelect(joinPath(currentPath, selectedEntry.name));
      modal.close();
    }
  });
  selectBtn.disabled = true;

  async function navigate(path) {
    currentPath = path;
    selectedEntry = null;
    selectBtn.disabled = true;
    pathEl.textContent = path;
    listEl.innerHTML = '<div class="fm-loading">Loading…</div>';

    try {
      const route = showAll ? "files-all" : "files";
      const { entries } = await api.get(route, { path });
      // A slow folder may answer after another was opened.
      if (currentPath !== path) {
        return;
      }
      listEl.innerHTML = "";

      if (path !== "/") {
        const upEl = makePickerEntry(
          { name: "..", isDir: true },
          null,
          () => navigate(parentPath(path)),
        );
        listEl.appendChild(upEl);
      }

      for (const entry of entries) {
        const el = makePickerEntry(entry, null, () => {
          if (entry.isDir) {
            navigate(joinPath(path, entry.name));
          } else {
            listEl.querySelectorAll(".is-selected").forEach((e) =>
              e.classList.remove("is-selected")
            );
            el.classList.add("is-selected");
            selectedEntry = entry;
            selectBtn.disabled = false;
          }
        });
        // Double-click selects immediately
        if (!entry.isDir) {
          el.addEventListener("dblclick", () => {
            onSelect(joinPath(currentPath, entry.name));
            modal.close();
          });
        }
        listEl.appendChild(el);
      }
    } catch (e) {
      if (currentPath !== path) {
        return;
      }
      listEl.innerHTML = `<div class="fm-empty">Error: ${escHtml(e.message)
        }</div>`;
    }
  }

  function makePickerEntry(entry, _selected, onClick) {
    const el = document.createElement("div");
    el.className = "picker-entry";
    const icon = entry.name === ".." ? "📁" : iconFor(entry);
    const cls = entry.isDir ? "picker-entry__name--dir" : "";
    el.innerHTML =
      `<span>${icon}</span><span class="picker-entry__name ${cls}">${escHtml(entry.name)
      }</span>`;
    el.addEventListener("click", onClick);
    return el;
  }

  navigate(currentPath);
}

// Add-app dialog: pick an installed desktop entry, or browse the filesystem

export function showAddApp(onAdded) {
  let selected = null;
  let apps = [];

  const modal = new Modal("Add application", { wide: true });
  modal.body.innerHTML = `
    <input class="domo-input" id="app-filter" type="text" spellcheck="false"
    autocomplete="off" placeholder="Filter applications…" style="margin-bottom:8px">
    <div class="picker-list" id="app-list"><div class="fm-loading">Loading…</div></div>
  `;
  const filterEl = modal.body.querySelector("#app-filter");
  const listEl = modal.body.querySelector("#app-list");

  const browseBtn = modal.addBtn(
    "Choose from file system instead",
    "btn--ghost",
    () => {
      modal.close();
      showFilePicker({
        title: "Select application",
        startPath: AppState.defaultAppPath,
        showAll: false,
        onSelect: (appPath) => {
          showNamePrompt(baseName(appPath), async (name) => {
            const app = AppState.addApp({ name, path: appPath });
            await AppState.saveConfig();
            onAdded(app);
          });
        },
      });
    },
  );
  browseBtn.style.marginRight = "auto";
  const cancelBtn = modal.addBtn("Cancel", "btn--ghost", () => modal.close());
  const addBtn = modal.addBtn("Add", "btn--primary", () => add(selected));
  addBtn.disabled = true;

  async function add(entry) {
    if (!entry) {
      return;
    }
    modal.close();
    const app = AppState.addApp({ name: entry.name, path: entry.path });
    await AppState.saveConfig();
    onAdded(app);
  }

  function render() {
    const q = filterEl.value.trim().toLowerCase();
    const shown = q
      ? apps.filter((a) =>
        a.name.toLowerCase().includes(q) ||
        (a.comment ?? "").toLowerCase().includes(q)
      )
      : apps;
    listEl.innerHTML = shown.length
      ? ""
      : '<div class="fm-empty">No applications found.</div>';
    for (const entry of shown) {
      const el = document.createElement("div");
      el.className = `picker-entry${entry === selected ? " is-selected" : ""}`;
      el.title = entry.comment ?? entry.path;
      el.innerHTML = `<span>🖥️</span><span class="picker-entry__name">${escHtml(entry.name)
        }</span>`;
      el.addEventListener("click", () => {
        listEl.querySelectorAll(".is-selected").forEach((e) =>
          e.classList.remove("is-selected")
        );
        el.classList.add("is-selected");
        selected = entry;
        addBtn.disabled = false;
      });
      el.addEventListener("dblclick", () => add(entry));
      listEl.appendChild(el);
    }
  }

  filterEl.addEventListener("input", render);
  filterEl.addEventListener("keydown", (e) => {
    if (e.key === "Enter") {
      addBtn.click();
    }
    if (e.key === "Escape") {
      cancelBtn.click();
    }
  });
  requestAnimationFrame(() => filterEl.focus());

  api.get("desktop-apps").then((list) => {
    apps = list;
    render();
  }).catch((e) => {
    listEl.innerHTML = `<div class="fm-empty">Error: ${escHtml(e.message)}</div>`;
  });
}
