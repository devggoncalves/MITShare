import type { VercelRequest, VercelResponse } from "@vercel/node";
import { cors, sendError } from "../_lib/core";
import {
  SHARE_ROLE_NAMES,
  discordInviteUrl,
  ensureMitScreamerRole,
  sanitizeDiscordInvite,
} from "../_lib/discord";

export default async function handler(req: VercelRequest, res: VercelResponse) {
  cors(res);
  if (req.method === "OPTIONS") return res.status(204).end();

  try {
    if (req.method === "POST" && req.query.setup === "mitscreamer") {
      const result = await ensureMitScreamerRole();
      if (!result.ok) return res.status(500).json({ error: result.error });
      return res.status(200).json(result);
    }

    if (req.method !== "GET") {
      return res.status(405).json({ error: "Method not allowed" });
    }

    const inviteUrl = sanitizeDiscordInvite(discordInviteUrl());
    if (!inviteUrl) {
      return res.status(200).json({
        inviteUrl: null,
        label: "Discord em breve",
        shareRoles: SHARE_ROLE_NAMES,
      });
    }

    return res.status(200).json({
      inviteUrl,
      label: "Entrar no Discord MITFPS",
      shareRoles: SHARE_ROLE_NAMES,
      note:
        "Podem criar transmissão no Discord: Moderador, Assinante, Server Booster e MitScreamer (cargo dado por mods).",
    });
  } catch (err) {
    return sendError(res, err);
  }
}
