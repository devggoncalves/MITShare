/**
 * Discord Rich Presence enquanto a live estiver ativa.
 * Requer DISCORD_CLIENT_ID (Application ID no Developer Portal).
 * Falha silenciosa se o Discord desktop não estiver aberto ou o ID faltar.
 */

const CLIENT_ID = process.env.DISCORD_CLIENT_ID || process.env.VITE_DISCORD_CLIENT_ID || "";

let rpc = null;
let ready = false;
let pending = null;

function loadRpc() {
  try {
    return require("discord-rpc");
  } catch {
    return null;
  }
}

function connect() {
  if (!CLIENT_ID || CLIENT_ID === "0") return null;
  if (rpc) return rpc;
  const DiscordRPC = loadRpc();
  if (!DiscordRPC) return null;

  DiscordRPC.register(CLIENT_ID);
  rpc = new DiscordRPC.Client({ transport: "ipc" });
  rpc.on("ready", () => {
    ready = true;
    if (pending) {
      applyActivity(pending);
      pending = null;
    }
  });
  rpc.login({ clientId: CLIENT_ID }).catch(() => {
    rpc = null;
    ready = false;
  });
  return rpc;
}

function applyActivity(activity) {
  if (!rpc || !ready) return;
  if (!activity) {
    rpc.clearActivity().catch(() => {});
    return;
  }
  rpc
    .setActivity({
      details: activity.details || "Transmitindo tela",
      state: activity.state || "MIT Share",
      startTimestamp: activity.startTimestamp || Date.now(),
      largeImageKey: activity.largeImageKey || "mitshare",
      largeImageText: activity.shareUrl || "MIT Share",
      instance: false,
    })
    .catch(() => {});
}

function setLivePresence(opts) {
  const client = connect();
  if (!client) return;
  const activity = {
    details: opts?.title || "Ao vivo",
    state: opts?.code ? `Código ${opts.code}` : "MIT Share",
    shareUrl: opts?.shareUrl,
    startTimestamp: Date.now(),
  };
  if (!ready) {
    pending = activity;
    return;
  }
  applyActivity(activity);
}

function clearPresence() {
  pending = null;
  if (!rpc || !ready) return;
  applyActivity(null);
}

function destroyPresence() {
  clearPresence();
  try {
    rpc?.destroy?.();
  } catch {
    /* ignore */
  }
  rpc = null;
  ready = false;
}

module.exports = { setLivePresence, clearPresence, destroyPresence };
