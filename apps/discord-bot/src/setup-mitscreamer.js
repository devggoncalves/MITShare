import "dotenv/config";
import { Client, GatewayIntentBits } from "discord.js";

const TOKEN = process.env.DISCORD_BOT_TOKEN;
const GUILD_ID = process.env.DISCORD_GUILD_ID || "1570138858140467371";

if (!TOKEN) {
  console.error("DISCORD_BOT_TOKEN ausente");
  process.exit(1);
}

const client = new Client({ intents: [GatewayIntentBits.Guilds] });

client.once("ready", async () => {
  try {
    const guild = await client.guilds.fetch(GUILD_ID);
    await guild.roles.fetch();
    const existing = guild.roles.cache.find((r) => r.name === "MitScreamer");
    if (existing) {
      console.log(`MitScreamer já existe: ${existing.id}`);
      process.exit(0);
    }
    const role = await guild.roles.create({
      name: "MitScreamer",
      color: 0x7b3cff,
      hoist: true,
      mentionable: true,
      reason: "MIT Share — teladores (mods atribuem)",
    });
    console.log(`MitScreamer criado: ${role.id}`);
    process.exit(0);
  } catch (err) {
    console.error(err);
    process.exit(1);
  }
});

await client.login(TOKEN);
