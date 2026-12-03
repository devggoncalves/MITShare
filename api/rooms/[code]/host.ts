import type { VercelRequest, VercelResponse } from "@vercel/node";
import { LIVEKIT_URL, cors, mintToken, readBody, sendError, toPublic } from "../../_lib/core";
import { getRoom } from "../../_lib/store";

/** Host reivindica token LiveKit com code + hostSecret (deep link Discord). */
export default async function handler(req: VercelRequest, res: VercelResponse) {
  cors(res);
  if (req.method === "OPTIONS") return res.status(204).end();
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  try {
    const code = String(req.query.code || "").toUpperCase();
    const body = readBody(req);
    const hostSecret = typeof body.hostSecret === "string" ? body.hostSecret : "";
    if (!code || !hostSecret) {
      return res.status(400).json({ error: "Informe code e hostSecret." });
    }

    const room = await getRoom(code);
    if (!room) return res.status(404).json({ error: "Sala não encontrada." });
    if (room.hostSecret !== hostSecret) {
      return res.status(403).json({ error: "Não autorizado." });
    }
    if (room.status === "ended") {
      return res.status(410).json({ error: "Esta transmissão foi encerrada." });
    }

    const hostToken = await mintToken({
      roomCode: room.code,
      identity: `host_${room.code}`,
      name: room.hostDisplayName,
      canPublish: true,
      canSubscribe: false,
    });

    const PUBLIC_WEB_URL = (process.env.PUBLIC_WEB_URL || "https://mitshare.vercel.app").replace(
      /\/$/,
      "",
    );

    return res.status(200).json({
      room: toPublic(room),
      shareUrl: `${PUBLIC_WEB_URL}/s/${room.code}`,
      hostSecret: room.hostSecret,
      hostToken,
      livekitUrl: LIVEKIT_URL,
      openAppUrl: `${PUBLIC_WEB_URL}/open?code=${room.code}&secret=${encodeURIComponent(room.hostSecret)}`,
    });
  } catch (err) {
    return sendError(res, err);
  }
}
