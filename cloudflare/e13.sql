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
