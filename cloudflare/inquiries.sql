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
CREATE TABLE IF NOT EXISTS photo_editors (
 principal TEXT PRIMARY KEY REFERENCES studio_members(principal),
 active INTEGER NOT NULL CHECK(active IN (0,1))
) STRICT;
CREATE TABLE IF NOT EXISTS photo_requests (
 id TEXT PRIMARY KEY,
 owner TEXT NOT NULL,
 checksum TEXT NOT NULL,
 opened INTEGER NOT NULL DEFAULT (unixepoch()),
 closed INTEGER,
 FOREIGN KEY(owner,checksum) REFERENCES photo_drafts(owner,checksum)
) STRICT;
CREATE UNIQUE INDEX IF NOT EXISTS photo_open ON photo_requests(owner,checksum) WHERE closed IS NULL;
CREATE TABLE IF NOT EXISTS photo_decisions (
 request_id TEXT NOT NULL REFERENCES photo_requests(id),
 version INTEGER NOT NULL,
 editor TEXT NOT NULL,
 decision TEXT NOT NULL CHECK(decision IN ('hold','approved','staged','rollback')),
 score INTEGER NOT NULL CHECK(score BETWEEN 0 AND 100),
 evidence TEXT NOT NULL,
 placement TEXT NOT NULL,
 position INTEGER NOT NULL,
 recorded INTEGER NOT NULL DEFAULT (unixepoch()),
 PRIMARY KEY(request_id,version)
) STRICT;
CREATE VIEW IF NOT EXISTS editorial_queue AS
SELECT r.id,r.owner,r.opened,p.title,p.alt,p.object_prefix,p.checksum,
coalesce(d.version,0) AS version,coalesce(d.decision,'pending') AS decision,d.score,d.evidence,d.placement,d.position
FROM photo_requests r JOIN photo_drafts p ON p.owner=r.owner AND p.checksum=r.checksum
JOIN studio_members m ON m.principal=r.owner AND m.active=1
LEFT JOIN photo_decisions d ON d.request_id=r.id AND d.version=(SELECT max(version) FROM photo_decisions WHERE request_id=r.id)
WHERE r.closed IS NULL AND p.state='requested';
CREATE TABLE IF NOT EXISTS private_clips (
 owner TEXT NOT NULL REFERENCES studio_members(principal),
 checksum TEXT NOT NULL,
 title TEXT NOT NULL,
 mime TEXT NOT NULL,
 bytes INTEGER NOT NULL,
 created INTEGER NOT NULL DEFAULT (unixepoch()),
 PRIMARY KEY(owner,checksum)
) STRICT;
CREATE TABLE IF NOT EXISTS studio_owners (
 principal TEXT PRIMARY KEY REFERENCES studio_members(principal),
 active INTEGER NOT NULL CHECK(active IN (0,1))
) STRICT;
CREATE TABLE IF NOT EXISTS studio_events (
 target TEXT NOT NULL,
 version INTEGER NOT NULL,
 actor TEXT NOT NULL,
 operation TEXT NOT NULL,
 value TEXT NOT NULL,
 recorded INTEGER NOT NULL DEFAULT (unixepoch()),
 PRIMARY KEY(target,version)
) STRICT;
CREATE INDEX IF NOT EXISTS studio_recent ON studio_events(recorded);
CREATE TABLE IF NOT EXISTS finance_access (
 principal TEXT PRIMARY KEY REFERENCES studio_owners(principal),
 active INTEGER NOT NULL CHECK(active IN (0,1))
) STRICT;
CREATE TABLE IF NOT EXISTS commercial_history (
 receipt TEXT NOT NULL REFERENCES inquiries(receipt),
 version INTEGER NOT NULL,
 actor TEXT NOT NULL REFERENCES studio_owners(principal),
 action TEXT NOT NULL,
 snapshot TEXT NOT NULL CHECK(json_valid(snapshot)),
 payment_id TEXT UNIQUE,
 recorded INTEGER NOT NULL DEFAULT (unixepoch()),
 PRIMARY KEY(receipt,version)
) STRICT;
CREATE VIEW IF NOT EXISTS commercial_current AS SELECT * FROM commercial_history h WHERE h.version=(SELECT max(version) FROM commercial_history WHERE receipt=h.receipt);

CREATE TABLE IF NOT EXISTS client_grants (
 receipt TEXT NOT NULL REFERENCES inquiries(receipt),
 version INTEGER NOT NULL,
 client TEXT NOT NULL REFERENCES studio_members(principal),
 sponsor TEXT NOT NULL REFERENCES finance_access(principal),
 active INTEGER NOT NULL CHECK(active IN (0,1)),
 recorded INTEGER NOT NULL DEFAULT(unixepoch()),
 PRIMARY KEY(receipt,version)
) STRICT;
CREATE VIEW IF NOT EXISTS current_grants AS SELECT * FROM client_grants g WHERE version=(SELECT max(version) FROM client_grants WHERE receipt=g.receipt);
CREATE TABLE IF NOT EXISTS square_events (
 event_id TEXT PRIMARY KEY,
 payment TEXT NOT NULL,
 receipt TEXT NOT NULL,
 version INTEGER NOT NULL,
 recorded INTEGER NOT NULL DEFAULT(unixepoch()),
 FOREIGN KEY(receipt,version) REFERENCES commercial_history(receipt,version)
) STRICT;
CREATE TABLE IF NOT EXISTS identity_events (
 id INTEGER PRIMARY KEY, principal TEXT NOT NULL, actor TEXT NOT NULL, operation TEXT NOT NULL, recorded INTEGER NOT NULL DEFAULT(unixepoch())
) STRICT;
CREATE TABLE IF NOT EXISTS releases (
 request_id TEXT NOT NULL REFERENCES photo_requests(id),
 version INTEGER NOT NULL,
 editor TEXT NOT NULL,
 recorded INTEGER NOT NULL DEFAULT(unixepoch()),
 PRIMARY KEY(request_id,version)
) STRICT;
CREATE VIEW IF NOT EXISTS published_images AS SELECT q.* FROM editorial_queue q JOIN releases r ON q.id=r.request_id AND q.version=r.version WHERE q.decision='staged';
CREATE TABLE IF NOT EXISTS used_assertions (
 digest TEXT PRIMARY KEY,
 expires INTEGER NOT NULL
) STRICT;
CREATE TABLE IF NOT EXISTS content_versions (
 slug TEXT NOT NULL, version INTEGER NOT NULL, kind TEXT NOT NULL, title TEXT NOT NULL, body TEXT NOT NULL,
 operation TEXT NOT NULL CHECK(operation IN ('draft','publish','rollback')),
 live INTEGER, actor TEXT NOT NULL REFERENCES studio_owners(principal), recorded INTEGER NOT NULL DEFAULT(unixepoch()),
 PRIMARY KEY(slug,version)
) STRICT;
CREATE VIEW IF NOT EXISTS content_head AS SELECT * FROM content_versions v WHERE version=(SELECT max(version) FROM content_versions WHERE slug=v.slug);
CREATE VIEW IF NOT EXISTS released_posts AS SELECT v.slug,v.kind,v.title,v.body,v.version FROM content_head h JOIN content_versions v ON h.slug=v.slug AND h.live=v.version AND v.operation='publish';

CREATE TABLE IF NOT EXISTS academy_events (
 project TEXT NOT NULL, version INTEGER NOT NULL, manager TEXT NOT NULL, member TEXT NOT NULL,
 actor TEXT NOT NULL, phase TEXT NOT NULL, step TEXT NOT NULL, payload TEXT NOT NULL,
 expires INTEGER NOT NULL, remaining INTEGER NOT NULL CHECK(remaining>=0), consent INTEGER NOT NULL,
 recorded INTEGER NOT NULL DEFAULT(unixepoch()),
 PRIMARY KEY(project,version), CHECK(manager<>member AND actor IN(manager,member))
) STRICT;
CREATE INDEX IF NOT EXISTS academy_pair ON academy_events(manager,member,project,version);
CREATE INDEX IF NOT EXISTS academy_member ON academy_events(member,phase);
CREATE VIEW IF NOT EXISTS academy_latest AS SELECT * FROM academy_events a
 WHERE NOT EXISTS(SELECT 1 FROM academy_events b WHERE b.project=a.project AND b.version>a.version);
