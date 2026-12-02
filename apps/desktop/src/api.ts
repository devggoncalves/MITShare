import type { CreateRoomResponse, QualityPresetId } from "@mitshare/shared";

const API_BASE = import.meta.env.VITE_API_URL ?? "http://localhost:8787";

export async function createRoom(input: {
  title?: string;
  hostDisplayName?: string;
  quality?: QualityPresetId;
  includeAudio?: boolean;
  visibility?: "public" | "password";
  password?: string;
}): Promise<CreateRoomResponse> {
  const res = await fetch(`${API_BASE}/api/rooms`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
  return data;
}

export async function setRoomStatus(
  code: string,
  hostSecret: string,
  status: "idle" | "live" | "paused" | "ended",
) {
  const res = await fetch(`${API_BASE}/api/rooms/${code}/status`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ hostSecret, status }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
  return data.room;
}

export async function reportViewers(code: string, hostSecret: string, count: number) {
  await fetch(`${API_BASE}/api/rooms/${code}/viewers`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ hostSecret, count }),
  });
}
