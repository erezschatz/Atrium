import { api } from "./api.js";
import { escHtml } from "./format.js";

// <domo-chambers>
class DomoChambers extends HTMLElement {
  async connectedCallback() {
    this.innerHTML = `
      <div class="sidebar-section">
        <span class="panel-section-label">Atrium</span>
        <button class="panel-toggle" title="Collapse">−</button>
      </div>
      <div class="chambers-list" id="chambers-list">
        <div class="fm-loading">…</div>
      </div>
    `;
    if (localStorage.getItem("domo:collapsed:chambers") === "1") {
      this.classList.add("is-collapsed");
      const btn = this.querySelector(".panel-toggle");
      btn.textContent = "+";
      btn.title = "Expand";
    }
    this.querySelector(".panel-toggle").addEventListener("click", () => {
      const collapsed = this.classList.toggle("is-collapsed");
      localStorage.setItem("domo:collapsed:chambers", collapsed ? "1" : "0");
      const btn = this.querySelector(".panel-toggle");
      btn.textContent = collapsed ? "+" : "−";
      btn.title = collapsed ? "Expand" : "Collapse";
    });
    try {
      const chambers = await api.get("chambers");
      const listEl = this.querySelector("#chambers-list");
      if (chambers.length === 0) {
        listEl.innerHTML = '<div class="sidebar-empty">No chambers yet.</div>';
        return;
      }
      listEl.innerHTML = chambers.map((c) => {
        // Every chamber is served on the port this page is.
        const port = location.port ? `:${location.port}` : "";
        const url = `${location.protocol}//${c.hostname}${port}/`;
        return `<div class="chamber-row" data-url="${escHtml(url)}">
          <span class="chamber-row__name">${escHtml(c.name.split("/").pop())}</span>
          <a class="chamber-row__ext" href="${escHtml(url)
          }" target="_blank" rel="noopener" title="Open in new tab">☍</a>
        </div>`;
      }).join("");
      listEl.querySelectorAll(".chamber-row").forEach((row) => {
        row.addEventListener("click", (e) => {
          if (e.target.closest(".chamber-row__ext")) {
            return;
          }
          location.href = row.dataset.url;
        });
      });
    } catch (e) {
      this.querySelector("#chambers-list").innerHTML =
        `<div class="sidebar-empty" style="color:var(--danger)">${escHtml(e.message)
        }</div>`;
    }
  }
}

customElements.define("domo-chambers", DomoChambers);
