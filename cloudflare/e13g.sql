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
