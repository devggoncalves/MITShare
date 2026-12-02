# API — MIT Share

Base local: `http://localhost:8787`

## `GET /health`

```json
{ "ok": true, "service": "mitshare-api" }
```

## `POST /api/rooms`

Cria sala e devolve token de host LiveKit.

Body (JSON):

```json
{
  "title": "Minha tela",
  "hostDisplayName": "Gabriel",
  "visibility": "public",
  "password": "opcional-se-password",
  "maxViewers": 25,
  "quality": "720p30",
  "includeAudio": true
}
```

Response `201`:

```json
{
  "room": { "code": "AB12CD", "status": "idle", "...": "..." },
  "shareUrl": "http://localhost:5173/s/AB12CD",
  "hostToken": "<jwt>",
  "livekitUrl": "ws://localhost:7880",
  "hostSecret": "<secret>"
}
```

## `GET /api/rooms/:code`

Info pública da sala. `410` se encerrada.

## `POST /api/rooms/:code/join`

Body: `{ "password?": "...", "displayName?": "..." }`

Response: `{ room, viewerToken, livekitUrl }`

## `POST /api/rooms/:code/status`

Body: `{ "hostSecret": "...", "status": "live"|"paused"|"ended"|"idle" }`

## `POST /api/rooms/:code/viewers`

Body: `{ "hostSecret": "...", "count": 3 }` — atualiza contador exibido.
