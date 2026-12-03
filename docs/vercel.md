# Deploy gratuito na Vercel (viewer web)

A **Vercel free** hospeda bem o **viewer web** (`apps/web`).  
A **API Fastify + SQLite** e o **LiveKit SFU** não cabem de forma estável no free da Vercel (precisa processo longo / disco / UDP).

## O que sobe na Vercel

- Landing + páginas `/s/:codigo`
- Estática SPA (Vite build)

## O que fica fora (por enquanto)

| Peça | Onde hospedar de graça / barato |
|---|---|
| API de salas | Railway / Render / Fly.io free tier |
| LiveKit SFU | [LiveKit Cloud](https://livekit.io) free tier **ou** VPS |
| Desktop host | Instalador local (Electron) |

## Passo a passo — web na Vercel

1. Suba o repo `MITShare` no GitHub.
2. Em [vercel.com](https://vercel.com): **Add New Project** → importe o repo.
3. Framework: Vite (já no `vercel.json` da raiz).
4. Env vars do projeto web:
   - `VITE_API_URL` = URL pública da sua API (ex. `https://api.seudominio.com`)
5. Deploy.

Links gerados pela API devem usar `PUBLIC_WEB_URL` apontando para o domínio Vercel, ex.:

```env
PUBLIC_WEB_URL=https://mitshare.vercel.app
```

## Depois (integração MITFPS)

O MITFPS só chama a API para **criar/ler links**. A Vercel continua só com o viewer.

## Limite honesto

Sem API + LiveKit rodando em outro lugar, a página abre, mas o vídeo ao vivo não conecta.
