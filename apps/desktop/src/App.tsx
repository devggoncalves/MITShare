import { useEffect, useMemo, useRef, useState } from "react";
import { Room, RoomEvent, Track } from "livekit-client";
import { QUALITY_PRESETS, QualityPresetId } from "@mitshare/shared";
import { createRoom, reportViewers, setRoomStatus } from "./api";
import { captureSource, type CaptureStats } from "./capture";

type Source = MitShareSource;

export default function App() {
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
  const [updateInfo, setUpdateInfo] = useState<string | null>("Procurando atualização…");
  const [appVersion, setAppVersion] = useState<string>("");
  const [captureStats, setCaptureStats] = useState<CaptureStats | null>(null);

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
    void refreshSources();
    const id = window.setInterval(() => void refreshSources(), 4000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    void window.mitshare.getVersion().then(setAppVersion).catch(() => undefined);

    const off = window.mitshare.onUpdaterEvent((payload) => {
      if (payload.type === "checking") setUpdateInfo("Procurando atualização…");
      if (payload.type === "available") {
        setUpdateInfo(`Nova versão ${payload.version} encontrada. Baixando…`);
      }
      if (payload.type === "not-available") {
        setUpdateInfo(payload.version ? `Você está na versão mais recente (v${payload.version}).` : "Você está na versão mais recente.");
        window.setTimeout(() => setUpdateInfo(null), 4000);
      }
      if (payload.type === "progress") {
        setUpdateInfo(`Baixando atualização… ${Math.round(payload.percent)}%`);
      }
      if (payload.type === "downloaded") {
        setUpdateInfo(`Versão ${payload.version} pronta. Reiniciando para instalar…`);
      }
      if (payload.type === "error") {
        setUpdateInfo(`Auto-update: ${payload.message}`);
      }
    });

    void window.mitshare.checkForUpdates();
    const retry = window.setTimeout(() => void window.mitshare.checkForUpdates(), 5000);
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

  function syncViewerCount(room: Room) {
    const count = room.remoteParticipants.size;
    setViewers(count);
    const session = sessionRef.current;
    if (session) void reportViewers(session.code, session.hostSecret, count);
  }

  async function startShare() {
    if (!selected) return;
    setBusy(true);
    setError(null);
    try {
      const created = await createRoom({
        title,
        hostDisplayName: "Host",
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

  async function copyLink() {
    if (!shareUrl) return;
    await navigator.clipboard.writeText(shareUrl);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1500);
  }

  return (
    <div className="app">
      <header className="top">
        <div className="brand-lockup">
          <img className="brand-mark" src="./logo.jpg" alt="MIT Share" />
          <div>
            <p className="brand">
              <span className="mit">MIT</span>
              <span className="share">SHARE</span>
            </p>
            <h1>Compartilhar tela</h1>
          </div>
        </div>
        <div className="top-actions">
          {appVersion && <span className="version-chip">v{appVersion}</span>}
          <button
            type="button"
            className="ghost"
            onClick={() => {
              setUpdateInfo("Procurando atualização…");
              void window.mitshare.checkForUpdates();
            }}
          >
            Verificar update
          </button>
          <div className={`pill ${status}`}>{status === "live" ? "AO VIVO" : "Pronto"}</div>
        </div>
      </header>

      {updateInfo && <p className="update-banner">{updateInfo}</p>}

      <section className="grid">
        <div className="panel">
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
        </div>

        <div className="panel side">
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
              placeholder="Deixe vazio = público"
            />
          </label>

          {status !== "live" ? (
            <button className="primary" type="button" disabled={busy || !selected} onClick={() => void startShare()}>
              {busy ? "Iniciando…" : "Compartilhar minha tela"}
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
                  Captura real: {captureStats.width}×{captureStats.height} @ {captureStats.frameRate} fps
                </p>
              )}
            </div>
          )}

          {error && <p className="error">{error}</p>}
        </div>
      </section>

      <section className="preview panel">
        <h2>Preview local</h2>
        <video ref={previewRef} muted autoPlay playsInline />
      </section>
    </div>
  );
}
