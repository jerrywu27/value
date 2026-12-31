-- Public-facing creator profile metadata, isolated from anonymous ownership credentials.
CREATE TABLE IF NOT EXISTS creator_profiles (
 owner_hash TEXT PRIMARY KEY NOT NULL,
 public_id TEXT NOT NULL UNIQUE,
 display_name TEXT NOT NULL CHECK (length(display_name) BETWEEN 1 AND 30),
 bio TEXT NOT NULL DEFAULT '' CHECK (length(bio) <= 160),
 is_public INTEGER NOT NULL DEFAULT 0 CHECK (is_public IN (0,1)),
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_creator_profiles_public ON creator_profiles(public_id,is_public);
