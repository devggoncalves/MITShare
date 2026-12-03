const {
  app,
  BrowserWindow,
  ipcMain,
  desktopCapturer,
  shell,
  Tray,
  Menu,
  nativeImage,
} = require("electron");
const path = require("node:path");
const { setLivePresence, clearPresence, destroyPresence } = require("./presence.cjs");

const isDev = !app.isPackaged;
let mainWindow = null;
let tray = null;
let autoUpdaterRef = null;
let isQuitting = false;
/** @type {{ code: string, secret: string } | null} */
let pendingDeepLink = null;

const PROTOCOL = "mitshare";

function iconPath() {
  return path.join(__dirname, "../assets/icon.ico");
}

function parseDeepLink(url) {
  if (!url || typeof url !== "string") return null;
  try {
    const normalized = url.replace(`${PROTOCOL}://`, "https://mitshare.local/");
    const u = new URL(normalized);
    const code = (u.searchParams.get("code") || "").toUpperCase();
    const secret = u.searchParams.get("secret") || "";
    if (!code || !secret) return null;
    if (u.pathname.replace(/^\//, "") !== "host" && !u.hostname.includes("host")) {
      // mitshare://host?code=&secret= → hostname "host"
      if (u.hostname !== "host" && !u.pathname.includes("host")) {
        // still accept if query present
      }
    }
    return { code, secret };
  } catch {
    return null;
  }
}

function findDeepLinkInArgv(argv = process.argv) {
  return argv.map(parseDeepLink).find(Boolean) || null;
}

function sendDeepLink(payload) {
  if (!payload) return;
  pendingDeepLink = payload;
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send("deep-link", payload);
  }
}

function sendUpdater(payload) {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send("updater:event", payload);
  }
}

function showMainWindow() {
  if (!mainWindow || mainWindow.isDestroyed()) return;
  mainWindow.setSkipTaskbar(false);
  if (mainWindow.isMinimized()) mainWindow.restore();
  mainWindow.show();
  mainWindow.focus();
}

function hideToTray() {
  if (!mainWindow || mainWindow.isDestroyed()) return;
  mainWindow.setSkipTaskbar(true);
  mainWindow.hide();
}

function createTray() {
  if (tray) return;
  const image = nativeImage.createFromPath(iconPath());
  tray = new Tray(image.isEmpty() ? nativeImage.createEmpty() : image);
  tray.setToolTip("MIT Share");
  tray.setContextMenu(
    Menu.buildFromTemplate([
      {
        label: "Abrir MIT Share",
        click: () => showMainWindow(),
      },
      { type: "separator" },
      {
        label: "Sair",
        click: () => {
          isQuitting = true;
          app.quit();
        },
      },
    ]),
  );
  tray.on("click", () => showMainWindow());
  tray.on("double-click", () => showMainWindow());
}

async function runUpdateCheck(reason = "launch") {
  if (!autoUpdaterRef) {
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

  if (isDev) return;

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
    // app-update.yml already points to GitHub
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
        // silent + relaunch: instala no próprio app sem abrir o wizard do NSIS
        isQuitting = true;
        destroyPresence();
        if (tray) {
          try {
            tray.destroy();
          } catch {
            /* ignore */
          }
          tray = null;
        }
        autoUpdater.quitAndInstall(true, true);
      } catch (err) {
        sendUpdater({
          type: "error",
          message: `Update baixado, mas falhou ao instalar: ${err?.message || String(err)}`,
        });
      }
    }, 800);
  });
  autoUpdater.on("error", (err) => {
    const raw = err?.message || String(err);
    // Missing GitHub release feed / 404 → treat as "no update", not a scary overlay dump.
    if (/latest\.yml|404|ENOTFOUND|net::ERR_/i.test(raw)) {
      sendUpdater({ type: "not-available", version: app.getVersion() });
      return;
    }
    const short = raw.split("\n")[0].slice(0, 120);
    sendUpdater({ type: "error", message: short });
  });

  const kick = () => {
    void runUpdateCheck("launch");
  };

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
    icon: iconPath(),
    show: false,
    frame: false,
    titleBarStyle: "hidden",
    maximizable: false,
    fullscreenable: false,
    webPreferences: {
      preload: path.join(__dirname, "preload.cjs"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
    },
  });

  mainWindow.once("ready-to-show", () => {
    mainWindow.show();
    if (pendingDeepLink) {
      sendDeepLink(pendingDeepLink);
    }
  });

  mainWindow.webContents.on("did-finish-load", () => {
    if (pendingDeepLink) sendDeepLink(pendingDeepLink);
  });

  mainWindow.on("maximize", () => {
    if (mainWindow.isMaximized()) mainWindow.unmaximize();
  });

  mainWindow.on("minimize", (event) => {
    event.preventDefault();
    hideToTray();
  });

  mainWindow.on("close", (event) => {
    if (!isQuitting) {
      event.preventDefault();
      hideToTray();
    }
  });

  if (isDev) {
    mainWindow.loadURL("http://localhost:5174");
  } else {
    mainWindow.loadFile(path.join(__dirname, "../dist/index.html"));
  }
}

// Single instance — deep links on Windows arrive via second-instance argv
const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
} else {
  app.on("second-instance", (_event, argv) => {
    const link = findDeepLinkInArgv(argv);
    if (link) sendDeepLink(link);
    showMainWindow();
  });

  if (process.defaultApp) {
    if (process.argv.length >= 2) {
      app.setAsDefaultProtocolClient(PROTOCOL, process.execPath, [
        path.resolve(process.argv[1]),
      ]);
    }
  } else {
    app.setAsDefaultProtocolClient(PROTOCOL);
  }

  // macOS
  app.on("open-url", (event, url) => {
    event.preventDefault();
    const link = parseDeepLink(url);
    if (link) sendDeepLink(link);
  });

  pendingDeepLink = findDeepLinkInArgv(process.argv);

  app.whenReady().then(() => {
    createTray();
    createWindow();
    setupAutoUpdater();
    app.on("activate", () => {
      if (BrowserWindow.getAllWindows().length === 0) createWindow();
      else showMainWindow();
    });
  });
}

app.on("before-quit", () => {
  isQuitting = true;
  destroyPresence();
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") app.quit();
});

ipcMain.handle("discord:setPresence", async (_evt, payload) => {
  if (!payload) {
    clearPresence();
    return { ok: true };
  }
  setLivePresence(payload);
  return { ok: true };
});

ipcMain.handle("deepLink:consume", async () => {
  const link = pendingDeepLink;
  pendingDeepLink = null;
  return link;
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

ipcMain.handle("window:minimize", async () => {
  hideToTray();
});

ipcMain.handle("window:close", async () => {
  isQuitting = true;
  destroyPresence();
  app.quit();
});
