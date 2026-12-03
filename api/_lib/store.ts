import type { RoomTicket } from "./core";

const GIST_ID = process.env.ROOM_GIST_ID || "9f7ff2f46a249698f45b00ec88aff3df";
const GITHUB_TOKEN = process.env.GITHUB_TOKEN || process.env.GH_TOKEN || "";

type StoreMap = Record<string, RoomTicket>;

async function githubFetch(path: string, init?: RequestInit) {
  if (!GITHUB_TOKEN) {
    throw Object.assign(new Error("GITHUB_TOKEN não configurado na API."), { statusCode: 500 });
  }
  const res = await fetch(`https://api.github.com${path}`, {
    ...init,
    headers: {
      Accept: "application/vnd.github+json",
      Authorization: `Bearer ${GITHUB_TOKEN}`,
      "X-GitHub-Api-Version": "2022-11-28",
      "User-Agent": "MITShare",
      ...(init?.headers || {}),
    },
  });
  if (!res.ok) {
    const text = await res.text();
    throw Object.assign(new Error(`Falha no store (${res.status}): ${text.slice(0, 180)}`), {
      statusCode: 502,
    });
  }
  return res;
}

export async function loadStore(): Promise<StoreMap> {
  const res = await githubFetch(`/gists/${GIST_ID}`);
  const gist = (await res.json()) as {
    files?: { "rooms.json"?: { content?: string } };
  };
  const raw = gist.files?.["rooms.json"]?.content || "{}";
  try {
    return JSON.parse(raw) as StoreMap;
  } catch {
    return {};
  }
}

export async function saveStore(store: StoreMap): Promise<void> {
  // Drop ended/expired rooms to keep the gist small.
  const now = Date.now();
  const next: StoreMap = {};
  for (const [code, room] of Object.entries(store)) {
    if (room.status === "ended") continue;
    if (Date.parse(room.endsAt) < now) continue;
    next[code] = room;
  }
  await githubFetch(`/gists/${GIST_ID}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      files: {
        "rooms.json": {
          content: JSON.stringify(next),
        },
      },
    }),
  });
}

export async function putRoom(room: RoomTicket): Promise<void> {
  const store = await loadStore();
  store[room.code] = room;
  await saveStore(store);
}

export async function getRoom(code: string): Promise<RoomTicket | null> {
  const store = await loadStore();
  return store[code.toUpperCase()] || null;
}

export async function updateRoom(
  code: string,
  patch: Partial<RoomTicket>,
  hostSecret?: string,
): Promise<RoomTicket> {
  const store = await loadStore();
  const current = store[code.toUpperCase()];
  if (!current) {
    throw Object.assign(new Error("Sala não encontrada."), { statusCode: 404 });
  }
  if (hostSecret && current.hostSecret !== hostSecret) {
    throw Object.assign(new Error("Não autorizado."), { statusCode: 403 });
  }
  const next = { ...current, ...patch, code: current.code };
  store[current.code] = next;
  await saveStore(store);
  return next;
}
