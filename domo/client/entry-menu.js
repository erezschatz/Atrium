import {
  showBatchCopyConfirm,
  showBatchDeleteConfirm,
  showBatchMoveConfirm,
  showCopyConfirm,
  showDeleteConfirm,
  showMoveConfirm,
  startInlineRename,
} from "./file-dialogs.js";
import { baseName, extOf } from "./format.js";
import { execApp, showOpenWith } from "./open-with.js";

// Entry context menu (•••)

export function showEntryMenu(anchorEl, filePath, otherPath, refreshSrc, refreshDest, { selection, isDir = false } = {}) {
  document.querySelector(".fm-ctx-menu")?.remove();

  const isBatch = !isDir && selection && selection.size > 1 && selection.has(filePath);
  const batchPaths = isBatch ? [...selection] : null;

  const menu = document.createElement("div");
  menu.className = "fm-ctx-menu";

  const mkItem = (label, action, { danger = false, disabled = false } = {}) => {
    const btn = document.createElement("button");
    btn.className = "fm-ctx-item" + (danger ? " fm-ctx-item--danger" : "");
    btn.textContent = label;
    btn.disabled = disabled;
    btn.addEventListener("click", () => { menu.remove(); action(); });
    menu.appendChild(btn);
  };

  if (isBatch) {
    const label = document.createElement("div");
    label.className = "fm-ctx-label";
    label.textContent = `${batchPaths.length} files selected`;
    menu.appendChild(label);

    const sep = document.createElement("div");
    sep.className = "fm-ctx-sep";
    menu.appendChild(sep);

    mkItem("Copy to other panel", () => showBatchCopyConfirm(batchPaths, otherPath, refreshDest), {
      disabled: !otherPath,
    });
    mkItem("Move to other panel", () => showBatchMoveConfirm(batchPaths, otherPath, () => { refreshSrc(); refreshDest?.(); }), {
      disabled: !otherPath,
    });
    mkItem("Delete", () => showBatchDeleteConfirm(batchPaths, refreshSrc), { danger: true });
  } else if (isDir) {
    mkItem("Move", () => showMoveConfirm(filePath, otherPath, () => { refreshSrc(); refreshDest?.(); }), {
      disabled: !otherPath,
    });
    mkItem("Rename", () => startInlineRename(anchorEl.closest(".fm-entry"), filePath, refreshSrc));
    mkItem("Delete", () => showDeleteConfirm(filePath, refreshSrc), { danger: true });
  } else {
    mkItem("Open with…", () =>
      showOpenWith(filePath, extOf(baseName(filePath)), {
        onOpen: (app, f) => execApp(app, f),
      })
    );

    const sep = document.createElement("div");
    sep.className = "fm-ctx-sep";
    menu.appendChild(sep);

    mkItem("Copy", () => showCopyConfirm(filePath, otherPath, refreshDest), {
      disabled: !otherPath,
    });
    mkItem("Move", () => showMoveConfirm(filePath, otherPath, () => { refreshSrc(); refreshDest?.(); }), {
      disabled: !otherPath,
    });
    mkItem("Rename", () => startInlineRename(anchorEl.closest(".fm-entry"), filePath, refreshSrc));
    mkItem("Delete", () => showDeleteConfirm(filePath, refreshSrc), { danger: true });
  }

  document.body.appendChild(menu);

  const rect = anchorEl.getBoundingClientRect();
  const menuW = 160;
  let left = rect.right - menuW;
  if (left < 4) {
    left = 4;
  }
  let top = rect.bottom + 2;
  if (top + 150 > globalThis.innerHeight) {
    top = rect.top - 150;
  }
  menu.style.left = left + "px";
  menu.style.top = top + "px";

  const close = (e) => {
    if (!menu.contains(e.target)) {
      menu.remove();
      document.removeEventListener("pointerdown", close, true);
    }
  };
  setTimeout(() => document.addEventListener("pointerdown", close, true), 0);
}
