import type { VercelRequest, VercelResponse } from "@vercel/node";
import { cors, readBody, sendError, toPublic } from "../../_lib/core";
import { updateRoom } from "../../_lib/store";

export default async function handler(req: VercelRequest, res: VercelResponse) {
  cors(res);
  if (req.method === "OPTIONS") return res.status(204).end();
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  try {
    const code = String(req.query.code || "").toUpperCase();
    const body = readBody(req);
    const count = Math.max(0, Math.floor(Number(body.count) || 0));
    const room = await updateRoom(
      code,
      { viewerCount: count },
      typeof body.hostSecret === "string" ? body.hostSecret : undefined,
    );
    return res.status(200).json({ ok: true, room: toPublic(room) });
  } catch (err) {
    return sendError(res, err);
  }
}
