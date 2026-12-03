import { PermissionFlagsBits } from "discord.js";

/** Cargos que podem criar transmissão MIT Share via bot. */
export const SHARE_ROLE_NAMES = [
  "Moderador",
  "Assinante",
  "MitScreamer",
  "Booster",
  "Server Booster",
  "Boosters do Servidor",
];

export const MITSCREAMER_ROLE = "MitScreamer";

export function isAdmin(member) {
  return Boolean(member?.permissions?.has?.(PermissionFlagsBits.Administrator));
}

export function isModerator(member) {
  if (!member?.roles?.cache) return false;
  if (isAdmin(member)) return true;
  return member.roles.cache.some((r) => r.name === "Moderador");
}

export function canCreateShare(member) {
  if (!member) return false;
  if (isAdmin(member)) return true;
  if (!member.roles?.cache) return false;
  const names = new Set(SHARE_ROLE_NAMES.map((n) => n.toLowerCase()));
  const hasNamed = member.roles.cache.some((r) => names.has(r.name.toLowerCase()));
  if (hasNamed) return true;
  // Cargo de booster do Discord (tag premium_subscriber)
  return member.roles.cache.some(
    (r) => r.tags != null && Object.prototype.hasOwnProperty.call(r.tags, "premiumSubscriberRole"),
  );
}

export async function denyUnless(interaction, ok, message) {
  if (ok) return true;
  const payload = { content: message, ephemeral: true };
  if (interaction.replied || interaction.deferred) await interaction.followUp(payload).catch(() => {});
  else await interaction.reply(payload).catch(() => {});
  return false;
}
