export type QualityPresetId =
  | "480p30"
  | "720p30"
  | "720p60"
  | "1080p30"
  | "1080p60";

export interface QualityPreset {
  id: QualityPresetId;
  label: string;
  width: number;
  height: number;
  maxFramerate: number;
  maxBitrate: number;
}

export const QUALITY_PRESETS: Record<QualityPresetId, QualityPreset> = {
  "480p30": { id: "480p30", label: "480p · 30 FPS", width: 854, height: 480, maxFramerate: 30, maxBitrate: 2_000_000 },
  "720p30": { id: "720p30", label: "720p · 30 FPS", width: 1280, height: 720, maxFramerate: 30, maxBitrate: 4_000_000 },
  "720p60": { id: "720p60", label: "720p · 60 FPS", width: 1280, height: 720, maxFramerate: 60, maxBitrate: 7_000_000 },
  "1080p30": { id: "1080p30", label: "1080p · 30 FPS", width: 1920, height: 1080, maxFramerate: 30, maxBitrate: 8_000_000 },
  "1080p60": { id: "1080p60", label: "1080p · 60 FPS", width: 1920, height: 1080, maxFramerate: 60, maxBitrate: 12_000_000 },
};

export type RoomVisibility = "public" | "password";

export type RoomStatus = "idle" | "live" | "paused" | "ended";

export interface RoomPublicInfo {
  code: string;
  title: string;
  hostDisplayName: string;
  status: RoomStatus;
  visibility: RoomVisibility;
  viewerCount: number;
  maxViewers: number;
  quality: QualityPresetId;
  hasAudio: boolean;
  createdAt: string;
  endsAt: string | null;
}

export interface CreateRoomRequest {
  title?: string;
  hostDisplayName?: string;
  visibility?: RoomVisibility;
  password?: string;
  maxViewers?: number;
  quality?: QualityPresetId;
  includeAudio?: boolean;
}

export interface CreateRoomResponse {
  room: RoomPublicInfo;
  shareUrl: string;
  hostSecret: string;
  hostToken: string;
  livekitUrl: string;
}

export interface JoinRoomRequest {
  password?: string;
  displayName?: string;
}

export interface JoinRoomResponse {
  room: RoomPublicInfo;
  viewerToken: string;
  livekitUrl: string;
}

export const ROOM_CODE_ALPHABET = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";
