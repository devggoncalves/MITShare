# Arquitetura — MIT Share

## Visão

MIT Share separa **controle** (API de salas/links) de **mídia** (LiveKit SFU). O host sobe um único fluxo; o SFU encaminha para N espectadores.

## Componentes

| Componente | Tech | Responsabilidade |
|---|---|---|
| `apps/desktop` | Electron + React + LiveKit JS | Captura, publish, UI do host |
| `apps/web` | Vite + React + LiveKit components | Viewer por link `/s/:code` |
| `apps/api` | Fastify + SQLite | CRUD de salas, senha, JWT LiveKit |
| LiveKit | Docker | SFU WebRTC, DTLS-SRTP |
| Redis | Docker | Estado LiveKit |
| Coturn (opcional) | Docker profile `turn` | Travessia NAT difícil |

## Por que LiveKit (não mesh P2P / não mediasoup no MVP)

- Múltiplos espectadores sem N uploads do host.
- SDKs maduros (JS/React) para Electron e browser.
- Self-host barato em VPS única no início.
- mediasoup dá mais controle, mas exige mais glue (workers, routers, transport) antes do MVP funcionar.

## Fluxo de uma transmissão

1. Host chama `POST /api/rooms` → recebe `shareUrl`, `hostToken`, `hostSecret`.
2. Host captura monitor/janela via `desktopCapturer` + `getUserMedia`.
3. Host conecta no LiveKit e publica `ScreenShare` (+ áudio).
4. Viewer abre `/s/CODE` → `POST /api/rooms/:code/join` → `viewerToken`.
5. Viewer assina tracks; reconexão fica a cargo do cliente LiveKit.

## Qualidade

Presets em `@mitshare/shared`. LiveKit `adaptiveStream`/`dynacast` ajudam em redes ruins. 1440p fica fora do MVP até medirmos CPU/GPU real.

## Escalabilidade (fases)

1. **MVP:** 1 VPS (API + LiveKit + Redis), SQLite.
2. **Crescimento:** Postgres, API stateless, LiveKit nodes + redis compartilhado.
3. **Escala:** regiões + TURN distribuído + egress monitoring.

## Custos (ordem de grandeza, não cotação)

Hipótese: ~3 Mbps médios por espectador em 720p30.

| Cenário | Observação |
|---|---|
| 1 host / 2 viewers | Cabe em VPS pequena (~US$5–12/mês) se self-host |
| 10 hosts / 50 viewers | Tráfego de saída vira o custo dominante |
| 50 / 250 | Provável SFU dedicado + TURN; dezenas a centenas US$/mês |
| 100 / 1000 | Arquitetura multi-nó; custo ligado a GB egress e duração |

Sempre: resolução × bitrate × minutos × espectadores.

## Segurança

- Tokens LiveKit de curta duração, grants mínimos (host publica, viewer só assina).
- Senha com scrypt; hostSecret para encerrar sala.
- Rate limit na API.
- Sem captura sem ação explícita do usuário.
