CREATE TABLE IF NOT EXISTS auth (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  salt TEXT NOT NULL DEFAULT '',
  hash TEXT NOT NULL DEFAULT '',
  version INTEGER NOT NULL DEFAULT 1
);

INSERT OR IGNORE INTO auth (id, salt, hash, version) VALUES (1, '', '', 1);

CREATE TABLE IF NOT EXISTS settings (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  data TEXT NOT NULL DEFAULT '{}'
);

INSERT OR IGNORE INTO settings (id, data) VALUES (1, '{}');
