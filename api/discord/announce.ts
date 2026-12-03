import type { VercelRequest, VercelResponse } from "@vercel/node";
import { PUBLIC_WEB_URL, cors, readBody, sendError } from "../_lib/core";
import { getRoom, updateRoom } from "../_lib/store";
import {
  canShareWithRoles,
  deleteDiscordAnnounce,
  fetchMemberRoleNames,
  postDiscordAnnounce,
} from "../_lib/discord";

export default async function handler(req: VercelRequest, res: VercelResponse) {
  cors(res);
  if (req.method === "OPTIONS") return res.status(204).end();

  try {
    // DELETE / clear message when live ends
    if (req.method === "DELETE" || (req.method === "POST" && req.query.action === "clear")) {
      const body = readBody(req);
      const code = String(body.code || "").toUpperCase();
      const hostSecret = typeof body.hostSecret === "string" ? body.hostSecret : "";
      if (!code || !hostSecret) {
        return res.status(400).json({ error: "Informe code e hostSecret." });
      }
      const room = await getRoom(code);
      if (!room) return res.status(404).json({ error: "Sala não encontrada." });
      if (room.hostSecret !== hostSecret) {
        return res.status(403).json({ error: "Não autorizado." });
      }
      await deleteDiscordAnnounce({
        channelId: room.discordChannelId,
        messageId: room.discordMessageId,
      });
      await updateRoom(code, { discordChannelId: null, discordMessageId: null }, hostSecret);
      return res.status(200).json({ ok: true });
    }

    if (req.method !== "POST") {
      return res.status(405).json({ error: "Method not allowed" });
    }

    const body = readBody(req);
    const code = String(body.code || "").toUpperCase();
    const hostSecret = typeof body.hostSecret === "string" ? body.hostSecret : "";
    const discordUserId =
      typeof body.discordUserId === "string" ? body.discordUserId.trim() : "";

    if (!code || !hostSecret) {
      return res.status(400).json({ error: "Informe code e hostSecret." });
    }

    const room = await getRoom(code);
    if (!room) return res.status(404).json({ error: "Sala não encontrada." });
    if (room.hostSecret !== hostSecret) {
      return res.status(403).json({ error: "Não autorizado." });
    }

    if (discordUserId) {
      const roles = await fetchMemberRoleNames(discordUserId);
      if (!canShareWithRoles(roles)) {
        return res.status(403).json({
          error:
            "Sem permissão no Discord. Precisa ser Moderador, Assinante, Booster ou MitScreamer.",
          roles,
        });
      }
    }

    const shareUrl = `${PUBLIC_WEB_URL}/s/${room.code}`;
    const openAppUrl = `${PUBLIC_WEB_URL}/open?code=${room.code}&secret=${encodeURIComponent(room.hostSecret)}`;

    // Bot already posted — only bind message ids for delete-on-end
    const bind = body.bindOnly as { channelId?: string; messageId?: string } | undefined;
    if (bind?.messageId) {
      await updateRoom(
        code,
        {
          discordChannelId: bind.channelId || null,
          discordMessageId: bind.messageId,
        },
        hostSecret,
      );
      return res.status(200).json({ ok: true, shareUrl, messageId: bind.messageId, openAppUrl });
    }

    if (room.discordMessageId) {
      return res.status(200).json({
        ok: true,
        skipped: true,
        reason: "already-announced",
        shareUrl,
        openAppUrl,
      });
    }

    const result = await postDiscordAnnounce({
      title: room.title,
      shareUrl,
      code: room.code,
      quality: room.quality,
      hostDisplayName: room.hostDisplayName,
    });

    if (!result.ok) {
      return res.status(502).json({ error: result.error });
    }

    if (result.messageId) {
      await updateRoom(
        code,
        {
          discordChannelId: result.channelId || null,
          discordMessageId: result.messageId,
        },
        hostSecret,
      );
    }

    return res.status(200).json({
      ok: true,
      shareUrl,
      messageId: result.messageId,
      openAppUrl,
    });
  } catch (err) {
    return sendError(res, err);
  }
}
