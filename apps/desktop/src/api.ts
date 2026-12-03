import type { CreateRoomResponse, QualityPresetId } from "@mitshare/shared";

const API_BASE =
  import.meta.env.VITE_API_URL ??
  (import.meta.env.DEV ? "http://localhost:8787" : "https://mitshare.vercel.app");

async function parse<T>(res: Response): Promise<T> {
  let data: { error?: string } & T;
  try {
    data = (await res.json()) as { error?: string } & T;
  } catch {
    throw new Error(`Resposta inválida da API (${res.status}).`);
  }
  if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
  return data;
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  try {
    const res = await fetch(`${API_BASE}${path}`, init);
    return await parse<T>(res);
  } catch (err) {
    if (err instanceof TypeError) {
      throw new Error(
        `Não foi possível conectar à API (${API_BASE}). Verifique a conexão.`,
      );
    }
    throw err;
  }
}

export async function createRoom(input: {
  title?: string;
  hostDisplayName?: string;
  quality?: QualityPresetId;
  includeAudio?: boolean;
  visibility?: "public" | "password";
  password?: string;
}): Promise<CreateRoomResponse> {
  return request<CreateRoomResponse>("/api/rooms", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });
}

export async function setRoomStatus(
  code: string,
  hostSecret: string,
  status: "idle" | "live" | "paused" | "ended",
) {
  const data = await request<{ room: unknown }>(
    `/api/rooms/${encodeURIComponent(code)}/status`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ hostSecret, status }),
    },
  );
  return data.room;
}

export async function reportViewers(code: string, hostSecret: string, count: number) {
  await request(`/api/rooms/${encodeURIComponent(code)}/viewers`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ hostSecret, count }),
  });
}
