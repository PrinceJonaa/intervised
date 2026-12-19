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

CREATE TABLE IF NOT EXISTS academy_reviewers (
  principal TEXT PRIMARY KEY,
  active INTEGER NOT NULL CHECK(active IN (0,1))
) STRICT;
CREATE TABLE IF NOT EXISTS review_events (
  inquiry TEXT NOT NULL REFERENCES inquiries(id),
  version INTEGER NOT NULL,
  reviewer TEXT NOT NULL REFERENCES academy_reviewers(principal),
  decision TEXT NOT NULL CHECK(decision IN ('revision','recognized')),
  reasoning TEXT NOT NULL,
  recorded INTEGER NOT NULL DEFAULT (unixepoch()),
  PRIMARY KEY(inquiry,version)
) STRICT;
CREATE TABLE IF NOT EXISTS studio_members (
 principal TEXT PRIMARY KEY,
 active INTEGER NOT NULL CHECK(active IN (0,1))
) STRICT;
CREATE TABLE IF NOT EXISTS member_sessions (
 digest TEXT PRIMARY KEY CHECK(length(digest)=64),
 principal TEXT NOT NULL REFERENCES studio_members(principal),
 expires INTEGER NOT NULL
) STRICT;
CREATE TABLE IF NOT EXISTS workspace_items (
 id TEXT PRIMARY KEY,
 principal TEXT NOT NULL REFERENCES studio_members(principal),
 kind TEXT NOT NULL CHECK(kind IN ('Projects','Assignments','Contributions','Capabilities')),
 title TEXT NOT NULL,
 details TEXT NOT NULL,
 progress TEXT CHECK(progress IN ('Assigned','In progress','Ready for review')),
 CHECK((kind='Assignments')=(progress IS NOT NULL))
) STRICT;
CREATE INDEX IF NOT EXISTS workspace_owner ON workspace_items(principal,kind);
CREATE TABLE IF NOT EXISTS assignment_grants (
 manager TEXT NOT NULL REFERENCES studio_members(principal),
 member TEXT NOT NULL REFERENCES studio_members(principal),
 label TEXT NOT NULL,
 PRIMARY KEY(manager,member),
 UNIQUE(manager,label)
) STRICT;
CREATE TABLE IF NOT EXISTS assignment_log (
 id TEXT PRIMARY KEY REFERENCES workspace_items(id),
 manager TEXT NOT NULL REFERENCES studio_members(principal),
 created INTEGER NOT NULL DEFAULT (unixepoch())
) STRICT;
CREATE TABLE IF NOT EXISTS photo_drafts (
 owner TEXT NOT NULL REFERENCES studio_members(principal),
 checksum TEXT NOT NULL,
 title TEXT NOT NULL,
 alt TEXT NOT NULL,
 bytes INTEGER NOT NULL,
 object_prefix TEXT NOT NULL,
 state TEXT NOT NULL DEFAULT 'draft' CHECK(state IN ('draft','requested')),
 created INTEGER NOT NULL DEFAULT (unixepoch()),
 PRIMARY KEY(owner,checksum)
) STRICT;
