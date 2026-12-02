import {
  CreateRoomRequest,
  QUALITY_PRESETS,
  QualityPresetId,
  RoomPublicInfo,
  RoomStatus,
  RoomVisibility,
} from "@mitshare/shared";
import { config } from "./config.js";
import { createRoomCodeGenerator } from "./codes.js";
import { hashPassword, newHostSecret, verifyPassword } from "./crypto.js";
import { db, RoomRow } from "./db.js";
import { mintParticipantToken } from "./livekit.js";

const nextCode = createRoomCodeGenerator(config.roomCodeLength);

function toPublic(row: RoomRow): RoomPublicInfo {
  return {
    code: row.code,
    title: row.title,
    hostDisplayName: row.host_display_name,
    status: row.status as RoomStatus,
    visibility: row.visibility as RoomVisibility,
    viewerCount: row.viewer_count,
    maxViewers: row.max_viewers,
    quality: row.quality as QualityPresetId,
    hasAudio: row.has_audio === 1,
    createdAt: row.created_at,
    endsAt: row.ends_at,
  };
}

function getRoom(code: string): RoomRow | undefined {
  return db.prepare("SELECT * FROM rooms WHERE code = ?").get(code.toUpperCase()) as RoomRow | undefined;
}

function assertLive(row: RoomRow) {
  if (row.status === "ended" || (row.ends_at && Date.parse(row.ends_at) < Date.now())) {
    if (row.status !== "ended") {
      db.prepare("UPDATE rooms SET status = 'ended', ended_at = ? WHERE code = ?").run(
        new Date().toISOString(),
        row.code,
      );
    }
    const err = new Error("Esta transmissão foi encerrada.");
    (err as Error & { statusCode?: number }).statusCode = 410;
    throw err;
  }
}

export async function createRoom(input: CreateRoomRequest) {
  const quality = (input.quality ?? "720p30") as QualityPresetId;
  if (!QUALITY_PRESETS[quality]) {
    throw Object.assign(new Error("Preset de qualidade inválido."), { statusCode: 400 });
  }

  const visibility: RoomVisibility = input.visibility === "password" ? "password" : "public";
  if (visibility === "password" && !input.password?.trim()) {
    throw Object.assign(new Error("Informe uma senha para sala protegida."), { statusCode: 400 });
  }

  let code = nextCode();
  for (let i = 0; i < 8 && getRoom(code); i++) code = nextCode();
  if (getRoom(code)) throw new Error("Não foi possível gerar um código único.");

  const now = new Date();
  const ends = new Date(now.getTime() + config.roomTtlHours * 3600_000);
  const hostSecret = newHostSecret();
  const maxViewers = Math.min(
    Math.max(input.maxViewers ?? config.defaultMaxViewers, 1),
    200,
  );

  db.prepare(`
    INSERT INTO rooms (
      code, title, host_display_name, status, visibility, password_hash, host_secret,
      max_viewers, quality, has_audio, viewer_count, created_at, ends_at
    ) VALUES (?, ?, ?, 'idle', ?, ?, ?, ?, ?, ?, 0, ?, ?)
  `).run(
    code,
    (input.title?.trim() || "Transmissão MIT Share"),
    (input.hostDisplayName?.trim() || "Host"),
    visibility,
    visibility === "password" ? hashPassword(input.password!.trim()) : null,
    hostSecret,
    maxViewers,
    quality,
    input.includeAudio === false ? 0 : 1,
    now.toISOString(),
    ends.toISOString(),
  );

  const row = getRoom(code)!;
  const hostToken = await mintParticipantToken({
    roomCode: code,
    identity: `host_${code}`,
    name: row.host_display_name,
    canPublish: true,
    canSubscribe: false,
  });

  return {
    room: toPublic(row),
    shareUrl: `${config.publicWebUrl}/s/${code}`,
    hostToken,
    livekitUrl: config.livekitUrl,
    hostSecret,
  };
}

export function getPublicRoom(code: string): RoomPublicInfo {
  const row = getRoom(code);
  if (!row) {
    throw Object.assign(new Error("Sala não encontrada."), { statusCode: 404 });
  }
  assertLive(row);
  return toPublic(row);
}

export async function joinRoom(code: string, password?: string, displayName?: string) {
  const row = getRoom(code);
  if (!row) throw Object.assign(new Error("Sala não encontrada."), { statusCode: 404 });
  assertLive(row);

  if (row.visibility === "password") {
    if (!password?.trim() || !row.password_hash || !verifyPassword(password.trim(), row.password_hash)) {
      throw Object.assign(new Error("Senha inválida."), { statusCode: 401 });
    }
  }

  if (row.viewer_count >= row.max_viewers) {
    throw Object.assign(new Error("Sala lotada."), { statusCode: 429 });
  }

  const viewerToken = await mintParticipantToken({
    roomCode: row.code,
    identity: `viewer_${row.code}_${Date.now().toString(36)}`,
    name: displayName?.trim() || "Espectador",
    canPublish: false,
    canSubscribe: true,
  });

  return {
    room: toPublic(row),
    viewerToken,
    livekitUrl: config.livekitUrl,
  };
}

export function setRoomStatus(code: string, hostSecret: string, status: RoomStatus) {
  const row = getRoom(code);
  if (!row) throw Object.assign(new Error("Sala não encontrada."), { statusCode: 404 });
  if (row.host_secret !== hostSecret) {
    throw Object.assign(new Error("Não autorizado."), { statusCode: 403 });
  }

  if (status === "ended") {
    db.prepare("UPDATE rooms SET status = 'ended', ended_at = ? WHERE code = ?").run(
      new Date().toISOString(),
      row.code,
    );
  } else {
    db.prepare("UPDATE rooms SET status = ? WHERE code = ?").run(status, row.code);
  }

  return toPublic(getRoom(code)!);
}

export function setViewerCount(code: string, count: number) {
  const row = getRoom(code);
  if (!row || row.status === "ended") return;
  db.prepare("UPDATE rooms SET viewer_count = ? WHERE code = ?").run(
    Math.max(0, Math.floor(count)),
    row.code,
  );
}
