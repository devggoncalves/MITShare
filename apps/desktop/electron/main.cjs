const { app, BrowserWindow, ipcMain, desktopCapturer, shell } = require("electron");
const path = require("node:path");

const isDev = !app.isPackaged;
let mainWindow = null;
let autoUpdaterRef = null;

function sendUpdater(payload) {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send("updater:event", payload);
  }
}

async function runUpdateCheck(reason = "launch") {
  if (!autoUpdaterRef) {
    sendUpdater({
      type: "error",
      message: isDev
        ? "Auto-update só roda na versão instalada (.exe)."
        : "Atualizador indisponível neste build.",
    });
    return { ok: false, error: "updater-unavailable" };
  }
  try {
    sendUpdater({ type: "checking", reason });
    const result = await autoUpdaterRef.checkForUpdates();
    return { ok: true, version: result?.updateInfo?.version };
  } catch (err) {
    const message = err?.message || String(err);
    sendUpdater({ type: "error", message });
    return { ok: false, error: message };
  }
}

function setupAutoUpdater() {
  ipcMain.handle("updater:check", async () => runUpdateCheck("manual"));
  ipcMain.handle("app:getVersion", async () => app.getVersion());

  if (isDev) {
    sendUpdater({
      type: "error",
      message: "Auto-update só roda na versão instalada (.exe).",
    });
    return;
  }

  let autoUpdater;
  try {
    ({ autoUpdater } = require("electron-updater"));
  } catch (err) {
    sendUpdater({ type: "error", message: `Falha ao carregar updater: ${String(err)}` });
    return;
  }

  autoUpdaterRef = autoUpdater;
  autoUpdater.autoDownload = true;
  autoUpdater.autoInstallOnAppQuit = true;
  autoUpdater.allowDowngrade = false;

  try {
    autoUpdater.setFeedURL({
      provider: "github",
      owner: "devggoncalves",
      repo: "MITShare",
    });
  } catch {
    // app-update.yml already points to GitHub; setFeedURL is a hard guarantee.
  }

  autoUpdater.on("checking-for-update", () => sendUpdater({ type: "checking" }));
  autoUpdater.on("update-available", (info) => {
    sendUpdater({ type: "available", version: info.version });
  });
  autoUpdater.on("update-not-available", (info) => {
    sendUpdater({ type: "not-available", version: info?.version || app.getVersion() });
  });
  autoUpdater.on("download-progress", (progress) => {
    sendUpdater({ type: "progress", percent: progress.percent || 0 });
  });
  autoUpdater.on("update-downloaded", (info) => {
    sendUpdater({ type: "downloaded", version: info.version });
    setTimeout(() => {
      try {
        autoUpdater.quitAndInstall(false, true);
      } catch (err) {
        sendUpdater({
          type: "error",
          message: `Update baixado, mas falhou ao instalar: ${err?.message || String(err)}`,
        });
      }
    }, 1200);
  });
  autoUpdater.on("error", (err) => {
    sendUpdater({ type: "error", message: err?.message || String(err) });
  });

  const kick = () => {
    void runUpdateCheck("launch");
  };

  // Check as soon as the window can show UI events, then once more shortly after.
  if (mainWindow) {
    mainWindow.once("ready-to-show", kick);
  }
  setTimeout(kick, 2000);
  setTimeout(kick, 12000);
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1180,
    height: 780,
    minWidth: 960,
    minHeight: 640,
    backgroundColor: "#07070a",
    title: "MIT Share",
    icon: path.join(__dirname, "../build/icon.jpg"),
    show: false,
    webPreferences: {
      preload: path.join(__dirname, "preload.cjs"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
    },
  });

  mainWindow.once("ready-to-show", () => {
    mainWindow.show();
  });

  if (isDev) {
    mainWindow.loadURL("http://localhost:5174");
  } else {
    mainWindow.loadFile(path.join(__dirname, "../dist/index.html"));
  }
}

app.whenReady().then(() => {
  createWindow();
  setupAutoUpdater();
  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") app.quit();
});

ipcMain.handle("sources:list", async () => {
  const sources = await desktopCapturer.getSources({
    types: ["screen", "window"],
    thumbnailSize: { width: 320, height: 180 },
    fetchWindowIcons: true,
  });
  return sources.map((s) => ({
    id: s.id,
    name: s.name,
    displayId: s.display_id,
    thumbnailDataUrl: s.thumbnail.toDataURL(),
    appIconDataUrl: s.appIcon ? s.appIcon.toDataURL() : null,
  }));
});

ipcMain.handle("shell:openExternal", async (_evt, url) => {
  await shell.openExternal(url);
});
