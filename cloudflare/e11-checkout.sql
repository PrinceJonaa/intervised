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
