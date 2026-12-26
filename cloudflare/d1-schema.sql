-- Studio55 su Cloudflare D1 (SQLite). Schema di riferimento del database
-- `studio55` (id f50bc827-47e3-4f37-a2de-09382c2f8835). Il Worker accede solo
-- con il binding D1 `DB`; le sessioni conservano l'hash del token, non il token.

CREATE TABLE IF NOT EXISTS studio_rows (
  kind TEXT NOT NULL,
  id TEXT NOT NULL,
  studio TEXT,
  payload TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  PRIMARY KEY (kind, id)
);
CREATE INDEX IF NOT EXISTS studio_rows_kind_studio ON studio_rows (kind, studio, created_at DESC);

CREATE TABLE IF NOT EXISTS studio_teams (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS studio_memberships (
  id TEXT PRIMARY KEY,
  team_id TEXT NOT NULL,
  user_id TEXT,
  email TEXT NOT NULL,
  name TEXT,
  roles TEXT NOT NULL,
  confirm INTEGER NOT NULL DEFAULT 0,
  secret TEXT,
  created_at TEXT NOT NULL,
  UNIQUE (team_id, email)
);
CREATE INDEX IF NOT EXISTS studio_memberships_user ON studio_memberships (user_id);

CREATE TABLE IF NOT EXISTS studio_sessions (
  token_hash TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  email TEXT NOT NULL,
  name TEXT,
  created_at TEXT NOT NULL,
  expires_at TEXT NOT NULL,
  last_used_at TEXT
);

CREATE TABLE IF NOT EXISTS studio_users (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  name TEXT,
  password TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS studio_recoveries (
  token_hash TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  created_at TEXT NOT NULL,
  expires_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS studio_tx (
  id TEXT PRIMARY KEY,
  created_at TEXT NOT NULL,
  expires_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS studio_tx_rows (
  tx_id TEXT NOT NULL,
  kind TEXT NOT NULL,
  id TEXT NOT NULL,
  studio TEXT,
  payload TEXT,
  base_updated_at TEXT NOT NULL,
  PRIMARY KEY (tx_id, kind, id)
);
