import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { Room, RoomEvent, Track } from "livekit-client";
import { QUALITY_PRESETS, QualityPresetId } from "@mitshare/shared";
import {
  announceDiscord,
  claimHostRoom,
  createRoom,
  fetchDiscordInfo,
  reportViewers,
  setRoomStatus,
  type DiscordInfo,
} from "./api";
import { captureSource, type CaptureStats } from "./capture";
import {
  resolveLicenseGate,
  submitActivationKey,
  type LicenseGateState,
} from "./license";

type Source = MitShareSource;
type NavId = "transmit" | "history" | "prefs" | "about" | "discord";
type PendingHost = { code: string; secret: string };

type HistoryItem = {
  code: string;
  title: string;
  shareUrl: string;
  at: string;
};

const HISTORY_KEY = "mitshare.history.v1";
const PREFS_KEY = "mitshare.prefs.v1";

function loadHistory(): HistoryItem[] {
  try {
    const raw = localStorage.getItem(HISTORY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as HistoryItem[];
    return Array.isArray(parsed) ? parsed.slice(0, 20) : [];
  } catch {
    return [];
  }
}

function saveHistory(items: HistoryItem[]) {
  localStorage.setItem(HISTORY_KEY, JSON.stringify(items.slice(0, 20)));
}

export default function App() {
  const [nav, setNav] = useState<NavId>("transmit");
  const [sources, setSources] = useState<Source[]>([]);
  const [selected, setSelected] = useState<string>("");
  const [quality, setQuality] = useState<QualityPresetId>("1080p60");
  const [includeAudio, setIncludeAudio] = useState(true);
  const [password, setPassword] = useState("");
  const [title, setTitle] = useState("Minha tela");
  const [shareUrl, setShareUrl] = useState("");
  const [status, setStatus] = useState<"idle" | "live" | "paused">("idle");
  const [viewers, setViewers] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const [updateInfo, setUpdateInfo] = useState<string | null>(null);
  const [updateScanning, setUpdateScanning] = useState(true);
  const [appVersion, setAppVersion] = useState<string>("");
  const [captureStats, setCaptureStats] = useState<CaptureStats | null>(null);
  const [history, setHistory] = useState<HistoryItem[]>(() => loadHistory());
  const [hostName, setHostName] = useState("Host");
  const [discordAnnounce, setDiscordAnnounce] = useState(true);
  const [discordInfo, setDiscordInfo] = useState<DiscordInfo | null>(null);
  const [discordError, setDiscordError] = useState<string | null>(null);
  const [pendingHost, setPendingHost] = useState<PendingHost | null>(null);
  const [license, setLicense] = useState<LicenseGateState>({ status: "checking" });
  const [activationKey, setActivationKey] = useState("");
  const [activationBusy, setActivationBusy] = useState(false);

  const roomRef = useRef<Room | null>(null);
  const localStreamRef = useRef<MediaStream | null>(null);
  const sessionRef = useRef<{ code: string; hostSecret: string } | null>(null);
  const previewRef = useRef<HTMLVideoElement>(null);

  async function refreshSources() {
    const list = await window.mitshare.listSources();
    setSources(list);
    if (!selected && list[0]) setSelected(list[0].id);
  }

  useEffect(() => {
    try {
      const raw = localStorage.getItem(PREFS_KEY);
      if (!raw) return;
      const prefs = JSON.parse(raw) as {
        quality?: QualityPresetId;
        includeAudio?: boolean;
        hostName?: string;
        title?: string;
        discordAnnounce?: boolean;
      };
      if (prefs.quality && QUALITY_PRESETS[prefs.quality]) setQuality(prefs.quality);
      if (typeof prefs.includeAudio === "boolean") setIncludeAudio(prefs.includeAudio);
      if (prefs.hostName?.trim()) setHostName(prefs.hostName);
      if (prefs.title?.trim()) setTitle(prefs.title);
      if (typeof prefs.discordAnnounce === "boolean") setDiscordAnnounce(prefs.discordAnnounce);
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    localStorage.setItem(
      PREFS_KEY,
      JSON.stringify({ quality, includeAudio, hostName, title, discordAnnounce }),
    );
  }, [quality, includeAudio, hostName, title, discordAnnounce]);

  useEffect(() => {
    void fetchDiscordInfo()
      .then((info) => {
        setDiscordInfo(info);
        setDiscordError(null);
      })
      .catch((err) => {
        setDiscordError(err instanceof Error ? err.message : "Falha ao carregar Discord");
      });
  }, []);

  useEffect(() => {
    function applyDeepLink(link: DeepLinkHost | null) {
      if (!link?.code || !link?.secret) return;
      setPendingHost({ code: link.code, secret: link.secret });
      setTitle((t) => (t === "Minha tela" ? `Sala ${link.code}` : t));
      setNav("transmit");
      setError(null);
    }

    void window.mitshare.consumeDeepLink().then(applyDeepLink).catch(() => undefined);
    return window.mitshare.onDeepLink(applyDeepLink);
  }, []);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const next = await resolveLicenseGate();
      if (!cancelled) setLicense(next);
    })();
    const recheck = window.setInterval(() => {
      void resolveLicenseGate().then((next) => {
        if (!cancelled) setLicense(next);
      });
    }, 6 * 60 * 60 * 1000);
    return () => {
      cancelled = true;
      window.clearInterval(recheck);
    };
  }, []);

  useEffect(() => {
    if (license.status !== "ready") return;
    void refreshSources();
    const id = window.setInterval(() => void refreshSources(), 4000);
    return () => window.clearInterval(id);
  }, [license.status]);

  useEffect(() => {
    void window.mitshare.getVersion().then(setAppVersion).catch(() => undefined);

    let hideScanTimer: number | undefined;
    const off = window.mitshare.onUpdaterEvent((payload) => {
      if (payload.type === "checking") {
        setUpdateScanning(true);
        setUpdateInfo("Buscando atualizações…");
      }
      if (payload.type === "available") {
        setUpdateScanning(true);
        setUpdateInfo(`Atualização encontrada · v${payload.version}`);
      }
      if (payload.type === "progress") {
        setUpdateScanning(true);
        setUpdateInfo(`Baixando atualização… ${Math.round(payload.percent)}%`);
      }
      if (payload.type === "downloaded") {
        setUpdateScanning(false);
        setUpdateInfo(`v${payload.version} pronta. Reiniciando…`);
      }
      if (payload.type === "not-available") {
        setUpdateScanning(false);
        setUpdateInfo("Você está na versão mais recente.");
        hideScanTimer = window.setTimeout(() => setUpdateInfo(null), 1400);
      }
      if (payload.type === "error") {
        const raw = payload.message || "";
        // Feed ausente / rede: não assusta o usuário com stack do electron-updater
        if (/latest\.yml|404|ENOTFOUND|net::ERR_|HttpError/i.test(raw)) {
          setUpdateScanning(false);
          setUpdateInfo("Você está na versão mais recente.");
          hideScanTimer = window.setTimeout(() => setUpdateInfo(null), 1400);
          return;
        }
        setUpdateScanning(false);
        setUpdateInfo("Não foi possível verificar atualizações agora.");
        hideScanTimer = window.setTimeout(() => setUpdateInfo(null), 2200);
      }
    });

    setUpdateScanning(true);
    setUpdateInfo("Buscando atualizações…");
    void window.mitshare.checkForUpdates();
    const retry = window.setTimeout(() => void window.mitshare.checkForUpdates(), 8000);
    // fallback se o updater não responder (dev)
    const fallback = window.setTimeout(() => {
      setUpdateScanning((on) => {
        if (on) setUpdateInfo(null);
        return false;
      });
    }, 14000);
    return () => {
      off();
      window.clearTimeout(retry);
      window.clearTimeout(fallback);
      if (hideScanTimer) window.clearTimeout(hideScanTimer);
    };
  }, []);

  useEffect(() => {
    return () => {
      void stopShare(true);
    };
  }, []);

  const selectedSource = useMemo(
    () => sources.find((s) => s.id === selected),
    [sources, selected],
  );

  const pageTitle = {
    transmit: "Transmitir",
    history: "Histórico",
    prefs: "Preferências",
    discord: "Discord",
    about: "Sobre",
  }[nav];

  const pageSub = {
    transmit: "Escolha a fonte, ajuste a qualidade e gere o link.",
    history: "Links recentes gerados neste computador.",
    prefs: "Padrões usados ao iniciar uma transmissão.",
    discord: "Servidor MIT FPS · cargos e anúncios de live.",
    about: "Identidade e versão do MIT Share.",
  }[nav];

  function syncViewerCount(room: Room) {
    const count = room.remoteParticipants.size;
    setViewers(count);
    const session = sessionRef.current;
    if (session) void reportViewers(session.code, session.hostSecret, count);
  }

  function pushHistory(item: HistoryItem) {
    setHistory((prev) => {
      const next = [item, ...prev.filter((h) => h.code !== item.code)].slice(0, 20);
      saveHistory(next);
      return next;
    });
  }

  async function startShare() {
    if (!selected) return;
    setBusy(true);
    setError(null);
    const fromDiscord = Boolean(pendingHost);
    try {
      const created = pendingHost
        ? await claimHostRoom(pendingHost.code, pendingHost.secret)
        : await createRoom({
            title,
            hostDisplayName: hostName.trim() || "Host",
            quality,
            includeAudio,
            visibility: password.trim() ? "password" : "public",
            password: password.trim() || undefined,
          });

      sessionRef.current = {
        code: created.room.code,
        hostSecret: created.hostSecret,
      };
      setShareUrl(created.shareUrl);
      setPendingHost(null);
      pushHistory({
        code: created.room.code,
        title: created.room.title || title,
        shareUrl: created.shareUrl,
        at: new Date().toISOString(),
      });

      const { stream: media, stats } = await captureSource(selected, quality, includeAudio);
      localStreamRef.current = media;
      setCaptureStats(stats);
      if (previewRef.current) {
        previewRef.current.srcObject = media;
        await previewRef.current.play().catch(() => undefined);
      }

      const preset = QUALITY_PRESETS[quality];
      const room = new Room({
        adaptiveStream: false,
        dynacast: false,
        publishDefaults: {
          videoCodec: "h264",
          screenShareEncoding: {
            maxBitrate: preset.maxBitrate,
            maxFramerate: preset.maxFramerate,
          },
          screenShareSimulcastLayers: [],
          degradationPreference: preset.maxFramerate >= 60 ? "maintain-framerate" : "maintain-resolution",
        },
      });
      roomRef.current = room;
      room.on(RoomEvent.ParticipantConnected, () => syncViewerCount(room));
      room.on(RoomEvent.ParticipantDisconnected, () => syncViewerCount(room));

      await room.connect(created.livekitUrl, created.hostToken);

      for (const track of media.getVideoTracks()) {
        await room.localParticipant.publishTrack(track, {
          source: Track.Source.ScreenShare,
          simulcast: false,
          videoCodec: "h264",
          videoEncoding: {
            maxBitrate: preset.maxBitrate,
            maxFramerate: preset.maxFramerate,
          },
          degradationPreference: preset.maxFramerate >= 60 ? "maintain-framerate" : "maintain-resolution",
        });
      }
      for (const track of media.getAudioTracks()) {
        await room.localParticipant.publishTrack(track, {
          source: Track.Source.ScreenShareAudio,
        });
      }

      await setRoomStatus(created.room.code, created.hostSecret, "live");
      setStatus("live");
      syncViewerCount(room);
      setNav("transmit");

      void window.mitshare
        .setDiscordPresence({
          title: created.room.title || title,
          code: created.room.code,
          shareUrl: created.shareUrl,
        })
        .catch(() => undefined);

      // Sala do /mitshare já postou no #mit-share; senão só posta se "Transmitir no Discord".
      if (discordAnnounce && !fromDiscord) {
        void announceDiscord(created.room.code, created.hostSecret).catch(() => undefined);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Falha ao iniciar");
      await stopShare(true);
    } finally {
      setBusy(false);
    }
  }

  async function stopShare(silent = false) {
    const session = sessionRef.current;
    const room = roomRef.current;
    roomRef.current = null;
    sessionRef.current = null;

    try {
      await room?.disconnect();
    } catch { /* ignore */ }

    localStreamRef.current?.getTracks().forEach((t) => t.stop());
    localStreamRef.current = null;
    if (previewRef.current) previewRef.current.srcObject = null;

    if (session) {
      try {
        await setRoomStatus(session.code, session.hostSecret, "ended");
      } catch { /* ignore */ }
    }

    void window.mitshare.setDiscordPresence(null).catch(() => undefined);

    setStatus("idle");
    setViewers(0);
    setCaptureStats(null);
    if (!silent) setShareUrl("");
  }

  async function copyLink(url = shareUrl) {
    if (!url) return;
    await navigator.clipboard.writeText(url);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1500);
  }

  function clearHistory() {
    setHistory([]);
    saveHistory([]);
  }

  async function onActivate(e: FormEvent) {
    e.preventDefault();
    setActivationBusy(true);
    try {
      const next = await submitActivationKey(activationKey);
      setLicense(next);
      if (next.status === "ready") setActivationKey("");
    } catch (err) {
      setLicense({
        status: "need-key",
        message: err instanceof Error ? err.message : "Falha na ativação.",
        info: {
          mode: "key",
          requiresActivation: true,
          keyId: null,
          ttlDays: 30,
          graceHours: 72,
        },
      });
    } finally {
      setActivationBusy(false);
    }
  }

  const licenseBlocked = license.status !== "ready";

  return (
    <div className="app-shell">
      <header className="titlebar">
        <div className="titlebar-drag">
          <img className="titlebar-mark" src="./logo.png" alt="" />
          <p className="brand titlebar-brand">
            <span className="mit">MIT</span>
            <span className="share">SHARE</span>
          </p>
          {appVersion ? <span className="titlebar-ver">v{appVersion}</span> : null}
        </div>
        <div className="titlebar-controls">
          <button
            type="button"
            className="chrome-btn"
            title="Minimizar"
            onClick={() => void window.mitshare.minimizeWindow()}
          >
            −
          </button>
          <button
            type="button"
            className="chrome-btn chrome-close"
            title="Fechar"
            onClick={() => void window.mitshare.closeWindow()}
          >
            ×
          </button>
        </div>
      </header>

      {licenseBlocked ? (
        <div className="license-gate">
          <div className="license-card">
            <img className="brand-mark" src="./logo.png" alt="" />
            <h1>Ativação</h1>
            {license.status === "checking" && (
              <p className="meta">Verificando licença…</p>
            )}
            {license.status === "error" && (
              <>
                <p className="error">{license.message}</p>
                <button
                  type="button"
                  className="primary"
                  onClick={() => {
                    setLicense({ status: "checking" });
                    void resolveLicenseGate().then(setLicense);
                  }}
                >
                  Tentar de novo
                </button>
              </>
            )}
            {license.status === "need-key" && (
              <>
                <p>{license.message || "Informe a chave de ativação."}</p>
                <p className="meta">
                  Validade: {license.info.ttlDays} dias por ativação. Quando a chave
                  da comunidade for trocada, o app pede a nova.
                </p>
                <form className="license-form" onSubmit={(e) => void onActivate(e)}>
                  <label>
                    Chave de ativação
                    <input
                      type="text"
                      value={activationKey}
                      onChange={(e) => setActivationKey(e.target.value)}
                      placeholder="Cole a chave aqui"
                      autoFocus
                      disabled={activationBusy}
                      spellCheck={false}
                    />
                  </label>
                  <button
                    type="submit"
                    className="primary"
                    disabled={activationBusy || !activationKey.trim()}
                  >
                    {activationBusy ? "Ativando…" : "Ativar MIT Share"}
                  </button>
                </form>
              </>
            )}
          </div>
        </div>
      ) : (
      <div className="app-body">
      <aside className="sidebar">
        <div className="sidebar-brand">
          <img className="brand-mark" src="./logo.png" alt="" />
          <div>
            <p className="brand">
              <span className="mit">MIT</span>
              <span className="share">SHARE</span>
            </p>
            <p className="brand-sub">Desktop</p>
          </div>
        </div>

        <nav className="nav" aria-label="Principal">
          <button
            type="button"
            className={`nav-item ${nav === "transmit" ? "active" : ""}`}
            onClick={() => setNav("transmit")}
          >
            <span className="nav-ico">◉</span> Transmitir
          </button>
          <button
            type="button"
            className={`nav-item ${nav === "history" ? "active" : ""}`}
            onClick={() => setNav("history")}
          >
            <span className="nav-ico">◷</span> Histórico
          </button>
          <button
            type="button"
            className={`nav-item ${nav === "prefs" ? "active" : ""}`}
            onClick={() => setNav("prefs")}
          >
            <span className="nav-ico">⚙</span> Preferências
          </button>
          <button
            type="button"
            className={`nav-item ${nav === "discord" ? "active" : ""}`}
            onClick={() => setNav("discord")}
          >
            <span className="nav-ico">◎</span> Discord
          </button>
          <button
            type="button"
            className={`nav-item ${nav === "about" ? "active" : ""}`}
            onClick={() => setNav("about")}
          >
            <span className="nav-ico">ⓘ</span> Sobre
          </button>
        </nav>

        <div className="sidebar-footer">
          <div className="sidebar-meta">
            <span>{appVersion ? `v${appVersion}` : "MIT Share"}</span>
            <div className={`pill ${status}`}>{status === "live" ? "AO VIVO" : "Pronto"}</div>
          </div>
        </div>
      </aside>

      <div className="main">
        <header className="main-header">
          <div>
            <h1>{pageTitle}</h1>
            <p>{pageSub}</p>
          </div>
        </header>

        <div className="main-body">
          {nav === "transmit" && (
            <div className="transmit-grid">
              {pendingHost && status !== "live" && (
                <div className="panel" style={{ gridColumn: "1 / -1" }}>
                  <p className="meta" style={{ margin: 0 }}>
                    Sala do Discord pronta: <strong>{pendingHost.code}</strong> — escolha a fonte e
                    clique em Compartilhar. O link já está (ou será) no #mit-share.
                  </p>
                  <button type="button" className="ghost" onClick={() => setPendingHost(null)}>
                    Usar sala nova em vez desta
                  </button>
                </div>
              )}
              <section className="panel">
                <div className="panel-head">
                  <h2>Fonte</h2>
                  <button className="ghost" type="button" onClick={() => void refreshSources()}>
                    Atualizar
                  </button>
                </div>
                <div className="sources">
                  {sources.map((s) => (
                    <button
                      key={s.id}
                      type="button"
                      className={`source ${selected === s.id ? "active" : ""}`}
                      onClick={() => setSelected(s.id)}
                      disabled={status === "live"}
                    >
                      <img src={s.thumbnailDataUrl} alt="" />
                      <span>{s.name}</span>
                    </button>
                  ))}
                </div>
              </section>

              <section className="panel controls">
                <label>
                  Título
                  <input value={title} onChange={(e) => setTitle(e.target.value)} disabled={status === "live"} />
                </label>
                <label>
                  Qualidade
                  <select
                    value={quality}
                    onChange={(e) => setQuality(e.target.value as QualityPresetId)}
                    disabled={status === "live"}
                  >
                    {Object.values(QUALITY_PRESETS).map((p) => (
                      <option key={p.id} value={p.id}>{p.label}</option>
                    ))}
                  </select>
                </label>
                <div className="checks-row">
                  <label className="check">
                    <input
                      type="checkbox"
                      checked={includeAudio}
                      onChange={(e) => setIncludeAudio(e.target.checked)}
                      disabled={status === "live"}
                    />
                    Incluir áudio do sistema
                  </label>
                  <label className="check">
                    <input
                      type="checkbox"
                      checked={Boolean(pendingHost) || discordAnnounce}
                      onChange={(e) => setDiscordAnnounce(e.target.checked)}
                      disabled={status === "live" || Boolean(pendingHost)}
                    />
                    Transmitir no Discord
                  </label>
                </div>
                <p className="meta" style={{ marginTop: -6 }}>
                  {pendingHost
                    ? "Sala veio do Discord — o link já está no #mit-share."
                    : "Discord: link no #mit-share (some ao encerrar)."}
                </p>
                <label>
                  Senha (opcional)
                  <input
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    disabled={status === "live"}
                    placeholder="Vazio = público"
                  />
                </label>

                {status !== "live" ? (
                  <button className="primary" type="button" disabled={busy || !selected} onClick={() => void startShare()}>
                    {busy ? "Iniciando…" : "Compartilhar tela"}
                  </button>
                ) : (
                  <button className="danger" type="button" onClick={() => void stopShare()}>
                    Encerrar transmissão
                  </button>
                )}

                {shareUrl && (
                  <div className="link-box">
                    <p>Link da sala</p>
                    <code>{shareUrl}</code>
                    <div className="row">
                      <button type="button" className="ghost" onClick={() => void copyLink()}>
                        {copied ? "Copiado" : "Copiar link"}
                      </button>
                      <button type="button" className="ghost" onClick={() => void window.mitshare.openExternal(shareUrl)}>
                        Abrir no navegador
                      </button>
                    </div>
                    <p className="meta">{viewers} espectador(es) · {selectedSource?.name}</p>
                    {captureStats && (
                      <p className="meta capture-stats">
                        Captura: {captureStats.width}×{captureStats.height} @ {captureStats.frameRate} fps
                      </p>
                    )}
                  </div>
                )}

                {error && <p className="error">{error}</p>}

                <div className="panel preview-panel" style={{ marginTop: 4 }}>
                  <div className="panel-head">
                    <h2>Preview</h2>
                  </div>
                  <video ref={previewRef} muted autoPlay playsInline />
                </div>
              </section>
            </div>
          )}

          {nav === "history" && (
            <div className="stack">
              <div className="panel-head" style={{ padding: 0 }}>
                <h2>Sessões recentes</h2>
                {history.length > 0 && (
                  <button type="button" className="ghost" onClick={clearHistory}>
                    Limpar
                  </button>
                )}
              </div>
              {history.length === 0 ? (
                <div className="empty">Nenhum link gerado ainda neste PC.</div>
              ) : (
                history.map((item) => (
                  <article key={`${item.code}-${item.at}`} className="list-card">
                    <strong>{item.title || item.code}</strong>
                    <p className="meta">{new Date(item.at).toLocaleString()} · {item.code}</p>
                    <code className="meta">{item.shareUrl}</code>
                    <div className="row">
                      <button type="button" className="ghost" onClick={() => void copyLink(item.shareUrl)}>
                        Copiar
                      </button>
                      <button type="button" className="ghost" onClick={() => void window.mitshare.openExternal(item.shareUrl)}>
                        Abrir
                      </button>
                    </div>
                  </article>
                ))
              )}
            </div>
          )}

          {nav === "prefs" && (
            <div className="prefs-grid panel">
              <label>
                Nome do host
                <input value={hostName} onChange={(e) => setHostName(e.target.value)} />
              </label>
              <label>
                Título padrão
                <input value={title} onChange={(e) => setTitle(e.target.value)} disabled={status === "live"} />
              </label>
              <label>
                Qualidade padrão
                <select
                  value={quality}
                  onChange={(e) => setQuality(e.target.value as QualityPresetId)}
                  disabled={status === "live"}
                >
                  {Object.values(QUALITY_PRESETS).map((p) => (
                    <option key={p.id} value={p.id}>{p.label}</option>
                  ))}
                </select>
              </label>
              <label className="check">
                <input
                  type="checkbox"
                  checked={includeAudio}
                  onChange={(e) => setIncludeAudio(e.target.checked)}
                  disabled={status === "live"}
                />
                Incluir áudio do sistema por padrão
              </label>
              <label className="check">
                <input
                  type="checkbox"
                  checked={discordAnnounce}
                  onChange={(e) => setDiscordAnnounce(e.target.checked)}
                />
                Transmitir no Discord (padrão)
              </label>
              <p className="meta">
                Preferências ficam salvas neste computador. O mesmo controle aparece em Transmitir.
              </p>
            </div>
          )}

          {nav === "discord" && (
            <div className="panel about-card">
              <h2 style={{ margin: 0 }}>Servidor MIT FPS</h2>
              <p className="meta">
                Transmissões pelo bot Discord exigem um destes cargos:{" "}
                <strong>Moderador</strong>, <strong>Assinante</strong>,{" "}
                <strong>Server Booster</strong> ou <strong>MitScreamer</strong>.
              </p>
              <p className="meta">
                Moderadores atribuem <strong>MitScreamer</strong> a teladores com{" "}
                <code>/mitscreamer</code>. Criar link no Discord: <code>/mitshare</code>.
              </p>
              {discordInfo?.note && <p className="meta">{discordInfo.note}</p>}
              {discordError && <p className="error">{discordError}</p>}
              <div className="row">
                <button
                  type="button"
                  className="primary"
                  disabled={!discordInfo?.inviteUrl}
                  onClick={() => {
                    if (discordInfo?.inviteUrl) {
                      void window.mitshare.openExternal(discordInfo.inviteUrl);
                    }
                  }}
                >
                  {discordInfo?.label || "Entrar no Discord"}
                </button>
              </div>
            </div>
          )}

          {nav === "about" && (
            <div className="panel about-card">
              <img className="brand-mark" src="./logo.png" alt="MIT Share" />
              <p className="brand" style={{ fontSize: "1.6rem" }}>
                <span className="mit">MIT</span>
                <span className="share">SHARE</span>
              </p>
              <p className="meta">
                Compartilhe a tela do Windows e envie um link. Quem receber assiste no navegador.
              </p>
              <p className="meta">Versão {appVersion || "—"}</p>
              {license.status === "ready" && (
                <p className="meta">
                  Licença: {license.mode === "open" ? "aberta (comunidade)" : "ativada"}
                  {license.expiresAt
                    ? ` · válida até ${new Date(license.expiresAt).toLocaleDateString()}`
                    : ""}
                </p>
              )}
              <div className="row">
                <button
                  type="button"
                  className="ghost"
                  onClick={() => void window.mitshare.openExternal("https://mitshare.vercel.app")}
                >
                  Abrir site
                </button>
                <button
                  type="button"
                  className="ghost"
                  onClick={() =>
                    void window.mitshare.openExternal(
                      discordInfo?.inviteUrl || "https://discord.gg/rtdR6rfVG",
                    )
                  }
                >
                  Discord
                </button>
                <button
                  type="button"
                  className="ghost"
                  onClick={() => void window.mitshare.openExternal("https://github.com/devggoncalves/MITShare")}
                >
                  GitHub
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      </div>
      )}

      {(updateScanning || updateInfo) && (
        <div className={`update-overlay ${updateScanning ? "scanning" : ""}`} role="status">
          <div className="update-card">
            {updateScanning && <div className="update-spinner" aria-hidden />}
            <p>{updateInfo || "Buscando atualizações…"}</p>
          </div>
        </div>
      )}
    </div>
  );
}
