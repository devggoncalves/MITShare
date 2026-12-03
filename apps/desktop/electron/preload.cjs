const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("mitshare", {
  listSources: () => ipcRenderer.invoke("sources:list"),
  openExternal: (url) => ipcRenderer.invoke("shell:openExternal", url),
  checkForUpdates: () => ipcRenderer.invoke("updater:check"),
  getVersion: () => ipcRenderer.invoke("app:getVersion"),
  onUpdaterEvent: (handler) => {
    const listener = (_event, payload) => handler(payload);
    ipcRenderer.on("updater:event", listener);
    return () => ipcRenderer.removeListener("updater:event", listener);
  },
});
