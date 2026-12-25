import { api } from "./api.js";
import { baseName, escHtml, extOf, iconFor } from "./format.js";
import { Modal, toast } from "./modal.js";
import { showAddApp } from "./pickers.js";
import { AppState } from "./state.js";

// Open-with dialog

export function showOpenWith(filePath, ext, { onOpen } = {}) {
  const fileName = baseName(filePath);
  const apps = AppState.config.apps;
  const defaultApp = ext ? AppState.getAssociation(ext) : null;

  let selectedApp = defaultApp ?? null;

  const modal = new Modal("Open with…");

  const appsHtml = apps.length
    ? apps.map((a) => `
        <div class="ow-app${selectedApp?.id === a.id ? " is-selected" : ""
      }" data-id="${a.id}">
          <span>🖥️</span>
          <span>${escHtml(a.name)}</span>
          <span class="ow-app__path">${escHtml(a.path)}</span>
        </div>`).join("")
    : '<div class="fm-empty" style="padding:12px 0;font-size:12px">No apps registered yet.</div>';

  modal.body.innerHTML = `
    <div class="ow-file">
      <span>${iconFor({ name: fileName, isDir: false, isFile: true })}</span>
      <span>${escHtml(fileName)}</span>
    </div>
    <div class="ow-section">Applications</div>
    <div class="ow-app-list" id="ow-apps">${appsHtml}</div>
    <button class="btn btn--ghost ow-browse" id="ow-browse">
    📂  Browse for application…</button>
    ${ext
      ? `
    <label class="ow-remember">
      <input type="checkbox" id="ow-remember" ${defaultApp ? "checked" : ""}>
      Always open <strong>${escHtml(ext)}</strong> files with this app
    </label>`
      : ""
    }
  `;

  // App row selection
  modal.body.querySelectorAll(".ow-app").forEach((el) => {
    el.addEventListener("click", () => {
      modal.body.querySelectorAll(".ow-app").forEach((e) =>
        e.classList.remove("is-selected")
      );
      el.classList.add("is-selected");
      selectedApp = AppState.findApp(el.dataset.id);
    });
    el.addEventListener("dblclick", () => {
      selectedApp = AppState.findApp(el.dataset.id);
      doOpen();
    });
  });

  // Browse
  modal.body.querySelector("#ow-browse").addEventListener("click", () => {
    modal.close();
    showAddApp((app) => {
      selectedApp = app;
      doOpen();
    });
  });

  modal.addBtn("Cancel", "btn--ghost", () => modal.close());
  modal.addBtn("Open", "btn--primary", doOpen);

  async function doOpen() {
    if (!selectedApp) {
      toast("Select an application first", "error");
      return;
    }
    const remember = modal.body.querySelector("#ow-remember")?.checked;
    if (remember && ext) {
      AppState.setAssociation(ext, selectedApp.id);
      await AppState.saveConfig();
    }
    modal.close();
    onOpen?.(selectedApp, filePath);
  }
}

export async function execApp(app, filePath = null) {
  try {
    await api.post("exec", { appPath: app.path, filePath });
    toast(
      `↗ ${app.name}${filePath ? ` · ${baseName(filePath)}` : ""}`,
      "success",
    );
  } catch (e) {
    toast(`Exec failed: ${e.message}`, "error");
  }
}

export function openFile(filePath) {
  const ext = extOf(baseName(filePath));
  const app = AppState.getAssociation(ext);
  if (app) {
    execApp(app, filePath);
  } else {
    showOpenWith(filePath, ext, { onOpen: (a, fp) => execApp(a, fp) });
  }
}
