import { FormEvent, useEffect, useMemo, useState } from "react";
import { useParams } from "react-router-dom";
import {
  LiveKitRoom,
  RoomAudioRenderer,
  VideoTrack,
  useTracks,
} from "@livekit/components-react";
import { Track } from "livekit-client";
import type { RoomPublicInfo } from "@mitshare/shared";
import { fetchRoom, joinRoom } from "../api";

function ScreenStage() {
  const tracks = useTracks([Track.Source.ScreenShare, Track.Source.Camera], {
    onlySubscribed: true,
  });
  const screen = tracks.find((t) => t.source === Track.Source.ScreenShare) ?? tracks[0];

  if (!screen) {
    return (
      <div className="stage empty">
        <p>Aguardando o host iniciar a transmissão…</p>
      </div>
    );
  }

  return (
    <div className="stage">
      <VideoTrack trackRef={screen} className="stage-video" />
    </div>
  );
}

export default function WatchPage() {
  const { code = "" } = useParams();
  const roomCode = code.toUpperCase();
  const [info, setInfo] = useState<RoomPublicInfo | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [livekitUrl, setLivekitUrl] = useState<string>("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [connecting, setConnecting] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const room = await fetchRoom(roomCode);
        if (!cancelled) setInfo(room);
      } catch (err) {
        if (!cancelled) setError(err instanceof Error ? err.message : "Sala indisponível");
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [roomCode]);

  const needsPassword = info?.visibility === "password";

  async function handleJoin(e?: FormEvent) {
    e?.preventDefault();
    setConnecting(true);
    setError(null);
    try {
      const result = await joinRoom(roomCode, password || undefined);
      setInfo(result.room);
      setToken(result.viewerToken);
      setLivekitUrl(result.livekitUrl);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Falha ao entrar");
    } finally {
      setConnecting(false);
    }
  }

  useEffect(() => {
    if (info && info.visibility === "public" && !token) {
      void handleJoin();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [info?.code, info?.visibility]);

  const title = useMemo(() => info?.title ?? `Sala ${roomCode}`, [info, roomCode]);

  if (error && !info) {
    return (
      <main className="shell">
        <div className="card center">
          <h1>Transmissão offline</h1>
          <p>{error}</p>
        </div>
      </main>
    );
  }

  if (!token) {
    return (
      <main className="shell">
        <form className="card join" onSubmit={handleJoin}>
          <div className="brand-lockup" style={{ marginBottom: 12 }}>
            <img className="brand-mark" src="/logo.jpg" alt="MIT Share" style={{ width: 56 }} />
            <p className="brand" style={{ fontSize: "1.6rem" }}>
              <span className="mit">MIT</span>
              <span className="share">SHARE</span>
            </p>
          </div>
          <h1>{title}</h1>
          <p className="muted">
            {info
              ? `${info.hostDisplayName} · até ${info.maxViewers} espectadores`
              : "Carregando sala…"}
          </p>
          {needsPassword && (
            <label>
              Senha da sala
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••"
                autoFocus
              />
            </label>
          )}
          {error && <p className="error">{error}</p>}
          <button type="submit" disabled={connecting || !info}>
            {connecting ? "Entrando…" : "Assistir"}
          </button>
        </form>
      </main>
    );
  }

  return (
    <main className="shell watch">
      <header className="watch-bar">
        <div>
          <p className="eyebrow live-dot">Ao vivo</p>
          <h1>{title}</h1>
        </div>
        <div className="watch-meta">
          <span>{info?.hostDisplayName}</span>
          <span>{info?.viewerCount ?? 0} assistindo</span>
          <span>{info?.quality}</span>
        </div>
      </header>
      <LiveKitRoom
        token={token}
        serverUrl={livekitUrl}
        connect
        audio
        video={false}
        onDisconnected={() => {
          setToken(null);
          setError("Desconectado. Tente entrar de novo.");
        }}
      >
        <ScreenStage />
        <RoomAudioRenderer />
      </LiveKitRoom>
    </main>
  );
}
