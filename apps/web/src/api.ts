import type { JoinRoomResponse, RoomPublicInfo } from "@mitshare/shared";

const API_BASE = import.meta.env.VITE_API_URL ?? "";

async function parse<T>(res: Response): Promise<T> {
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
  return data as T;
}

export type DiscordInfo = {
  inviteUrl: string | null;
  label: string;
  shareRoles?: string[];
  note?: string;
};

export async function fetchDiscordInfo(): Promise<DiscordInfo> {
  return parse(await fetch(`${API_BASE}/api/discord`));
}

export async function fetchRoom(code: string): Promise<RoomPublicInfo> {
  const data = await parse<{ room: RoomPublicInfo }>(
    await fetch(`${API_BASE}/api/rooms/${encodeURIComponent(code)}`),
  );
  return data.room;
}

export async function joinRoom(
  code: string,
  password?: string,
  displayName?: string,
): Promise<JoinRoomResponse> {
  return parse(
    await fetch(`${API_BASE}/api/rooms/${encodeURIComponent(code)}/join`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ password, displayName }),
    }),
  );
}
