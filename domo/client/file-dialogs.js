import { api } from "./api.js";
import { baseName, escHtml } from "./format.js";
import { Modal, toast } from "./modal.js";

export function showDeleteConfirm(filePath, onDeleted) {
  const name = baseName(filePath);
  const modal = new Modal("Delete file");
  modal.body.innerHTML = `
    <p style="padding:8px 0">Move <strong>${escHtml(name)}</strong> to trash?</p>
  `;
  modal.addBtn("Cancel", "btn--ghost", () => modal.close());
  modal.addBtn("Delete", "btn--danger", async () => {
    modal.close();
    try {
      await api.post("trash", { filePath });
      toast(`"${name}" moved to trash`, "success");
      onDeleted?.();
    } catch (e) {
      toast(`Delete failed: ${e.message}`, "error");
    }
  });
}

export function showCopyConfirm(filePath, destDir, onCopied) {
  const name = baseName(filePath);
  const modal = new Modal("Copy file");
  modal.body.innerHTML = `
    <p style="padding:8px 0">
      Copy <strong>${escHtml(name)}</strong> to
      <code style="font-family:var(--mono);font-size:11px">${escHtml(destDir)}</code>?
    </p>
  `;
  modal.addBtn("Cancel", "btn--ghost", () => modal.close());
  modal.addBtn("Copy", "btn--primary", async () => {
    modal.close();
    try {
      await api.post("copy", { filePath, destDir });
      toast(`Copied "${name}"`, "success");
      onCopied?.();
    } catch (e) {
      toast(`Copy failed: ${e.message}`, "error");
    }
  });
}

export function showMoveConfirm(filePath, destDir, onMoved) {
  const name = baseName(filePath);
  const modal = new Modal("Move file");
  modal.body.innerHTML = `
    <p style="padding:8px 0">
      Move <strong>${escHtml(name)}</strong> to
      <code style="font-family:var(--mono);font-size:11px">${escHtml(destDir)}</code>?
    </p>
  `;
  modal.addBtn("Cancel", "btn--ghost", () => modal.close());
  modal.addBtn("Move", "btn--primary", async () => {
    modal.close();
    try {
      await api.post("move", { filePath, destDir });
      toast(`Moved "${name}"`, "success");
      onMoved?.();
    } catch (e) {
      toast(`Move failed: ${e.message}`, "error");
    }
  });
}

export function showNewFolderPrompt(dirPath, onCreated) {
  const modal = new Modal("New folder");
  modal.body.innerHTML = `
    <div class="input-group">
      <label class="input-label">Folder name</label>
      <input class="domo-input" id="folder-name-input" value="untitled folder"
      spellcheck="false" autocomplete="off" placeholder="e.g. Documents">
      <span style="font-size:11px;color:var(--text-dim);margin-top:3px">
        Created in <code style="font-family:var(--mono)">${escHtml(dirPath)}</code>
      </span>
    </div>
  `;

  const cancelBtn = modal.addBtn("Cancel", "btn--ghost", () => modal.close());
  const okBtn = modal.addBtn("Create", "btn--primary", async () => {
    const name = modal.body.querySelector("#folder-name-input").value.trim();
    if (!name) {
      return;
    }
    modal.close();
    try {
      await api.post("mkdir", { dirPath, name });
      toast(`Created "${name}"`, "success");
      onCreated?.();
    } catch (e) {
      toast(`Create folder failed: ${e.message}`, "error");
    }
  });

  requestAnimationFrame(() => {
    const inp = modal.body.querySelector("#folder-name-input");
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

export function startInlineRename(rowEl, filePath, onDone) {
  const nameSpan = rowEl.querySelector(".fm-entry__name");
  if (!nameSpan) {
    return;
  }

  const currentName = baseName(filePath);
  const input = document.createElement("input");
  input.className = "fm-rename-input";
  input.value = currentName;

  let committed = false;

  nameSpan.replaceWith(input);
  input.focus();

  // Select name without extension so typing replaces just the stem
  const dotIdx = currentName.lastIndexOf(".");
  if (dotIdx > 0) {
    input.setSelectionRange(0, dotIdx);
  } else {
    input.select();
  }

  const cancel = () => {
    if (committed) {
      return;
    }
    committed = true;
    input.replaceWith(nameSpan);
  };

  const confirm = async () => {
    if (committed) {
      return;
    }
    committed = true;
    const newName = input.value.trim();
    input.replaceWith(nameSpan);
    if (!newName || newName === currentName) {
      return;
    }
    try {
      await api.post("rename", { filePath, newName });
      toast(`Renamed to "${newName}"`, "success");
      onDone();
    } catch (e) {
      toast(`Rename failed: ${e.message}`, "error");
    }
  };

  input.addEventListener("keydown", (e) => {
    if (e.key === "Enter") {
      e.preventDefault(); confirm();
    }
    else if (e.key === "Escape") {
      cancel();
    }
  });
  input.addEventListener("blur", cancel);
}

export function showBatchDeleteConfirm(filePaths, onDone) {
  const modal = new Modal("Delete files");
  modal.body.innerHTML = `
    <p style="padding:8px 0">Move <strong>${filePaths.length} files</strong> to trash?</p>
    <ul class="batch-list">
      ${filePaths.map((fp) => `<li>${escHtml(baseName(fp))}</li>`).join("")}
    </ul>
  `;
  modal.addBtn("Cancel", "btn--ghost", () => modal.close());
  modal.addBtn("Delete all", "btn--danger", async () => {
    modal.close();
    let failed = 0;
    for (const fp of filePaths) {
      try { await api.post("trash", { filePath: fp }); } catch { failed++; }
    }
    toast(
      failed > 0
        ? `${filePaths.length - failed} moved to trash, ${failed} failed`
        : `${filePaths.length} files moved to trash`,
      failed > 0 ? "error" : "success",
    );
    onDone?.();
  });
}

export function showBatchCopyConfirm(filePaths, destDir, onDone) {
  const modal = new Modal("Copy files");
  modal.body.innerHTML = `
    <p style="padding:8px 0">Copy <strong>${filePaths.length} files</strong> to
    <code style="font-family:var(--mono);font-size:11px">${escHtml(destDir)}</code>?</p>
    <ul class="batch-list">
      ${filePaths.map((fp) => `<li>${escHtml(baseName(fp))}</li>`).join("")}
    </ul>
  `;
  modal.addBtn("Cancel", "btn--ghost", () => modal.close());
  modal.addBtn("Copy all", "btn--primary", async () => {
    modal.close();
    let failed = 0;
    for (const fp of filePaths) {
      try { await api.post("copy", { filePath: fp, destDir }); } catch { failed++; }
    }
    toast(
      failed > 0
        ? `${filePaths.length - failed} copied, ${failed} failed`
        : `${filePaths.length} files copied`,
      failed > 0 ? "error" : "success",
    );
    onDone?.();
  });
}

export function showBatchMoveConfirm(filePaths, destDir, onDone) {
  const modal = new Modal("Move files");
  modal.body.innerHTML = `
    <p style="padding:8px 0">Move <strong>${filePaths.length} files</strong> to
    <code style="font-family:var(--mono);font-size:11px">${escHtml(destDir)}</code>?</p>
    <ul class="batch-list">
      ${filePaths.map((fp) => `<li>${escHtml(baseName(fp))}</li>`).join("")}
    </ul>
  `;
  modal.addBtn("Cancel", "btn--ghost", () => modal.close());
  modal.addBtn("Move all", "btn--primary", async () => {
    modal.close();
    let failed = 0;
    for (const fp of filePaths) {
      try { await api.post("move", { filePath: fp, destDir }); } catch { failed++; }
    }
    toast(
      failed > 0
        ? `${filePaths.length - failed} moved, ${failed} failed`
        : `${filePaths.length} files moved`,
      failed > 0 ? "error" : "success",
    );
    onDone?.();
  });
}
