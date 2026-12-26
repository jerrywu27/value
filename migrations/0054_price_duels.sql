-- One optional, private practice comparison. Never references voter/owner identity.
CREATE TABLE practice_duels (
 id TEXT PRIMARY KEY NOT NULL CHECK(length(id)=32),
 post_id TEXT NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
 context_version INTEGER NOT NULL CHECK(context_version>=0),
 reference_minor INTEGER NOT NULL CHECK(reference_minor>0),
 reference_count INTEGER NOT NULL CHECK(reference_count>=5),
 host_hash TEXT NOT NULL CHECK(length(host_hash)=64),
 host_score INTEGER NOT NULL CHECK(host_score>=0),
 guest_hash TEXT CHECK(guest_hash IS NULL OR length(guest_hash)=64),
 guest_score INTEGER CHECK(guest_score IS NULL OR guest_score>=0),
 expires_at INTEGER NOT NULL,
 CHECK((guest_hash IS NULL)=(guest_score IS NULL))
);
CREATE INDEX practice_duels_expiry ON practice_duels(expires_at,id);
CREATE INDEX practice_duels_scope ON practice_duels(post_id,context_version,expires_at);
-- Guest slot is append-only; no rewrite, no reassignment, no score changes.
CREATE TRIGGER practice_duels_no_rewrite BEFORE UPDATE ON practice_duels
WHEN OLD.id IS NOT NEW.id OR OLD.post_id IS NOT NEW.post_id OR OLD.context_version IS NOT NEW.context_version
 OR OLD.reference_minor IS NOT NEW.reference_minor OR OLD.reference_count IS NOT NEW.reference_count
 OR OLD.host_hash IS NOT NEW.host_hash OR OLD.host_score IS NOT NEW.host_score OR OLD.expires_at IS NOT NEW.expires_at
 OR (OLD.guest_hash IS NOT NULL AND (OLD.guest_hash IS NOT NEW.guest_hash OR OLD.guest_score IS NOT NEW.guest_score))
BEGIN SELECT RAISE(ABORT,'DUEL_LOCKED'); END;
