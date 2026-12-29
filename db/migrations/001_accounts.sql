CREATE TABLE users (
 id TEXT PRIMARY KEY NOT NULL,
 email TEXT NOT NULL COLLATE NOCASE UNIQUE CHECK(length(email) BETWEEN 3 AND 254),
 verified_at INTEGER,
 display_name TEXT NOT NULL DEFAULT '' CHECK(length(display_name)<=60),
 created_at INTEGER NOT NULL,
 updated_at INTEGER NOT NULL
);
-- Local credentials are optional. A Google-only profile has no password row.
CREATE TABLE credentials (
 user_id TEXT PRIMARY KEY NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 password_hash TEXT NOT NULL,
 recovery_digest BLOB NOT NULL UNIQUE,
 changed_at INTEGER NOT NULL
);
CREATE TABLE identities (
 provider TEXT NOT NULL CHECK(provider IN ('google')),
 subject TEXT NOT NULL,
 user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 linked_at INTEGER NOT NULL,
 PRIMARY KEY (provider,subject),
 UNIQUE(user_id,provider)
);
CREATE TABLE sessions (
 digest BLOB PRIMARY KEY NOT NULL,
 user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 created_at INTEGER NOT NULL,
 expires_at INTEGER NOT NULL CHECK(expires_at>created_at)
);
CREATE INDEX session_owner ON sessions(user_id);
CREATE INDEX session_expiry ON sessions(expires_at);
CREATE TABLE email_challenges (
 digest BLOB PRIMARY KEY NOT NULL,
 user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 purpose TEXT NOT NULL CHECK(purpose IN ('verify','reset')),
 expires_at INTEGER NOT NULL,
 UNIQUE(user_id,purpose)
);
CREATE TABLE agreements (
 user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 document TEXT NOT NULL,
 version TEXT NOT NULL,
 accepted_at INTEGER NOT NULL,
 PRIMARY KEY(user_id,document,version)
);
