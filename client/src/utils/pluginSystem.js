const plugins = new Map();

export function registerPlugin(name, plugin) {
  if (plugins.has(name)) { console.warn(`Plugin "${name}" already registered`); return; }
  plugins.set(name, plugin);
  if (plugin.init) plugin.init(getPluginAPI());
  console.log(`Plugin "${name}" registered`);
}

export function unregisterPlugin(name) {
  const plugin = plugins.get(name);
  if (plugin?.destroy) plugin.destroy();
  plugins.delete(name);
}

export function getPlugins() { return Array.from(plugins.entries()); }

export function getPluginAPI() {
  return {
    getPdfData: () => window.__pdfData,
    getAnnotations: () => window.__annotations,
    getCurrentPage: () => window.__currentPage,
    addCanvasObject: (obj) => window.__addCanvasObject?.(obj),
    onToolChange: (cb) => window.__onToolChange?.(cb),
    registerTool: (tool) => { window.__pluginTools = [...(window.__pluginTools || []), tool]; },
    showNotification: (msg) => { const el = document.createElement("div"); el.className = "fixed bottom-4 left-1/2 -translate-x-1/2 z-50 rounded-lg bg-gray-800 px-4 py-2 text-sm text-gray-200 shadow-xl"; el.textContent = msg; document.body.appendChild(el); setTimeout(() => el.remove(), 3000); },
  };
}

// Expose globally for script-tag plugins
window.PdfEditorPlugins = { register: registerPlugin, unregister: unregisterPlugin, getAPI: getPluginAPI };
