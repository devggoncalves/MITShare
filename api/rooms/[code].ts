import type { VercelRequest, VercelResponse } from "@vercel/node";
import { assertLive, cors, sendError, toPublic } from "../_lib/core";
import { getRoom } from "../_lib/store";

export default async function handler(req: VercelRequest, res: VercelResponse) {
  cors(res);
  if (req.method === "OPTIONS") return res.status(204).end();
  if (req.method !== "GET") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  try {
    const code = String(req.query.code || "").toUpperCase();
    const room = await getRoom(code);
    if (!room) {
      return res.status(404).json({ error: "Sala não encontrada." });
    }
    assertLive(room);
    return res.status(200).json({ room: toPublic(room) });
  } catch (err) {
    return sendError(res, err);
  }
}
