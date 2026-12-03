# Discord × MIT Share

MIT Share usa o **mesmo servidor MIT FPS**.

| Campo | Valor |
|-------|--------|
| Servidor | MIT FPS |
| GuildId | `1570138858140467371` |
| Convite | https://discord.gg/rtdR6rfVG |
| Categoria | `📺｜MIT SHARE` |
| Canais | `#instrucoes` · `#regras-mitshare` · `#mit-share` |

## Quem pode criar transmissão (no Discord)

Cargos autorizados:

- **Moderador**
- **Assinante**
- **Server Booster** (boost do servidor)
- **MitScreamer** — cargo novo; moderadores atribuem a teladores

O desktop MIT Share continua podendo transmitir localmente. O **bot** `/mitshare` e anúncios com `discordUserId` exigem um desses cargos.

## Cargo MitScreamer

1. Bot com permissão **Manage Roles** no servidor
2. `POST /api/discord?setup=mitscreamer` (com `DISCORD_BOT_TOKEN` na Vercel) cria o cargo se faltar
3. Moderadores dão o cargo no Discord (ou `/mitscreamer @user` no bot)

Cor sugerida: `#7B3CFF` (roxo MIT Share).

## Env (Vercel)

```
DISCORD_INVITE_URL=https://discord.gg/rtdR6rfVG
DISCORD_GUILD_ID=1570138858140467371
DISCORD_WEBHOOK_URL=https://discord.com/api/webhooks/...
DISCORD_BOT_TOKEN=...
DISCORD_CLIENT_ID=...   # Rich Presence (app no Developer Portal)
DISCORD_SHARE_ROLE_NAMES=Moderador,Assinante,MitScreamer,Server Booster
```

Webhook: canal `#mit-share` → Integrações → Webhook.

## API

- `GET /api/discord` → `{ inviteUrl, label, shareRoles }`
- `POST /api/discord/announce` → body `{ code, hostSecret, discordUserId? }`
- `POST /api/discord?setup=mitscreamer` → cria cargo

## Fluxo `/mitshare` → desktop

1. User com cargo roda `/mitshare` no MIT FPS
2. Bot cria sala, posta no **#mit-share**: `**Nome** — https://mitshare…/s/CODE`
3. Resposta efêmera com botão **Abrir MIT Share** → `https://mitshare…/open?code&secret` → deep link `mitshare://host?…`
4. Desktop (protocolo registrado) abre na sala; user escolhe fonte e transmite
5. Ao encerrar, a API apaga a mensagem do #mit-share

Protocolo Windows: `mitshare://` (electron-builder `protocols` + `setAsDefaultProtocolClient`).

## Seção no servidor

Categoria **📺｜MIT SHARE** (Hermes cria/atualiza com `npm run setup-mitshare` ou `/setup-mitfps`):

| Canal | Função |
|-------|--------|
| `#instrucoes` | Como transmitir, assistir, cargos, troubleshooting (só leitura) |
| `#regras-mitshare` | Regras padrão das lives (só leitura) |
| `#mit-share` | Anúncios ao vivo do `/mitshare` (só bot/mods postam) |

## Bot HermesMIT (MITFPS `discord-bot`)

Comandos:

- `/mitshare` — cria sala, post no #mit-share, deep link
- `/mitscreamer @user` — mods atribuem MitScreamer
- `npm run setup-mitshare` — (re)publica categoria + embeds
