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


-- E11 — Commercial Operations & Client Lifecycle (additive STRICT migration)
-- Never modifies or drops E00–E10 tables or existing production rows.

CREATE TABLE IF NOT EXISTS e11_catalog_versions (
  slug TEXT NOT NULL CHECK(length(slug) BETWEEN 2 AND 80),
  version INTEGER NOT NULL CHECK(version >= 1),
  state TEXT NOT NULL CHECK(state IN ('draft','preview','published','retired')),
  division TEXT NOT NULL CHECK(division IN ('Audio','Visuals','Web','Systems')),
  kind TEXT NOT NULL CHECK(kind IN ('service','package','addon','bundle','recurring')),
  name TEXT NOT NULL CHECK(length(name) BETWEEN 2 AND 140),
  summary TEXT NOT NULL CHECK(length(summary) <= 600),
  price_cents INTEGER NOT NULL CHECK(price_cents >= 0),
  billing_unit TEXT NOT NULL CHECK(length(billing_unit) BETWEEN 1 AND 32),
  quote_only INTEGER NOT NULL CHECK(quote_only IN (0,1)),
  duration_min INTEGER NOT NULL DEFAULT 0 CHECK(duration_min >= 0 AND duration_min <= 1440),
  buffer_min INTEGER NOT NULL DEFAULT 0 CHECK(buffer_min >= 0 AND buffer_min <= 240),
  resources_json TEXT NOT NULL CHECK(json_valid(resources_json)),
  delivery_scope TEXT NOT NULL CHECK(length(delivery_scope) <= 1200),
  deposit_options_json TEXT NOT NULL CHECK(json_valid(deposit_options_json)),
  tax_bps INTEGER NOT NULL DEFAULT 0 CHECK(tax_bps BETWEEN 0 AND 2000),
  bundle_overrides_json TEXT NOT NULL CHECK(json_valid(bundle_overrides_json)),
  effective_from TEXT,
  effective_to TEXT,
  terms_note TEXT NOT NULL CHECK(length(terms_note) <= 1200),
  actor TEXT NOT NULL REFERENCES studio_owners(principal),
  recorded INTEGER NOT NULL DEFAULT (unixepoch()),
  PRIMARY KEY(slug, version)
) STRICT;
CREATE VIEW IF NOT EXISTS e11_catalog_head AS
  SELECT * FROM e11_catalog_versions v
  WHERE version = (SELECT max(version) FROM e11_catalog_versions WHERE slug = v.slug);

CREATE TABLE IF NOT EXISTS e11_clients (
  id TEXT PRIMARY KEY CHECK(length(id) BETWEEN 6 AND 64),
  kind TEXT NOT NULL CHECK(kind IN ('person','organization')),
  display_name TEXT NOT NULL CHECK(length(display_name) BETWEEN 1 AND 160),
  email TEXT CHECK(email IS NULL OR length(email) <= 254),
  phone TEXT CHECK(phone IS NULL OR length(phone) <= 40),
  preferred_channel TEXT NOT NULL DEFAULT 'email' CHECK(preferred_channel IN ('email','phone','portal','none')),
  consent_updates INTEGER NOT NULL DEFAULT 1 CHECK(consent_updates IN (0,1)),
  consent_marketing INTEGER NOT NULL DEFAULT 0 CHECK(consent_marketing IN (0,1)),
  principal TEXT REFERENCES studio_members(principal),
  merged_into TEXT REFERENCES e11_clients(id),
  notes TEXT NOT NULL DEFAULT '' CHECK(length(notes) <= 2000),
  version INTEGER NOT NULL DEFAULT 1 CHECK(version >= 1),
  actor TEXT NOT NULL REFERENCES studio_owners(principal),
  updated INTEGER NOT NULL DEFAULT (unixepoch())
) STRICT;
CREATE INDEX IF NOT EXISTS e11_clients_email ON e11_clients(email);
CREATE INDEX IF NOT EXISTS e11_clients_principal ON e11_clients(principal);

CREATE TABLE IF NOT EXISTS e11_client_events (
  id TEXT PRIMARY KEY,
  client_id TEXT NOT NULL REFERENCES e11_clients(id),
  kind TEXT NOT NULL,
  ref_id TEXT,
  summary TEXT NOT NULL CHECK(length(summary) <= 1200),
  actor TEXT NOT NULL,
  recorded INTEGER NOT NULL DEFAULT (unixepoch())
) STRICT;
CREATE INDEX IF NOT EXISTS e11_client_events_client ON e11_client_events(client_id, recorded DESC);

CREATE TABLE IF NOT EXISTS e11_bookings (
  id TEXT PRIMARY KEY CHECK(length(id) BETWEEN 6 AND 64),
  client_id TEXT REFERENCES e11_clients(id),
  service_slug TEXT,
  resource TEXT NOT NULL CHECK(length(resource) BETWEEN 2 AND 64),
  kind TEXT NOT NULL CHECK(kind IN ('instant','quote','recurring','manual','blocked')),
  title TEXT NOT NULL CHECK(length(title) BETWEEN 1 AND 160),
  start_utc TEXT NOT NULL,
  end_utc TEXT NOT NULL,
  buffer_min INTEGER NOT NULL DEFAULT 15 CHECK(buffer_min BETWEEN 0 AND 240),
  status TEXT NOT NULL CHECK(status IN ('hold','confirmed','rescheduled','completed','cancelled','no_show','blocked')),
  hold_expires INTEGER,
  receipt TEXT,
  policy_note TEXT NOT NULL DEFAULT '' CHECK(length(policy_note) <= 800),
  version INTEGER NOT NULL DEFAULT 1 CHECK(version >= 1),
  actor TEXT NOT NULL,
  updated INTEGER NOT NULL DEFAULT (unixepoch()),
  CHECK(end_utc > start_utc)
) STRICT;
CREATE INDEX IF NOT EXISTS e11_bookings_slot ON e11_bookings(resource, status, start_utc, end_utc);

CREATE TABLE IF NOT EXISTS e11_agreements (
  id TEXT NOT NULL CHECK(length(id) BETWEEN 6 AND 64),
  receipt TEXT,
  client_id TEXT REFERENCES e11_clients(id),
  division TEXT NOT NULL CHECK(division IN ('Audio','Visuals','Web','Systems')),
  version INTEGER NOT NULL CHECK(version >= 1),
  revision INTEGER NOT NULL CHECK(revision >= 1),
  state TEXT NOT NULL CHECK(state IN ('draft','sent','accepted','expired','superseded','cancelled')),
  scope_json TEXT NOT NULL CHECK(json_valid(scope_json)),
  total_cents INTEGER NOT NULL CHECK(total_cents >= 0),
  deposit_pct INTEGER NOT NULL CHECK(deposit_pct IN (50, 100)),
  deposit_cents INTEGER NOT NULL CHECK(deposit_cents >= 0 AND deposit_cents <= total_cents),
  discount_cents INTEGER NOT NULL DEFAULT 0 CHECK(discount_cents >= 0),
  tax_cents INTEGER NOT NULL DEFAULT 0 CHECK(tax_cents >= 0),
  schedule_kind TEXT NOT NULL CHECK(schedule_kind IN ('deposit_50','full_100')),
  payment_method TEXT NOT NULL CHECK(payment_method IN ('card','afterpay','cash','external')),
  afterpay_eligible INTEGER NOT NULL DEFAULT 0 CHECK(afterpay_eligible IN (0,1)),
  expires_at TEXT,
  acceptance_evidence TEXT,
  actor TEXT NOT NULL,
  recorded INTEGER NOT NULL DEFAULT (unixepoch()),
  PRIMARY KEY(id, version)
) STRICT;
CREATE VIEW IF NOT EXISTS e11_agreements_head AS
  SELECT * FROM e11_agreements a
  WHERE version = (SELECT max(version) FROM e11_agreements WHERE id = a.id);

CREATE TABLE IF NOT EXISTS e11_manual_payments (
  id TEXT PRIMARY KEY,
  agreement_id TEXT NOT NULL,
  receipt TEXT,
  method TEXT NOT NULL CHECK(method IN ('cash','external','bank','square_manual')),
  status TEXT NOT NULL CHECK(status IN ('pending','collected','refunded','disputed')),
  amount_cents INTEGER NOT NULL CHECK(amount_cents > 0),
  fee_cents INTEGER NOT NULL DEFAULT 0 CHECK(fee_cents >= 0),
  reference TEXT NOT NULL UNIQUE CHECK(length(reference) BETWEEN 3 AND 120),
  evidence TEXT NOT NULL CHECK(length(evidence) BETWEEN 5 AND 1200),
  actor TEXT NOT NULL REFERENCES finance_access(principal),
  recorded INTEGER NOT NULL DEFAULT (unixepoch())
) STRICT;
CREATE INDEX IF NOT EXISTS e11_manual_payments_agreement ON e11_manual_payments(agreement_id);

CREATE TABLE IF NOT EXISTS e11_ledger_entries (
  id TEXT PRIMARY KEY,
  division TEXT NOT NULL CHECK(division IN ('Audio','Visuals','Web','Systems')),
  project_ref TEXT,
  category TEXT NOT NULL CHECK(category IN ('cash_collected','earned_revenue','tax','refund','direct_cost','obligation','compensation_due','compensation_paid','proposed_allocation')),
  amount_cents INTEGER NOT NULL CHECK(amount_cents > 0),
  reference TEXT NOT NULL UNIQUE CHECK(length(reference) BETWEEN 3 AND 120),
  evidence TEXT NOT NULL CHECK(length(evidence) BETWEEN 5 AND 1200),
  contributor TEXT,
  payout_approved INTEGER NOT NULL DEFAULT 0 CHECK(payout_approved IN (0,1)),
  actor TEXT NOT NULL REFERENCES finance_access(principal),
  recorded INTEGER NOT NULL DEFAULT (unixepoch())
) STRICT;
CREATE INDEX IF NOT EXISTS e11_ledger_division ON e11_ledger_entries(division, category);

CREATE TABLE IF NOT EXISTS e11_notifications (
  id TEXT PRIMARY KEY,
  client_id TEXT REFERENCES e11_clients(id),
  kind TEXT NOT NULL CHECK(kind IN ('booking_confirmation','reminder','quote_expiry','payment_due','delivery_review','reschedule','owner_action')),
  channel TEXT NOT NULL CHECK(channel IN ('email_draft','calendar_draft','owner_queue')),
  dedup_key TEXT NOT NULL UNIQUE CHECK(length(dedup_key) BETWEEN 3 AND 160),
  subject TEXT NOT NULL CHECK(length(subject) BETWEEN 1 AND 200),
  body TEXT NOT NULL CHECK(length(body) BETWEEN 1 AND 3000),
  status TEXT NOT NULL CHECK(status IN ('queued','approved','sent_manual','suppressed_quiet','suppressed_consent','cancelled')),
  scheduled_for TEXT NOT NULL,
  actor TEXT NOT NULL REFERENCES studio_owners(principal),
  recorded INTEGER NOT NULL DEFAULT (unixepoch())
) STRICT;

CREATE TABLE IF NOT EXISTS e11_action_proposals (
  id TEXT PRIMARY KEY,
  kind TEXT NOT NULL CHECK(length(kind) BETWEEN 2 AND 64),
  summary TEXT NOT NULL CHECK(length(summary) BETWEEN 5 AND 500),
  payload_json TEXT NOT NULL CHECK(json_valid(payload_json)),
  authority_required TEXT NOT NULL CHECK(authority_required IN ('owner','finance','reviewer','editor')),
  status TEXT NOT NULL CHECK(status IN ('proposed','approved','dismissed')),
  actor TEXT NOT NULL REFERENCES studio_owners(principal),
  recorded INTEGER NOT NULL DEFAULT (unixepoch())
) STRICT;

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
CREATE TABLE IF NOT EXISTS studio_orders (
 id TEXT PRIMARY KEY,
 access_hash TEXT NOT NULL UNIQUE,
 intent TEXT NOT NULL,
 name TEXT NOT NULL,
 email TEXT NOT NULL,
 notes TEXT NOT NULL,
 snapshot TEXT NOT NULL,
 total INTEGER NOT NULL CHECK(total>=0),
 due INTEGER NOT NULL CHECK(due>=0 AND due<=total),
 booking TEXT UNIQUE REFERENCES e11_bookings(id),
 environment TEXT NOT NULL,
 square_order TEXT UNIQUE,
 checkout TEXT,
 payment TEXT UNIQUE,
 refunded INTEGER NOT NULL DEFAULT 0,
 status TEXT NOT NULL CHECK(status IN ('pending','paid','review','licensed','delivered')),
 delivery TEXT,
 change_request TEXT,
 created INTEGER NOT NULL DEFAULT(unixepoch())
) STRICT;
CREATE TABLE IF NOT EXISTS studio_examples (
 id TEXT PRIMARY KEY, division TEXT NOT NULL, service TEXT NOT NULL, title TEXT NOT NULL, before_path TEXT NOT NULL, after_path TEXT NOT NULL, gain REAL NOT NULL, mix_path TEXT
) STRICT;
CREATE TABLE IF NOT EXISTS store_hours (
 id INTEGER PRIMARY KEY CHECK(id=1),
 days TEXT NOT NULL, notice INTEGER NOT NULL DEFAULT 2 CHECK(notice BETWEEN 0 AND 168), opens INTEGER NOT NULL, closes INTEGER NOT NULL,
 licensed INTEGER NOT NULL CHECK(licensed IN (0,1)),
 actor TEXT NOT NULL, updated INTEGER NOT NULL DEFAULT(unixepoch())
) STRICT;
CREATE TABLE IF NOT EXISTS learner_sessions (
 digest TEXT PRIMARY KEY CHECK(length(digest)=64),
 principal TEXT NOT NULL,
 expires INTEGER NOT NULL
) STRICT;
CREATE INDEX IF NOT EXISTS learner_expiry ON learner_sessions(expires);
CREATE TABLE IF NOT EXISTS learning_progress (
 principal TEXT PRIMARY KEY,
 revision INTEGER NOT NULL DEFAULT 1,
 library TEXT NOT NULL CHECK(json_valid(library)),
 updated INTEGER NOT NULL DEFAULT(unixepoch())
) STRICT;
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
CREATE TABLE IF NOT EXISTS academy_instructors (
 principal TEXT PRIMARY KEY REFERENCES studio_members(principal)
) STRICT;
CREATE TABLE IF NOT EXISTS academy_roster (
 instructor TEXT NOT NULL REFERENCES academy_instructors(principal) ON DELETE CASCADE,
 code TEXT NOT NULL,
 PRIMARY KEY(instructor,code)
) STRICT;
CREATE TABLE IF NOT EXISTS academy_editions (
 id TEXT NOT NULL,
 revision INTEGER NOT NULL,
 author TEXT NOT NULL REFERENCES studio_members(principal),
 state TEXT NOT NULL CHECK(state IN ('Draft','Published','Withdrawn')),
 audience TEXT NOT NULL,
 targets TEXT NOT NULL CHECK(json_valid(targets)),
 lesson TEXT NOT NULL CHECK(json_valid(lesson)),
 created INTEGER NOT NULL DEFAULT(unixepoch()),
 PRIMARY KEY(id,revision)
) STRICT;
CREATE INDEX IF NOT EXISTS academy_author ON academy_editions(author,id,revision);
