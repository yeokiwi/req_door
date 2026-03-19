-- Doorstop Web SQLite Schema

CREATE TABLE IF NOT EXISTS baselines (
    id          TEXT PRIMARY KEY,
    name        TEXT NOT NULL,
    description TEXT,
    created_at  DATETIME DEFAULT CURRENT_TIMESTAMP,
    created_by  TEXT NOT NULL,
    git_commit  TEXT,
    item_count  INTEGER DEFAULT 0
);

CREATE TABLE IF NOT EXISTS baseline_items (
    id              INTEGER PRIMARY KEY AUTOINCREMENT,
    baseline_id     TEXT NOT NULL REFERENCES baselines(id) ON DELETE CASCADE,
    uid             TEXT NOT NULL,
    prefix          TEXT NOT NULL,
    level           TEXT,
    header          TEXT,
    text            TEXT,
    active          BOOLEAN DEFAULT 1,
    derived         BOOLEAN DEFAULT 0,
    normative       BOOLEAN DEFAULT 1,
    reviewed        TEXT,
    ref             TEXT,
    links_json      TEXT,
    extended_json   TEXT,
    yaml_snapshot   TEXT,
    UNIQUE(baseline_id, uid)
);

CREATE TABLE IF NOT EXISTS baseline_links (
    id              INTEGER PRIMARY KEY AUTOINCREMENT,
    baseline_id     TEXT NOT NULL REFERENCES baselines(id) ON DELETE CASCADE,
    child_uid       TEXT NOT NULL,
    parent_uid      TEXT NOT NULL,
    stamp           TEXT,
    UNIQUE(baseline_id, child_uid, parent_uid)
);

-- Full-text search index (rebuilt on demand)
CREATE VIRTUAL TABLE IF NOT EXISTS items_fts USING fts5(
    uid,
    prefix,
    header,
    text,
    extended_text
);

CREATE TABLE IF NOT EXISTS users (
    id            INTEGER PRIMARY KEY AUTOINCREMENT,
    username      TEXT UNIQUE NOT NULL,
    password_hash TEXT,
    display_name  TEXT,
    email         TEXT,
    role          TEXT DEFAULT 'editor',
    created_at    DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS audit_log (
    id           INTEGER PRIMARY KEY AUTOINCREMENT,
    timestamp    DATETIME DEFAULT CURRENT_TIMESTAMP,
    user_id      INTEGER REFERENCES users(id),
    username     TEXT,
    action       TEXT NOT NULL,
    item_uid     TEXT,
    details_json TEXT
);

CREATE TABLE IF NOT EXISTS sessions (
    sid    TEXT PRIMARY KEY,
    sess   TEXT NOT NULL,
    expire DATETIME NOT NULL
);

CREATE INDEX IF NOT EXISTS sessions_expire_idx ON sessions(expire);
