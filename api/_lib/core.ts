import { randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import { AccessToken } from "livekit-server-sdk";
import type { VercelRequest, VercelResponse } from "@vercel/node";

const ALPHABET = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";
export const QUALITIES = new Set(["480p30", "720p30", "720p60", "1080p30", "1080p60"]);

export type RoomStatus = "idle" | "live" | "paused" | "ended";
export type Visibility = "public" | "password";

export interface RoomTicket {
  code: string;
  title: string;
  hostDisplayName: string;
  status: RoomStatus;
  visibility: Visibility;
  passwordHash: string | null;
  hostSecret: string;
  maxViewers: number;
  quality: string;
  hasAudio: boolean;
  viewerCount: number;
  createdAt: string;
  endsAt: string;
  /** Mensagem pública no Discord (#mit-share) — apagada ao encerrar. */
  discordChannelId?: string | null;
  discordMessageId?: string | null;
}

function env(name: string, fallback: string): string {
  return (process.env[name] || fallback).replace(/\/$/, "");
}

export const PUBLIC_WEB_URL = env("PUBLIC_WEB_URL", "https://mitshare.vercel.app");
export const LIVEKIT_URL = env("LIVEKIT_URL", "wss://mit-share-ii667okq.livekit.cloud");
const LIVEKIT_API_KEY = process.env.LIVEKIT_API_KEY || "devkey";
const LIVEKIT_API_SECRET =
  process.env.LIVEKIT_API_SECRET || "secret_please_change_me_in_production_32chars";
export const ROOM_TTL_HOURS = Number(process.env.ROOM_TTL_HOURS || 12);
export const DEFAULT_MAX_VIEWERS = Number(process.env.DEFAULT_MAX_VIEWERS || 25);

export function cors(res: VercelResponse) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET,POST,OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");
}

export function nextCode(length = 6): string {
  const bytes = randomBytes(length);
  let out = "";
  for (let i = 0; i < length; i++) {
    out += ALPHABET[bytes[i]! % ALPHABET.length]!;
  }
  return out;
}

export function hashPassword(password: string): string {
  const salt = randomBytes(16).toString("hex");
  const hash = scryptSync(password, salt, 32).toString("hex");
  return `${salt}:${hash}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  const [salt, hash] = stored.split(":");
  if (!salt || !hash) return false;
  const next = scryptSync(password, salt, 32);
  const prev = Buffer.from(hash, "hex");
  if (prev.length !== next.length) return false;
  return timingSafeEqual(prev, next);
}

export function toPublic(room: RoomTicket) {
  return {
    code: room.code,
    title: room.title,
    hostDisplayName: room.hostDisplayName,
    status: room.status,
    visibility: room.visibility,
    viewerCount: room.viewerCount,
    maxViewers: room.maxViewers,
    quality: room.quality,
    hasAudio: room.hasAudio,
    createdAt: room.createdAt,
    endsAt: room.endsAt,
  };
}

export function assertLive(room: RoomTicket) {
  if (room.status === "ended" || Date.parse(room.endsAt) < Date.now()) {
    throw Object.assign(new Error("Esta transmissão foi encerrada."), { statusCode: 410 });
  }
}

export async function mintToken(opts: {
  roomCode: string;
  identity: string;
  name: string;
  canPublish: boolean;
  canSubscribe: boolean;
}) {
  const at = new AccessToken(LIVEKIT_API_KEY, LIVEKIT_API_SECRET, {
    identity: opts.identity,
    name: opts.name,
    ttl: 60 * 60 * 6,
  });
  at.addGrant({
    roomJoin: true,
    room: opts.roomCode,
    canPublish: opts.canPublish,
    canSubscribe: opts.canSubscribe,
    canPublishData: true,
  });
  return at.toJwt();
}

export function readBody(req: VercelRequest): Record<string, unknown> {
  if (!req.body) return {};
  if (typeof req.body === "string") {
    try {
      return JSON.parse(req.body) as Record<string, unknown>;
    } catch {
      return {};
    }
  }
  return req.body as Record<string, unknown>;
}

export function sendError(res: VercelResponse, err: unknown) {
  const e = err as Error & { statusCode?: number };
  return res.status(e.statusCode || 500).json({ error: e.message || "Erro interno" });
}
