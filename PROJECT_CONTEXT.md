# MIT Share — Project Context

> Living document for humans and other AIs. Update on every meaningful change.

## Product

Independent screen-sharing platform: desktop host captures screen → unique link → viewers watch in browser (no install). Later: MITFPS integration for share-link generation.

Domain style: `https://mitshare.com.br/s/ABC123`

## Architecture decisions (locked for MVP)

| Decision | Choice | Why |
|---|---|---|
| Media topology | **SFU (LiveKit OSS)** | Multiple viewers without N P2P uploads from host |
| Signaling / rooms | LiveKit + our API | LiveKit handles WebRTC; we own links, passwords, limits |
| Desktop host | **Electron + React** | Mature `desktopCapturer` + LiveKit JS SDK |
| Web viewer | **Vite + React** | Lightweight SPA at `/s/:code` |
| Desktop viewer | Same Electron app (mode=watch) | One binary, two modes |
| API | **Fastify + TypeScript** | Small, fast, easy LiveKit token minting |
| DB (MVP) | **SQLite (better-sqlite3)** | Zero ops for local; Postgres-ready schema later |
| TURN | Coturn in docker-compose (optional profile) | Needed across strict NATs |
| Codec | Prefer **H.264** when available, fallback VP8/VP9 | Hardware encode on Windows |

**Not chosen:** mesh P2P per viewer (kills host with many watchers); mediasoup DIY for MVP (more glue); WPF host (weaker WebRTC ecosystem).

## Communication flow

```
Host Desktop                API                     LiveKit SFU              Viewer (Web/Desktop)
     |                       |                          |                          |
     |-- POST /rooms ------->|                          |                          |
     |<-- {code, hostToken} -|                          |                          |
     |-- connect(hostToken) ---------------------------->|                          |
     |-- publish screen+audio -------------------------->|                          |
     |                       |<--- POST /rooms/:code/join ------------------------|
     |                       |--- {viewerToken} --------------------------------->|
     |                       |                          |<-- connect(viewerToken)--|
     |                       |                          |--- forward media ------->|
```

## Repo structure

```
MITShare/
  apps/api         Room CRUD, LiveKit tokens, rate limits
  apps/web         Browser viewer
  apps/desktop     Electron host + viewer
  packages/shared  Shared types + quality presets
  infra/           LiveKit + Redis + Coturn docker-compose
  docs/            Architecture, API, install
```

## Implemented

- [x] Monorepo scaffold
- [x] API: create/join/end rooms, password, max viewers, SQLite
- [x] LiveKit JWT minting (host/viewer)
- [x] Web viewer page `/s/:code`
- [x] Desktop host: source picker, quality, start/stop, copy link
- [x] Desktop watch mode via deep link / paste code
- [x] Docker compose for LiveKit
- [x] PROJECT_CONTEXT + README + API docs
- [x] API unit tests (room code + password gate)
- [x] Visual identity aligned with MITFPS (preto + vermelho, wordmark MIT/SHARE)
- [x] Vercel config for free web hosting (`vercel.json` + `docs/vercel.md`)

## Not implemented yet (do not fake)

- Production TURN fleet / multi-region SFU
- Account system / MITFPS OAuth bridge
- Adaptive bitrate controller beyond LiveKit defaults
- macOS/Linux system-audio parity hardening
- Public discovery directory
- Chat / multi-host rooms

## Known issues / risks

- System audio on Windows needs Chromium loopback (`chromeMediaSource: 'desktop'` with audio); macOS needs Screen Recording permission.
- Without TURN, some corporate NATs fail; enable coturn profile for real users.
- SQLite is single-node; migrate to Postgres before multi-API replicas.
- LiveKit keys in `.env` must change before any public deploy.

## Next steps

1. Run `infra` LiveKit locally and verify 1 host → 2 browsers.
2. Harden Electron installer (code signing).
3. Postgres + migrations for prod.
4. MITFPS API client: `POST /v1/share-links` proxy later.
5. Cost/monitoring dashboards (egress GB, concurrent rooms).

## Continuity notes for other AIs

- Do **not** simulate LiveKit with fake video frames in UI as “working stream”.
- Prefer extending existing Fastify routes over new microservices.
- Keep share codes URL-safe, short, unguessable enough (nanoid alphabet).
- When integrating MITFPS, expose only link creation + status; media stays on LiveKit.
