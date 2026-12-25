import { escHtml } from "./format.js";
import { Modal, toast } from "./modal.js";
import { showFilePicker } from "./pickers.js";
import { AppState } from "./state.js";

// Settings modal

export function showSettings() {
  const modal = new Modal("Settings");
  modal.body.innerHTML = `
    <div class="input-group">
      <label class="input-label">Default app browse path</label>
      <div style="display:flex;gap:6px;align-items:center">
        <input class="domo-input" id="setting-apppath" value="${escHtml(AppState.defaultAppPath)
    }" spellcheck="false" autocomplete="off">
        <button class="btn btn--ghost btn--sm" id="setting-browse" title="Browse">📂</button>
      </div>
      <span style="font-size:11px;color:var(--text-dim);margin-top:3px">
        Starting folder when browsing for an application to register.
      </span>
    </div>
  `;

  modal.body.querySelector("#setting-browse").addEventListener("click", () => {
    modal.close();
    showFilePicker({
      title: "Choose default app folder",
      startPath: AppState.defaultAppPath,
      showAll: true,
      onSelect: (p) => {
        // user selected a file — use its directory
        const dir = p.replace(/\/[^/]+$/, "") || "/";
        AppState.setDefaultAppPath(dir);
        AppState.saveConfig();
        toast("Default app path updated", "success");
      },
    });
  });

  modal.addBtn("Cancel", "btn--ghost", () => modal.close());
  modal.addBtn("Save", "btn--primary", async () => {
    const val = modal.body.querySelector("#setting-apppath").value.trim();
    if (!val) {
      return;
    }
    AppState.setDefaultAppPath(val);
    await AppState.saveConfig();
    modal.close();
    toast("Settings saved", "success");
  });

  requestAnimationFrame(() => {
    const inp = modal.body.querySelector("#setting-apppath");
    inp?.focus();
    inp?.addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        modal.foot.querySelector(".btn--primary")?.click();
      }
      if (e.key === "Escape") {
        modal.close();
      }
    });
  });
}
