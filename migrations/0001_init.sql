-- BPM Finder initial schema.
-- The site launches free-first (owner-accounts.md): no sign-in and no selling
-- are shown anywhere yet, and the pricing page shows Pro as coming soon. The
-- tables the signed-in product needs (users, sessions, playlists, tiers)
-- exist so the /api routes answer honestly against real tables, and the
-- contact form stores visitor messages in shipsite_contact_messages.

CREATE TABLE IF NOT EXISTS shipsite_users (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  display_name TEXT,
  stripe_customer_id TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS shipsite_sessions (
  id TEXT PRIMARY KEY,
  token_hash TEXT NOT NULL UNIQUE,
  user_sub TEXT NOT NULL,
  user_email TEXT NOT NULL,
  expires_at TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_sessions_user ON shipsite_sessions (user_sub);

CREATE TABLE IF NOT EXISTS shipsite_subscriptions (
  user_email TEXT PRIMARY KEY,
  tier TEXT NOT NULL,
  status TEXT NOT NULL,
  stripe_subscription_id TEXT,
  stripe_customer_id TEXT,
  current_period_end TEXT,
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS shipsite_playlists (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  name TEXT NOT NULL,
  idempotency_key TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_playlists_user_idem
  ON shipsite_playlists (user_id, idempotency_key) WHERE idempotency_key IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_playlists_user ON shipsite_playlists (user_id, created_at);

CREATE TABLE IF NOT EXISTS shipsite_playlist_tracks (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  playlist_id TEXT NOT NULL REFERENCES shipsite_playlists(id) ON DELETE CASCADE,
  position INTEGER NOT NULL,
  filename TEXT NOT NULL,
  bpm REAL,
  key_name TEXT,
  camelot TEXT
);
CREATE INDEX IF NOT EXISTS idx_tracks_playlist ON shipsite_playlist_tracks (playlist_id, position);

CREATE TABLE IF NOT EXISTS shipsite_rate_counts (
  user_id TEXT NOT NULL,
  bucket TEXT NOT NULL,
  window_start TEXT NOT NULL,
  count INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (user_id, bucket, window_start)
);

CREATE TABLE IF NOT EXISTS shipsite_contact_messages (
  id TEXT PRIMARY KEY,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  name TEXT,
  email TEXT NOT NULL,
  subject TEXT,
  message TEXT NOT NULL,
  user_agent TEXT,
  visit TEXT
);
