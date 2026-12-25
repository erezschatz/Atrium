// Toast

export function toast(msg, type = "info") {
  const el = document.createElement("div");
  el.className = `toast toast--${type}`;
  el.textContent = msg;
  document.body.appendChild(el);
  requestAnimationFrame(() =>
    requestAnimationFrame(() => el.classList.add("toast--show"))
  );
  setTimeout(() => {
    el.classList.remove("toast--show");
    el.addEventListener("transitionend", () => el.remove(), { once: true });
  }, 2800);
}

// Modal base class

export class Modal {
  constructor(title, { wide = false } = {}) {
    this.overlay = document.createElement("div");
    this.overlay.className = "overlay";
    this.overlay.innerHTML = `
      <div class="modal${wide ? " modal--wide" : ""}">
        <div class="modal__head">
          <span class="modal__title">${title}</span>
          <button class="modal__close" title="Close">✕</button>
        </div>
        <div class="modal__body"></div>
        <div class="modal__foot"></div>
      </div>
    `;
    this.body = this.overlay.querySelector(".modal__body");
    this.foot = this.overlay.querySelector(".modal__foot");

    this.overlay.querySelector(".modal__close").addEventListener(
      "click",
      () => this.close(),
    );
    this.overlay.addEventListener("click", (e) => {
      if (e.target === this.overlay) {
        this.close();
      }
    });

    document.body.appendChild(this.overlay);
  }

  close() {
    this.onClose?.();
    this.overlay.remove();
  }

  addBtn(label, cls, onClick) {
    const btn = document.createElement("button");
    btn.className = `btn ${cls}`;
    btn.textContent = label;
    btn.addEventListener("click", onClick);
    this.foot.appendChild(btn);
    return btn;
  }
}
