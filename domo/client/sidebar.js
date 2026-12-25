import { escHtml } from "./format.js";
import { toast } from "./modal.js";
import { execApp } from "./open-with.js";
import { showAddApp } from "./pickers.js";
import { AppState } from "./state.js";

// <domo-sidebar>
class DomoSidebar extends HTMLElement {
  connectedCallback() {
    this._onConfig = () => this._render();
    AppState.on("config:updated", this._onConfig);
    if (localStorage.getItem("domo:collapsed:sidebar") === "1") {
      this.classList.add("is-collapsed");
    }
    this._render();
  }

  disconnectedCallback() {
    AppState.off("config:updated", this._onConfig);
  }

  _render() {
    const apps = AppState.config.apps;
    const collapsed = this.classList.contains("is-collapsed");
    this.innerHTML = `
      <div class="sidebar-section">
        <span class="panel-section-label">Apps</span>
        <button class="panel-toggle" title="${collapsed ? "Expand" : "Collapse"
      }">${collapsed ? "+" : "−"}</button>
      </div>
      <div class="sidebar-list">
        ${apps.length === 0
        ? '<div class="sidebar-empty">No apps yet.<br>Add an app below, or pick one when opening a file.</div>'
        : apps.map((a) => `
            <div class="app-row" data-id="${a.id}" title="${escHtml(a.path)}">
              <span class="app-row__icon">🖥️</span>
              <span class="app-row__name">${escHtml(a.name)}</span>
              <button class="app-row__rm" data-id="${a.id}" title="Remove">✕</button>
            </div>`).join("")
      }
      </div>
      <div class="sidebar-footer">
        <button class="btn btn--ghost btn--sm btn--full" id="add-app-btn">+ Add App</button>
      </div>
    `;

    this.querySelector(".panel-toggle").addEventListener("click", () => {
      const isCollapsed = this.classList.toggle("is-collapsed");
      localStorage.setItem("domo:collapsed:sidebar", isCollapsed ? "1" : "0");
      const btn = this.querySelector(".panel-toggle");
      btn.textContent = isCollapsed ? "+" : "−";
      btn.title = isCollapsed ? "Expand" : "Collapse";
    });

    this.querySelectorAll(".app-row").forEach((el) => {
      el.addEventListener("click", (e) => {
        if (e.target.closest(".app-row__rm")) {
          return;
        }
        const app = AppState.findApp(el.dataset.id);
        if (app) {
          execApp(app, null);
        }
      });
    });

    this.querySelectorAll(".app-row__rm").forEach((btn) => {
      btn.addEventListener("click", async (e) => {
        e.stopPropagation();
        const app = AppState.findApp(btn.dataset.id);
        if (!app) {
          return;
        }
        if (
          !confirm(
            `Remove "${app.name}" from Domo?\n\nThis also clears its file type associations.`,
          )
        ) {
          return;
        }
        AppState.removeApp(app.id);
        await AppState.saveConfig();
      });
    });

    this.querySelector("#add-app-btn").addEventListener("click", () => {
      showAddApp((app) => toast(`Added ${app.name}`, "success"));
    });
  }
}

customElements.define("domo-sidebar", DomoSidebar);
