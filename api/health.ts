import type { VercelRequest, VercelResponse } from "@vercel/node";
import { cors } from "./_lib/core";

export default function handler(_req: VercelRequest, res: VercelResponse) {
  cors(res);
  return res.status(200).json({ ok: true, service: "mitshare-api" });
}
