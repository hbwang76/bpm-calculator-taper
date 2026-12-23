-- shipsite_events: one row per measurement-kit event the site records about
-- itself (visit, task_start, task_complete, export, ...), inserted by
-- POST /api/_site/events.
CREATE TABLE IF NOT EXISTS shipsite_events (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  path TEXT NOT NULL,
  props TEXT,
  sid TEXT,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_shipsite_events_created_at ON shipsite_events (created_at);
