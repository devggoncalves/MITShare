import "dotenv/config";
import { REST, Routes, SlashCommandBuilder, PermissionFlagsBits } from "discord.js";

const TOKEN = process.env.DISCORD_BOT_TOKEN;
const CLIENT_ID = process.env.DISCORD_CLIENT_ID;
const GUILD_ID = process.env.DISCORD_GUILD_ID || "1570138858140467371";

if (!TOKEN || !CLIENT_ID) {
  console.error("DISCORD_BOT_TOKEN e DISCORD_CLIENT_ID obrigatórios");
  process.exit(1);
}

const commands = [
  new SlashCommandBuilder()
    .setName("mitshare")
    .setDescription("Cria link de transmissão MIT Share (Mod / Assinante / Booster / MitScreemer)")
    .setDMPermission(false)
    .addStringOption((o) =>
      o.setName("titulo").setDescription("Título da transmissão").setRequired(false),
    )
    .addStringOption((o) =>
      o
        .setName("qualidade")
        .setDescription("Preset de qualidade")
        .addChoices(
          { name: "720p30", value: "720p30" },
          { name: "720p60", value: "720p60" },
          { name: "1080p30", value: "1080p30" },
          { name: "1080p60", value: "1080p60" },
        ),
    ),

  new SlashCommandBuilder()
    .setName("mitscreamer")
    .setDescription("Atribui ou remove o cargo MitScreamer (só Moderador/Admin)")
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageRoles)
    .setDMPermission(false)
    .addUserOption((o) =>
      o.setName("usuario").setDescription("Quem receberá MitScreamer").setRequired(true),
    )
    .addBooleanOption((o) =>
      o.setName("remover").setDescription("Se true, remove o cargo").setRequired(false),
    ),
].map((c) => c.toJSON());

const rest = new REST({ version: "10" }).setToken(TOKEN);

await rest.put(Routes.applicationGuildCommands(CLIENT_ID, GUILD_ID), { body: commands });
console.log(`Comandos MIT Share registrados no guild ${GUILD_ID}`);
