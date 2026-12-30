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
-- E11 production completion: apply before deploying checkout code.
-- A row is the immutable price/terms and provider binding for ONE booking.
CREATE TABLE IF NOT EXISTS e11_paid_checkouts (
  booking_id TEXT PRIMARY KEY REFERENCES e11_bookings(id),
  environment TEXT NOT NULL CHECK(environment IN ('production','sandbox')),
  merchant TEXT NOT NULL,
  location TEXT NOT NULL,
  return_origin TEXT NOT NULL,
  schedule TEXT NOT NULL CHECK(schedule IN ('deposit_50','full_100')),
  total_cents INTEGER NOT NULL CHECK(total_cents > 0),
  due_cents INTEGER NOT NULL CHECK(due_cents > 0 AND due_cents <= total_cents),
  terms TEXT NOT NULL CHECK(length(terms) BETWEEN 10 AND 2000),
  notes TEXT NOT NULL DEFAULT '' CHECK(length(notes) <= 1400),
  state TEXT NOT NULL CHECK(state IN ('creating','open','closing','confirmed','cancelled','review')),
  link_id TEXT UNIQUE,
  order_id TEXT UNIQUE,
  checkout_url TEXT,
  payment_id TEXT UNIQUE,
  refunded_cents INTEGER NOT NULL DEFAULT 0 CHECK(refunded_cents >= 0 AND refunded_cents <= due_cents),
  created INTEGER NOT NULL DEFAULT (unixepoch()),
  updated INTEGER NOT NULL DEFAULT (unixepoch())
) STRICT;
