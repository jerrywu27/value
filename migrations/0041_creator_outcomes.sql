-- A creator's retrospective, not a verified transaction or a market quote.
CREATE TABLE creator_outcomes (
  post_id TEXT PRIMARY KEY NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
  kind TEXT NOT NULL CHECK (kind IN ('sold','not_sold')),
  amount_minor INTEGER,
  shared INTEGER NOT NULL DEFAULT 0 CHECK (shared IN (0,1)),
  sample_count INTEGER NOT NULL CHECK (sample_count >= 0),
  snapshot_minor INTEGER,
  revision TEXT NOT NULL,
  recorded_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CHECK ((kind='sold' AND amount_minor IS NOT NULL AND amount_minor BETWEEN 1 AND 1000000000)
      OR (kind='not_sold' AND amount_minor IS NULL)),
  CHECK ((sample_count < 5 AND snapshot_minor IS NULL)
      OR (sample_count >= 5 AND snapshot_minor IS NOT NULL AND snapshot_minor > 0))
);
CREATE INDEX creator_outcomes_recorded ON creator_outcomes(recorded_at DESC, post_id DESC);
-- Pausing, hiding and deleting a post revoke disclosure. Restoring the post
-- never republishes a private outcome without a fresh, explicit opt-in.
CREATE TRIGGER creator_outcomes_revoke_after_hide AFTER UPDATE OF status ON posts
WHEN NEW.status <> 'active' AND OLD.status = 'active'
BEGIN
  UPDATE creator_outcomes SET shared=0, revision=lower(hex(randomblob(16)))
    WHERE post_id=NEW.id AND shared=1;
END;
