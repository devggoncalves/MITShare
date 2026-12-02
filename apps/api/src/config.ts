import { config as loadEnv } from "dotenv";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
loadEnv({ path: path.resolve(here, "../../../.env") });
loadEnv({ path: path.resolve(here, "../.env") });

function required(name: string, fallback?: string): string {
  const value = process.env[name] ?? fallback;
  if (!value) throw new Error(`Missing env ${name}`);
  return value;
}

export const config = {
  port: Number(process.env.API_PORT ?? 8787),
  publicWebUrl: required("PUBLIC_WEB_URL", "http://localhost:5173").replace(/\/$/, ""),
  publicApiUrl: required("PUBLIC_API_URL", "http://localhost:8787").replace(/\/$/, ""),
  databasePath: process.env.DATABASE_URL?.startsWith("file:")
    ? process.env.DATABASE_URL.slice("file:".length)
    : path.resolve(here, "../data/mitshare.db"),
  roomCodeLength: Number(process.env.ROOM_CODE_LENGTH ?? 6),
  defaultMaxViewers: Number(process.env.DEFAULT_MAX_VIEWERS ?? 25),
  roomTtlHours: Number(process.env.ROOM_TTL_HOURS ?? 12),
  livekitUrl: required("LIVEKIT_URL", "ws://localhost:7880"),
  livekitApiKey: required("LIVEKIT_API_KEY", "devkey"),
  livekitApiSecret: required("LIVEKIT_API_SECRET", "secret_please_change_me_in_production_32chars"),
};
