import type { VercelRequest, VercelResponse } from "@vercel/node";
import { RoomStatus, cors, readBody, sendError, toPublic } from "../../_lib/core";
import { deleteDiscordAnnounce } from "../../_lib/discord";
import { getRoom, updateRoom } from "../../_lib/store";

export default async function handler(req: VercelRequest, res: VercelResponse) {
  cors(res);
  if (req.method === "OPTIONS") return res.status(204).end();
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  try {
    const code = String(req.query.code || "").toUpperCase();
    const body = readBody(req);
    const status = body.status as RoomStatus;
    const hostSecret = typeof body.hostSecret === "string" ? body.hostSecret : undefined;
    if (!["idle", "live", "paused", "ended"].includes(status)) {
      return res.status(400).json({ error: "Status inválido." });
    }

    if (status === "ended") {
      const current = await getRoom(code);
      if (current?.discordMessageId) {
        const deleted = await deleteDiscordAnnounce({
          channelId: current.discordChannelId,
          messageId: current.discordMessageId,
        });
        if (!deleted.ok) {
          console.warn("discord delete on end:", deleted.error);
        }
      }
    }

    const room = await updateRoom(
      code,
      status === "ended"
        ? { status, discordChannelId: null, discordMessageId: null }
        : { status },
      hostSecret,
    );
    return res.status(200).json({ room: toPublic(room) });
  } catch (err) {
    return sendError(res, err);
  }
}
