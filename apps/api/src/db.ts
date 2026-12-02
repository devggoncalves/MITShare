import Database from "better-sqlite3";
import fs from "node:fs";
import path from "node:path";
import { config } from "./config.js";

fs.mkdirSync(path.dirname(config.databasePath), { recursive: true });

export const db = new Database(config.databasePath);
db.pragma("journal_mode = WAL");
db.pragma("foreign_keys = ON");

db.exec(`
  CREATE TABLE IF NOT EXISTS rooms (
    code TEXT PRIMARY KEY,
    title TEXT NOT NULL,
    host_display_name TEXT NOT NULL,
    status TEXT NOT NULL,
    visibility TEXT NOT NULL,
    password_hash TEXT,
    host_secret TEXT NOT NULL,
    max_viewers INTEGER NOT NULL,
    quality TEXT NOT NULL,
    has_audio INTEGER NOT NULL DEFAULT 0,
    viewer_count INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL,
    ends_at TEXT,
    ended_at TEXT
  );
`);

export type RoomRow = {
  code: string;
  title: string;
  host_display_name: string;
  status: string;
  visibility: string;
  password_hash: string | null;
  host_secret: string;
  max_viewers: number;
  quality: string;
  has_audio: number;
  viewer_count: number;
  created_at: string;
  ends_at: string | null;
  ended_at: string | null;
};
