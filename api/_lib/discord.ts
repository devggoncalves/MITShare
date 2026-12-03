const DEFAULT_INVITE = "https://discord.gg/rtdR6rfVG";
const DEFAULT_GUILD_ID = "1570138858140467371";

/** Cargos que podem criar transmissão via bot Discord. */
export const SHARE_ROLE_NAMES = [
  "Moderador",
  "Assinante",
  "MitScreamer",
  "Booster", // cargo no servidor MIT FPS
  "Server Booster",
  "Boosters do Servidor",
];

export function discordInviteUrl(): string {
  return (process.env.DISCORD_INVITE_URL || DEFAULT_INVITE).trim();
}

export function discordGuildId(): string {
  return (process.env.DISCORD_GUILD_ID || DEFAULT_GUILD_ID).trim();
}

export function discordWebhookUrl(): string {
  return (process.env.DISCORD_WEBHOOK_URL || "").trim();
}

export function discordBotToken(): string {
  return (process.env.DISCORD_BOT_TOKEN || "").trim();
}

export function sanitizeDiscordInvite(inviteUrl: string | null | undefined): string | null {
  if (!inviteUrl?.trim()) return null;
  let parsed: URL;
  try {
    parsed = new URL(inviteUrl.trim());
  } catch {
    return null;
  }
  if (parsed.protocol !== "https:") return null;
  const host = parsed.hostname.toLowerCase();
  const gg =
    host === "discord.gg" || host.endsWith(".discord.gg");
  const com =
    host === "discord.com" || host === "www.discord.com";
  if (gg) return `https://discord.gg${parsed.pathname.replace(/\/+$/, "")}`;
  if (com && parsed.pathname.toLowerCase().startsWith("/invite/")) {
    return `https://discord.com${parsed.pathname.replace(/\/+$/, "")}`;
  }
  return null;
}

export function canShareWithRoles(roleNames: string[]): boolean {
  const allowed = new Set(
    (process.env.DISCORD_SHARE_ROLE_NAMES || SHARE_ROLE_NAMES.join(","))
      .split(",")
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean),
  );
  return roleNames.some((n) => allowed.has(n.toLowerCase()));
}

/** Busca cargos do membro no guild via Bot Token. */
export async function fetchMemberRoleNames(discordUserId: string): Promise<string[]> {
  const token = discordBotToken();
  const guildId = discordGuildId();
  if (!token || !guildId || !discordUserId) return [];

  const res = await fetch(
    `https://discord.com/api/v10/guilds/${guildId}/members/${discordUserId}`,
    {
      headers: { Authorization: `Bot ${token}` },
    },
  );
  if (!res.ok) return [];
  const member = (await res.json()) as { roles?: string[] };
  const roleIds = member.roles || [];
  if (!roleIds.length) return [];

  const rolesRes = await fetch(`https://discord.com/api/v10/guilds/${guildId}/roles`, {
    headers: { Authorization: `Bot ${token}` },
  });
  if (!rolesRes.ok) return [];
  const roles = (await rolesRes.json()) as Array<{
    id: string;
    name: string;
    tags?: { premium_subscriber?: null };
  }>;

  const names: string[] = [];
  for (const role of roles) {
    if (!roleIds.includes(role.id)) continue;
    names.push(role.name);
    if (role.tags && "premium_subscriber" in role.tags) {
      names.push("Server Booster");
    }
  }
  return names;
}

export async function postDiscordAnnounce(opts: {
  title: string;
  shareUrl: string;
  code: string;
  quality?: string;
  hostDisplayName?: string;
}): Promise<{
  ok: boolean;
  error?: string;
  messageId?: string;
  channelId?: string;
}> {
  const webhook = discordWebhookUrl();
  if (!webhook) {
    return { ok: false, error: "DISCORD_WEBHOOK_URL não configurado." };
  }

  const who = opts.hostDisplayName?.trim() || "Host";
  const body = {
    username: "MIT Share",
    content: `**${who}** — ${opts.shareUrl}`,
    embeds: [
      {
        title: opts.title || "Ao vivo",
        description: "Transmissão MIT Share. A mensagem some quando encerrar.",
        color: 0x7b3cff,
        fields: [
          { name: "Código", value: `\`${opts.code}\``, inline: true },
          { name: "Qualidade", value: opts.quality || "—", inline: true },
        ],
      },
    ],
  };

  const url = webhook.includes("?") ? `${webhook}&wait=true` : `${webhook}?wait=true`;
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    const text = await res.text();
    return { ok: false, error: `Webhook Discord ${res.status}: ${text.slice(0, 160)}` };
  }
  try {
    const msg = (await res.json()) as { id?: string; channel_id?: string };
    return { ok: true, messageId: msg.id, channelId: msg.channel_id };
  } catch {
    return { ok: true };
  }
}

/** Apaga mensagem de anúncio. Preferir Bot Token (posts do Hermes); webhook só apaga o que ele mesmo criou. */
export async function deleteDiscordAnnounce(opts: {
  channelId?: string | null;
  messageId?: string | null;
}): Promise<{ ok: boolean; error?: string }> {
  if (!opts.messageId) return { ok: true };

  const token = discordBotToken();
  const channelId =
    opts.channelId ||
    process.env.DISCORD_MIT_SHARE_CHANNEL_ID ||
    ""; // #mit-share no MIT FPS
  if (token && channelId) {
    const del = await fetch(
      `https://discord.com/api/v10/channels/${channelId}/messages/${opts.messageId}`,
      { method: "DELETE", headers: { Authorization: `Bot ${token}` } },
    );
    if (del.ok || del.status === 404) return { ok: true };
    const text = await del.text();
    console.warn(`Bot delete failed ${del.status}: ${text.slice(0, 120)}`);
  }

  const webhook = discordWebhookUrl();
  if (webhook) {
    // DELETE /webhooks/{id}/{token}/messages/{message.id} — só mensagens do próprio webhook
    const cleaned = webhook.replace(/\?.*$/, "").replace(/\/$/, "");
    const del = await fetch(`${cleaned}/messages/${opts.messageId}`, { method: "DELETE" });
    if (del.ok) return { ok: true };
    // 404 no webhook NÃO significa apagado se a msg foi postada pelo bot
    if (del.status === 404 && !opts.channelId) return { ok: true };
    if (!del.ok && del.status !== 404) {
      const text = await del.text();
      return { ok: false, error: `Webhook delete ${del.status}: ${text.slice(0, 120)}` };
    }
  }

  if (token && opts.channelId) {
    return { ok: false, error: "Falha ao apagar mensagem no Discord (bot)." };
  }
  return { ok: true };
}

/** Cria o cargo MitScreamer no guild se ainda não existir. */
export async function ensureMitScreamerRole(): Promise<{
  ok: boolean;
  roleId?: string;
  created?: boolean;
  error?: string;
}> {
  const token = discordBotToken();
  const guildId = discordGuildId();
  if (!token || !guildId) {
    return { ok: false, error: "DISCORD_BOT_TOKEN / DISCORD_GUILD_ID ausentes." };
  }

  const rolesRes = await fetch(`https://discord.com/api/v10/guilds/${guildId}/roles`, {
    headers: { Authorization: `Bot ${token}` },
  });
  if (!rolesRes.ok) {
    return { ok: false, error: `List roles failed (${rolesRes.status})` };
  }
  const roles = (await rolesRes.json()) as Array<{ id: string; name: string }>;
  const existing = roles.find((r) => r.name === "MitScreamer");
  if (existing) return { ok: true, roleId: existing.id, created: false };

  const createRes = await fetch(`https://discord.com/api/v10/guilds/${guildId}/roles`, {
    method: "POST",
    headers: {
      Authorization: `Bot ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      name: "MitScreamer",
      color: 0x7b3cff,
      hoist: true,
      mentionable: true,
      reason: "MIT Share — cargo para teladores (mods atribuem)",
    }),
  });
  if (!createRes.ok) {
    const text = await createRes.text();
    return { ok: false, error: `Create role failed (${createRes.status}): ${text.slice(0, 180)}` };
  }
  const created = (await createRes.json()) as { id: string };
  return { ok: true, roleId: created.id, created: true };
}
