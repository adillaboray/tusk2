import { Database } from "bun:sqlite";
import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { env } from "./env";

mkdirSync(dirname(env.DATABASE_PATH), { recursive: true });
mkdirSync(env.BLOB_PATH, { recursive: true });

export const db = new Database(env.DATABASE_PATH, { create: true });
db.exec("PRAGMA journal_mode = WAL;");
db.exec("PRAGMA foreign_keys = ON;");
// Second sync writer waits instead of failing or reading a stale doc mid-merge.
db.exec("PRAGMA busy_timeout = 5000;");

db.exec(`
CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS devices (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  refresh_token_hash TEXT NOT NULL,
  last_seen_at TEXT NOT NULL,
  revoked_at TEXT
);

CREATE TABLE IF NOT EXISTS sync_docs (
  user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  doc_bytes BLOB NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS task_projections (
  id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL,
  progress INTEGER,
  category_id TEXT,
  tag_ids_json TEXT NOT NULL DEFAULT '[]',
  attachments_json TEXT NOT NULL DEFAULT '[]',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  PRIMARY KEY (user_id, id)
);

CREATE INDEX IF NOT EXISTS idx_tasks_user_updated ON task_projections(user_id, updated_at);
CREATE INDEX IF NOT EXISTS idx_tasks_user_status ON task_projections(user_id, status);
CREATE INDEX IF NOT EXISTS idx_tasks_user_title ON task_projections(user_id, title);

CREATE TABLE IF NOT EXISTS tag_projections (
  id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  name TEXT NOT NULL,
  color TEXT,
  PRIMARY KEY (user_id, id)
);

CREATE TABLE IF NOT EXISTS category_projections (
  id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  name TEXT NOT NULL,
  PRIMARY KEY (user_id, id)
);

CREATE TABLE IF NOT EXISTS blobs (
  hash TEXT NOT NULL,
  user_id TEXT NOT NULL,
  mime TEXT NOT NULL,
  size INTEGER NOT NULL,
  name TEXT NOT NULL,
  created_at TEXT NOT NULL,
  PRIMARY KEY (user_id, hash)
);
`);
