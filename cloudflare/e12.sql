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
