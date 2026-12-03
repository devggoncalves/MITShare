import { randomBytes } from "node:crypto";
import type { VercelRequest, VercelResponse } from "@vercel/node";
import {
  DEFAULT_MAX_VIEWERS,
  LIVEKIT_URL,
  PUBLIC_WEB_URL,
  QUALITIES,
  ROOM_TTL_HOURS,
  RoomTicket,
  Visibility,
  cors,
  hashPassword,
  mintToken,
  nextCode,
  readBody,
  sendError,
  toPublic,
} from "../_lib/core";
import { putRoom } from "../_lib/store";

export default async function handler(req: VercelRequest, res: VercelResponse) {
  cors(res);
  if (req.method === "OPTIONS") return res.status(204).end();
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  try {
    const body = readBody(req);
    const quality = String(body.quality || "720p30");
    if (!QUALITIES.has(quality)) {
      return res.status(400).json({ error: "Preset de qualidade inválido." });
    }
    const visibility: Visibility = body.visibility === "password" ? "password" : "public";
    const password = typeof body.password === "string" ? body.password.trim() : "";
    if (visibility === "password" && !password) {
      return res.status(400).json({ error: "Informe uma senha para sala protegida." });
    }

    const now = new Date();
    const code = nextCode();
    const room: RoomTicket = {
      code,
      title: (typeof body.title === "string" && body.title.trim()) || "Transmissão MIT Share",
      hostDisplayName:
        (typeof body.hostDisplayName === "string" && body.hostDisplayName.trim()) || "Host",
      status: "idle",
      visibility,
      passwordHash: visibility === "password" ? hashPassword(password) : null,
      hostSecret: randomBytes(24).toString("base64url"),
      maxViewers: Math.min(Math.max(Number(body.maxViewers) || DEFAULT_MAX_VIEWERS, 1), 200),
      quality,
      hasAudio: body.includeAudio === false ? false : true,
      viewerCount: 0,
      createdAt: now.toISOString(),
      endsAt: new Date(now.getTime() + ROOM_TTL_HOURS * 3600_000).toISOString(),
    };

    await putRoom(room);

    const hostToken = await mintToken({
      roomCode: room.code,
      identity: `host_${room.code}`,
      name: room.hostDisplayName,
      canPublish: true,
      canSubscribe: false,
    });

    return res.status(201).json({
      room: toPublic(room),
      shareUrl: `${PUBLIC_WEB_URL}/s/${room.code}`,
      hostSecret: room.hostSecret,
      hostToken,
      livekitUrl: LIVEKIT_URL,
    });
  } catch (err) {
    return sendError(res, err);
  }
}
