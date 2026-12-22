-- Additive Web Push subscription table (scoped strictly by verified principal).
CREATE TABLE IF NOT EXISTS push_subscriptions (
  id TEXT PRIMARY KEY,
  principal TEXT NOT NULL,
  endpoint TEXT NOT NULL UNIQUE,
  p256dh TEXT NOT NULL,
  auth TEXT NOT NULL,
  generic_preview INTEGER NOT NULL DEFAULT 1 CHECK (generic_preview IN (0, 1)),
  user_agent TEXT NOT NULL DEFAULT '',
  created_at INTEGER NOT NULL DEFAULT (unixepoch()),
  updated_at INTEGER NOT NULL DEFAULT (unixepoch()),
  last_sent_at INTEGER,
  revoked_at INTEGER
) STRICT;

CREATE INDEX IF NOT EXISTS idx_push_subscriptions_principal_active
  ON push_subscriptions (principal)
  WHERE revoked_at IS NULL;
