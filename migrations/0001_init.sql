-- The site's D1 schema: what backend-contract.md records, in the shapes
-- owner-accounts.md says QA signs sessions and reads contact messages with.
-- The Worker writes the same session into both shipsite_sessions (the
-- session-cookie store QA exercises: token_hash is the SHA-256 hex of the
-- shipsite_session cookie's token) and the contract's `sessions` table.

CREATE TABLE IF NOT EXISTS shipsite_sessions (
  id TEXT PRIMARY KEY,
  token_hash TEXT NOT NULL,
  user_sub TEXT,
  user_email TEXT,
  name TEXT,
  picture TEXT,
  expires_at TEXT NOT NULL,
  expires_at_ms INTEGER,
  created_at TEXT
);
CREATE INDEX IF NOT EXISTS idx_shipsite_sessions_token ON shipsite_sessions (token_hash);

-- The contract's Google session record (Google id, email, expiry; the Worker
-- deletes expired rows it reads).
CREATE TABLE IF NOT EXISTS sessions (
  id TEXT PRIMARY KEY,
  google_id TEXT NOT NULL,
  email TEXT,
  expires_at INTEGER NOT NULL
);

-- One-off Ad-Free Pass purchases. status: pending -> paid | refunded.
CREATE TABLE IF NOT EXISTS orders (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL,
  amount_usd REAL NOT NULL,
  status TEXT NOT NULL,
  provider_ref TEXT,
  pass_expires_at INTEGER,
  return_to TEXT,
  created_at TEXT
);

-- Contact messages. Both column shapes: the plain fields the Worker reads,
-- and the Studio-inbox envelope (payload JSON + the page the form sat on).
CREATE TABLE IF NOT EXISTS shipsite_contact_messages (
  id TEXT PRIMARY KEY,
  name TEXT,
  email TEXT,
  message TEXT,
  payload TEXT,
  path TEXT,
  ip_hash TEXT,
  created_at TEXT
);
