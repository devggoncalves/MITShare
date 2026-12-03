const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("mitshare", {
  listSources: () => ipcRenderer.invoke("sources:list"),
  openExternal: (url) => ipcRenderer.invoke("shell:openExternal", url),
  checkForUpdates: () => ipcRenderer.invoke("updater:check"),
  getVersion: () => ipcRenderer.invoke("app:getVersion"),
  setDiscordPresence: (payload) => ipcRenderer.invoke("discord:setPresence", payload),
  consumeDeepLink: () => ipcRenderer.invoke("deepLink:consume"),
  minimizeWindow: () => ipcRenderer.invoke("window:minimize"),
  closeWindow: () => ipcRenderer.invoke("window:close"),
  onDeepLink: (handler) => {
    const listener = (_event, payload) => handler(payload);
    ipcRenderer.on("deep-link", listener);
    return () => ipcRenderer.removeListener("deep-link", listener);
  },
  onUpdaterEvent: (handler) => {
    const listener = (_event, payload) => handler(payload);
    ipcRenderer.on("updater:event", listener);
    return () => ipcRenderer.removeListener("updater:event", listener);
  },
});
