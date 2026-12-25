// Paths, and how a file is shown.

export function extOf(name) {
  const m = name.match(/(\.[^./\\]+)$/);
  return m ? m[1].toLowerCase() : "";
}

export function baseName(p) {
  return p.replace(/\/+$/, "").split("/").pop() ?? p;
}

export function parentPath(p) {
  if (p === "/") {
    return "/";
  }
  const trimmed = p.replace(/\/+$/, "");
  const idx = trimmed.lastIndexOf("/");
  return idx <= 0 ? "/" : trimmed.slice(0, idx);
}

export function joinPath(base, name) {
  return base.replace(/\/+$/, "") + "/" + name;
}

export function iconFor(entry) {
  if (entry.isDir) {
    return "📁";
  }
  const e = extOf(entry.name);
  if (
    [
      ".mp4",
      ".mpg",
      ".mpeg",
      ".mkv",
      ".avi",
      ".mov",
      ".webm",
      ".wmv",
      ".m4v",
      ".flv",
    ].includes(e)
  ) {
    return "🎬";
  }
  if (
    [".mp3", ".flac", ".ogg", ".wav", ".aac", ".m4a", ".opus", ".wma", ".ape"]
      .includes(e)
  ) {
    return "🎵";
  }
  if (
    [
      ".jpg",
      ".jpeg",
      ".png",
      ".gif",
      ".webp",
      ".svg",
      ".bmp",
      ".tiff",
      ".avif",
      ".heic",
    ].includes(e)
  ) {
    return "🖼️";
  }
  if ([".pdf"].includes(e)) {
    return "📕";
  }
  if ([".doc", ".docx", ".odt", ".rtf"].includes(e)) {
    return "📃";
  }
  if ([".txt", ".md", ".rst", ".org", ".log"].includes(e)) {
    return "📝";
  }
  if ([".epub", ".mobi", ".azw3"].includes(e)) {
    return "📖";
  }
  if (
    [
      ".js",
      ".ts",
      ".py",
      ".sh",
      ".bash",
      ".zsh",
      ".go",
      ".rs",
      ".c",
      ".cpp",
      ".h",
      ".java",
      ".rb",
      ".php",
      ".lua",
      ".ex",
      ".exs",
      ".clj",
      ".hs",
      ".ml",
      ".erl",
      ".elm",
    ].includes(e)
  ) {
    return "⚙️";
  }
  if (
    [".zip", ".tar", ".gz", ".bz2", ".xz", ".7z", ".rar", ".zst", ".lz4"]
      .includes(e)
  ) {
    return "📦";
  }
  if ([".json", ".yaml", ".yml", ".toml", ".xml", ".csv", ".tsv"].includes(e)) {
    return "📊";
  }
  if ([".html", ".htm", ".css", ".scss", ".less"].includes(e)) {
    return "🌐";
  }
  return "📄";
}

export function formatSize(bytes) {
  if (bytes == null) {
    return "—";
  }
  if (bytes === 0) {
    return "0 B";
  }
  if (bytes < 1024) {
    return bytes + " B";
  }
  if (bytes < 1024 * 1024) {
    return (bytes / 1024).toFixed(1).replace(/\.0$/, "") + " KB";
  }
  if (bytes < 1024 * 1024 * 1024) {
    return (bytes / (1024 * 1024)).toFixed(1).replace(/\.0$/, "") + " MB";
  }
  return (bytes / (1024 * 1024 * 1024)).toFixed(2) + " GB";
}

export function formatDate(ms) {
  if (ms == null) {
    return "—";
  }
  const d = new Date(ms);
  return d.toLocaleDateString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
  }) +
    " " +
    d.toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" });
}

export function typeOf(entry) {
  if (entry.isDir) {
    return "Folder";
  }
  const e = extOf(entry.name);
  return e ? e.slice(1).toUpperCase() : "File";
}

export function escHtml(str) {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}
