-- Stable owner_hash continues to scope existing private and public creator data.
-- This is an optional anonymous credential upgrade, not a real-name account.
-- No bearer credential is stored in plaintext; a completed upgrade is permanent.
CREATE TABLE owner_credentials (
  owner_hash TEXT PRIMARY KEY NOT NULL CHECK(length(owner_hash)=64 AND owner_hash NOT GLOB '*[^0-9a-f]*'),
  session_hash TEXT NOT NULL UNIQUE CHECK(length(session_hash)=64 AND session_hash NOT GLOB '*[^0-9a-f]*'),
  recovery_hash TEXT NOT NULL UNIQUE CHECK(length(recovery_hash)=64 AND recovery_hash NOT GLOB '*[^0-9a-f]*'),
  session_expires_at INTEGER NOT NULL CHECK(session_expires_at>=0),
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE recovery_candidates (
  key_hash TEXT PRIMARY KEY NOT NULL CHECK(length(key_hash)=64 AND key_hash NOT GLOB '*[^0-9a-f]*'),
  expires_at INTEGER NOT NULL CHECK(expires_at>=0)
);
CREATE INDEX recovery_candidates_expiration ON recovery_candidates(expires_at);
-- Every activated replacement is consumed atomically with the credential write.
CREATE TRIGGER owner_credential_consume_insert AFTER INSERT ON owner_credentials
BEGIN DELETE FROM recovery_candidates WHERE key_hash=NEW.recovery_hash; END;
CREATE TRIGGER owner_credential_consume_update AFTER UPDATE OF recovery_hash ON owner_credentials
BEGIN DELETE FROM recovery_candidates WHERE key_hash=NEW.recovery_hash; END;
