import type { VercelRequest, VercelResponse } from "@vercel/node";
import {
  LIVEKIT_URL,
  assertLive,
  cors,
  mintToken,
  readBody,
  sendError,
  toPublic,
  verifyPassword,
} from "../../_lib/core";
import { getRoom } from "../../_lib/store";

export default async function handler(req: VercelRequest, res: VercelResponse) {
  cors(res);
  if (req.method === "OPTIONS") return res.status(204).end();
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  try {
    const code = String(req.query.code || "").toUpperCase();
    const body = readBody(req);
    const room = await getRoom(code);
    if (!room) {
      return res.status(404).json({ error: "Sala não encontrada." });
    }
    assertLive(room);

    if (room.visibility === "password") {
      const password = typeof body.password === "string" ? body.password.trim() : "";
      if (!password || !room.passwordHash || !verifyPassword(password, room.passwordHash)) {
        return res.status(401).json({ error: "Senha inválida." });
      }
    }

    const displayName =
      (typeof body.displayName === "string" && body.displayName.trim()) || "Espectador";
    const viewerToken = await mintToken({
      roomCode: room.code,
      identity: `viewer_${room.code}_${Date.now().toString(36)}`,
      name: displayName,
      canPublish: false,
      canSubscribe: true,
    });

    return res.status(200).json({
      room: toPublic(room),
      viewerToken,
      livekitUrl: LIVEKIT_URL,
    });
  } catch (err) {
    return sendError(res, err);
  }
}
