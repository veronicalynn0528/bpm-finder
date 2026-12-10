-- The site's event record (owner-accounts.md "Events"): one row per visit or
-- key action the measurement helper reports. The site measures in aggregate
-- mode (lib/site-config.json runtimePrivacy), so no visitor identifier is
-- stored and no sid column is needed.
CREATE TABLE IF NOT EXISTS shipsite_events (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  path TEXT,
  props TEXT,
  occurred_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_shipsite_events_occurred ON shipsite_events (occurred_at);
