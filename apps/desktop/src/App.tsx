import { useEffect, useMemo, useRef, useState } from "react";
import { Room, RoomEvent, Track } from "livekit-client";
import { QUALITY_PRESETS, QualityPresetId } from "@mitshare/shared";
import { createRoom, reportViewers, setRoomStatus } from "./api";
import { captureSource, type CaptureStats } from "./capture";

type Source = MitShareSource;
type NavId = "transmit" | "history" | "prefs" | "about";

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
  const [appVersion, setAppVersion] = useState<string>("");
  const [captureStats, setCaptureStats] = useState<CaptureStats | null>(null);
  const [history, setHistory] = useState<HistoryItem[]>(() => loadHistory());
  const [hostName, setHostName] = useState("Host");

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
      };
      if (prefs.quality && QUALITY_PRESETS[prefs.quality]) setQuality(prefs.quality);
      if (typeof prefs.includeAudio === "boolean") setIncludeAudio(prefs.includeAudio);
      if (prefs.hostName?.trim()) setHostName(prefs.hostName);
      if (prefs.title?.trim()) setTitle(prefs.title);
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    localStorage.setItem(
      PREFS_KEY,
      JSON.stringify({ quality, includeAudio, hostName, title }),
    );
  }, [quality, includeAudio, hostName, title]);

  useEffect(() => {
    void refreshSources();
    const id = window.setInterval(() => void refreshSources(), 4000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    void window.mitshare.getVersion().then(setAppVersion).catch(() => undefined);

    const off = window.mitshare.onUpdaterEvent((payload) => {
      // Keep silent for checking / up-to-date; only surface download/install.
      if (payload.type === "available") {
        setUpdateInfo(`Atualizando para v${payload.version}…`);
      }
      if (payload.type === "progress") {
        setUpdateInfo(`Baixando atualização… ${Math.round(payload.percent)}%`);
      }
      if (payload.type === "downloaded") {
        setUpdateInfo(`v${payload.version} pronta. Reiniciando…`);
      }
      if (payload.type === "error" || payload.type === "not-available" || payload.type === "checking") {
        // no noisy banner
      }
    });

    void window.mitshare.checkForUpdates();
    const retry = window.setTimeout(() => void window.mitshare.checkForUpdates(), 8000);
    return () => {
      off();
      window.clearTimeout(retry);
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
    about: "Sobre",
  }[nav];

  const pageSub = {
    transmit: "Escolha a fonte, ajuste a qualidade e gere o link.",
    history: "Links recentes gerados neste computador.",
    prefs: "Padrões usados ao iniciar uma transmissão.",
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
    try {
      const created = await createRoom({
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
      pushHistory({
        code: created.room.code,
        title,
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

  return (
    <div className="app-shell">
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
                <label className="check">
                  <input
                    type="checkbox"
                    checked={includeAudio}
                    onChange={(e) => setIncludeAudio(e.target.checked)}
                    disabled={status === "live"}
                  />
                  Incluir áudio do sistema
                </label>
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
              <p className="meta">Preferências ficam salvas neste computador.</p>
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
                  onClick={() => void window.mitshare.openExternal("https://github.com/devggoncalves/MITShare")}
                >
                  GitHub
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {updateInfo && <div className="update-toast">{updateInfo}</div>}
    </div>
  );
}
