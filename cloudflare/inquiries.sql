CREATE TABLE IF NOT EXISTS inquiries (
  id TEXT PRIMARY KEY NOT NULL CHECK(length(id)=32),
  digest TEXT NOT NULL CHECK(length(digest)=64),
  receipt TEXT NOT NULL UNIQUE CHECK(length(receipt)=15),
  received_at TEXT DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')) NOT NULL,
  service TEXT NOT NULL,
  revision INTEGER NOT NULL,
  name TEXT NOT NULL,
  email TEXT NOT NULL,
  details TEXT NOT NULL,
  schedule TEXT,
  budget TEXT,
  timing TEXT,
  status TEXT NOT NULL DEFAULT 'new' CHECK(status IN ('new','reviewing','replied','closed'))
) STRICT;
CREATE INDEX IF NOT EXISTS inquiries_received ON inquiries(status, received_at);
