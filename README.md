# MIT Share

Compartilhamento de tela com link — host no Desktop, espectadores no navegador (sem instalar).

## Arquitetura (resumo)

- **SFU:** [LiveKit](https://livekit.io/) (self-hosted) — um upload do host, N espectadores.
- **API:** Fastify + SQLite (MVP) — salas, senha, tokens LiveKit.
- **Web:** Vite + React — ` /s/:code `
- **Desktop:** Electron — captura monitor/janela + áudio do sistema (Windows).
- **Visual:** mesma linha do MITFPS (preto + vermelho).
- **Vercel (grátis):** só o viewer web — ver [docs/vercel.md](docs/vercel.md).

Detalhes: [PROJECT_CONTEXT.md](PROJECT_CONTEXT.md) · [docs/architecture.md](docs/architecture.md) · [docs/api.md](docs/api.md)

## Pré-requisitos

- Node.js 20+
- Docker (para LiveKit local)
- Windows 10/11 para o app Desktop host

## Setup rápido

```bash
# 1) Dependências
npm install

# 2) Env
copy .env.example .env
copy .env.example apps\api\.env

# 3) LiveKit + Redis
cd infra
docker compose up -d
cd ..

# 4) API
npm run dev:api

# 5) Web viewer (outra aba)
npm run dev:web

# 6) Desktop host (outra aba)
npm run dev:desktop
```

Fluxo: no Desktop clique **Compartilhar minha tela** → copie o link → abra no Chrome/Edge.

## Qualidade (MVP)

Presets: 480p30, 720p30, 720p60, 1080p30, 1080p60. Bitrate alvo vem de `packages/shared`.

## Segurança

- HTTPS/WSS em produção (Caddy/Nginx na frente).
- Mídia: DTLS-SRTP via WebRTC/LiveKit.
- Salas com senha opcional, TTL e limite de espectadores.
- Sem captura oculta: o host precisa escolher a fonte e iniciar.

## MITFPS (futuro)

A API de salas será reutilizada pelo MITFPS só para **gerar/gerenciar links**. A mídia continua no LiveKit — o MITFPS não vira SFU.

## Licença

Uso privado / produto MIT — a definir.
