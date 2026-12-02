const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("mitshare", {
  listSources: () => ipcRenderer.invoke("sources:list"),
  openExternal: (url) => ipcRenderer.invoke("shell:openExternal", url),
});
