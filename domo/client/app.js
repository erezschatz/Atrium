import "./chambers.js";
import "./files-panel.js";
import "./sidebar.js";
import { escHtml } from "./format.js";
import { showSettings } from "./settings.js";
import { AppState } from "./state.js";

// <domo-shell>
class DomoShell extends HTMLElement {
  async connectedCallback() {
    this.innerHTML = `<div class="fm-loading" style="padding:60px 0">
      Initialising…</div>`;
    try {
      await AppState.init();
    } catch (e) {
      this.innerHTML = `
        <div class="fm-empty" style="padding:60px 24px">
          <strong>Cannot reach Domo server.</strong><br>
          <small style="color:var(--text-dim)">${escHtml(e.message)}</small>
        </div>`;
      return;
    }

    this.innerHTML = `
      <div class="domo-titlebar">
        <span class="domo-titlebar__logo">🏠</span>
        <span class="domo-titlebar__name">Domo</span>
        <span class="domo-titlebar__sub">どうも</span>
        <span class="domo-titlebar__spacer"></span>
        <span class="domo-titlebar__clock" id="titlebar-clock"></span>
        <button class="btn btn--ghost btn--icon btn--sm" id="titlebar-settings" 
        title="Settings">⚙</button>
      </div>
      <div class="domo-body">
        <domo-chambers></domo-chambers>
        <domo-sidebar></domo-sidebar>
        <domo-files data-slot="left"></domo-files>
        <domo-files data-slot="right"></domo-files>
      </div>
    `;
    this.querySelector("#titlebar-settings").addEventListener(
      "click",
      showSettings,
    );

    const clockEl = this.querySelector("#titlebar-clock");
    const tick = () => {
      const now = new Date();
      clockEl.textContent = now.toLocaleDateString(undefined, {
        weekday: "short",
        month: "short",
        day: "numeric",
      }) +
        "  " +
        now.toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" });
      setTimeout(tick, 60_000 - (now.getSeconds() * 1000 + now.getMilliseconds()));
    };
    tick();
  }
}

customElements.define("domo-shell", DomoShell);
