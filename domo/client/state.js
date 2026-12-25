import { api } from "./api.js";

export const AppState = (() => {
  const _listeners = new Map();

  return {
    home: "/",
    config: { apps: [], associations: {} },

    async init() {
      const { home } = await api.get("home");
      this.home = home;
      await this.loadConfig();
    },

    async loadConfig() {
      this.config = await api.get("config");
      this._emit("config:updated");
    },

    async saveConfig() {
      await api.put("config", this.config);
      this._emit("config:updated");
    },

    findApp(id) {
      return this.config.apps.find((a) => a.id === id) ?? null;
    },

    getAssociation(ext) {
      const id = this.config.associations[ext];
      return id ? this.findApp(id) : null;
    },

    /** Returns the added-or-existing app. */
    addApp({ name, path: appPath }) {
      const existing = this.config.apps.find((a) => a.path === appPath);
      if (existing) {
        return existing;
      }
      const app = { id: crypto.randomUUID(), name, path: appPath };
      this.config.apps.push(app);
      return app;
    },

    removeApp(id) {
      this.config.apps = this.config.apps.filter((a) => a.id !== id);
      for (const [ext, aId] of Object.entries(this.config.associations)) {
        if (aId === id) {
          delete this.config.associations[ext];
        }
      }
    },

    setAssociation(ext, appId) {
      this.config.associations[ext] = appId;
    },

    get defaultAppPath() {
      return this.config.defaultAppPath;
    },

    setDefaultAppPath(p) {
      this.config.defaultAppPath = p;
    },

    on(event, fn) {
      if (!_listeners.has(event)) {
        _listeners.set(event, new Set());
      }
      _listeners.get(event).add(fn);
    },
    off(event, fn) {
      _listeners.get(event)?.delete(fn);
    },
    _emit(event, data) {
      _listeners.get(event)?.forEach((fn) => fn(data));
    },
  };
})();
