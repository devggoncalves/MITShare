import "dotenv/config";
import {
  Client,
  GatewayIntentBits,
  Partials,
  EmbedBuilder,
  PermissionFlagsBits,
  ChannelType,
} from "discord.js";
import {
  canCreateShare,
  denyUnless,
  isModerator,
  MITSCREAMER_ROLE,
  SHARE_ROLE_NAMES,
} from "./access.js";

const TOKEN = process.env.DISCORD_BOT_TOKEN;
const GUILD_ID = process.env.DISCORD_GUILD_ID || "1570138858140467371";
const API_URL = (process.env.MITSHARE_API_URL || "https://mitshare.vercel.app").replace(/\/$/, "");
const CHANNEL_NAME = "mit-share";

if (!TOKEN) {
  console.error("DISCORD_BOT_TOKEN ausente (.env)");
  process.exit(1);
}

const client = new Client({
  intents: [GatewayIntentBits.Guilds, GatewayIntentBits.GuildMembers],
  partials: [Partials.Channel],
});

async function ensureMitScreamer(guild) {
  await guild.roles.fetch().catch(() => {});
  let role = guild.roles.cache.find((r) => r.name === MITSCREAMER_ROLE);
  if (role) return role;
  role = await guild.roles.create({
    name: MITSCREAMER_ROLE,
    color: 0x7b3cff,
    hoist: true,
    mentionable: true,
    reason: "MIT Share — teladores",
  });
  console.log(`Cargo ${MITSCREAMER_ROLE} criado: ${role.id}`);
  return role;
}

async function ensureMitShareChannel(guild) {
  await guild.channels.fetch().catch(() => {});
  const existing = guild.channels.cache.find(
    (c) => c.type === ChannelType.GuildText && c.name === CHANNEL_NAME,
  );
  if (existing) {
    console.log(`#${CHANNEL_NAME} ok: ${existing.id}`);
    return existing;
  }
  const channel = await guild.channels.create({
    name: CHANNEL_NAME,
    type: ChannelType.GuildText,
    topic: "Lives MIT Share · /mitshare · cargos: Moderador, Assinante, Booster, MitScreamer",
    reason: "MIT Share announcements",
  });
  console.log(`#${CHANNEL_NAME} criado: ${channel.id}`);
  await channel
    .send({
      embeds: [
        new EmbedBuilder()
          .setColor(0x7b3cff)
          .setTitle("MIT Share")
          .setDescription(
            [
              "Canal de transmissões de tela.",
              "",
              "**Quem pode criar com o bot**",
              "· Moderador · Assinante · Server Booster · **MitScreamer**",
              "",
              "Mods dão MitScreamer com `/mitscreamer @user`.",
              "Criar link: `/mitshare`.",
              "Desktop: [mitshare.vercel.app](https://mitshare.vercel.app)",
            ].join("\n"),
          ),
      ],
    })
    .catch(() => {});
  return channel;
}

client.once("ready", async () => {
  console.log(`MIT Share bot online como ${client.user.tag}`);
  try {
    const guild = await client.guilds.fetch(GUILD_ID);
    await ensureMitScreamer(guild);
    await ensureMitShareChannel(guild);
  } catch (e) {
    console.warn("setup guild:", e.message);
  }
});

client.on("interactionCreate", async (interaction) => {
  if (!interaction.isChatInputCommand()) return;

  if (interaction.commandName === "mitshare") {
    const member = interaction.member;
    if (
      !(await denyUnless(
        interaction,
        canCreateShare(member),
        `Só **${SHARE_ROLE_NAMES.filter((n) => !n.startsWith("Boost")).join(", ")}, Server Booster** ou Admin podem criar transmissão.`,
      ))
    ) {
      return;
    }

    await interaction.deferReply({ ephemeral: true });
    const title =
      interaction.options.getString("titulo")?.trim() ||
      `Tela de ${interaction.user.displayName || interaction.user.username}`;
    const quality = interaction.options.getString("qualidade") || "1080p60";

    try {
      const res = await fetch(`${API_URL}/api/rooms`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title,
          hostDisplayName: interaction.user.displayName || interaction.user.username,
          quality,
          includeAudio: true,
          visibility: "public",
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || `API ${res.status}`);

      const embed = new EmbedBuilder()
        .setColor(0x7b3cff)
        .setTitle(title)
        .setDescription(
          [
            `Link: ${data.shareUrl}`,
            `Código: \`${data.room.code}\``,
            `Qualidade: ${quality}`,
            "",
            "Abra o **MIT Share** no desktop, cole o código/link e transmita.",
            `Host secret (guarde): ||${data.hostSecret}||`,
          ].join("\n"),
        )
        .setFooter({ text: "MIT Share · Moderador · Assinante · Booster · MitScreamer" });

      await interaction.editReply({ embeds: [embed] });

      // Anúncio público no canal (se webhook/API configurados)
      try {
        await fetch(`${API_URL}/api/discord/announce`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            code: data.room.code,
            hostSecret: data.hostSecret,
            discordUserId: interaction.user.id,
          }),
        });
      } catch {
        // webhook opcional
      }
    } catch (err) {
      await interaction.editReply({
        content: `Falha ao criar sala: ${err.message || err}`,
      });
    }
    return;
  }

  if (interaction.commandName === "mitscreamer") {
    if (!(await denyUnless(interaction, isModerator(interaction.member), "Só Moderador/Admin."))) {
      return;
    }

    const target = interaction.options.getUser("usuario", true);
    const remove = interaction.options.getBoolean("remover") === true;

    try {
      const guild = interaction.guild;
      const role = await ensureMitScreamer(guild);
      const me = guild.members.me;
      if (!me?.permissions.has(PermissionFlagsBits.ManageRoles)) {
        await interaction.reply({
          content: "Bot sem permissão **Manage Roles**.",
          ephemeral: true,
        });
        return;
      }
      if (role.position >= me.roles.highest.position) {
        await interaction.reply({
          content: "Mova o cargo do bot **acima** de MitScreamer na lista de cargos.",
          ephemeral: true,
        });
        return;
      }

      const member = await guild.members.fetch(target.id);
      if (remove) {
        await member.roles.remove(role, `Removido por ${interaction.user.tag}`);
        await interaction.reply({
          content: `Removi **MitScreamer** de ${target}.`,
          ephemeral: true,
        });
      } else {
        await member.roles.add(role, `Atribuído por ${interaction.user.tag}`);
        await interaction.reply({
          content: `${target} agora é **MitScreamer** e pode usar \`/mitshare\`.`,
          ephemeral: true,
        });
      }
    } catch (err) {
      await interaction.reply({
        content: `Erro: ${err.message || err}`,
        ephemeral: true,
      }).catch(() => {});
    }
  }
});

await client.login(TOKEN);
