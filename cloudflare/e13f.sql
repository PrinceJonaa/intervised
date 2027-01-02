CREATE TABLE IF NOT EXISTS academy_entries (
  owner TEXT NOT NULL,
  id TEXT NOT NULL,
  payload TEXT NOT NULL,
  revision INTEGER NOT NULL DEFAULT 1,
  updated INTEGER NOT NULL DEFAULT (unixepoch()),
  history TEXT NOT NULL DEFAULT '[]',
  share TEXT UNIQUE,
  PRIMARY KEY(owner,id)
);
