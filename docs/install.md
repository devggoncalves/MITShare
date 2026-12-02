# Instalação e desenvolvimento

## 1. Node

Use Node 20+. Neste PC o Node está em:

`C:\Users\Mitkawa\AppData\Local\Programs\nodejs`

Garanta que está no PATH da sessão:

```powershell
$env:Path = "C:\Users\Mitkawa\AppData\Local\Programs\nodejs;" + $env:Path
```

## 2. Dependências

```powershell
cd C:\Users\Mitkawa\MITShare
npm install
npm run build -w @mitshare/shared
```

## 3. Ambiente

```powershell
copy .env.example .env
copy .env.example apps\api\.env
```

## 4. LiveKit

```powershell
cd infra
docker compose up -d
```

Sem Docker, a API ainda cria salas/tokens, mas a mídia WebRTC não conecta.

## 5. Processos

```powershell
npm run dev:api
npm run dev:web
npm run dev:desktop
```

## 6. Testes API

```powershell
npm run test -w @mitshare/api
```
