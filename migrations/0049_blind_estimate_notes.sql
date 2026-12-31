-- Optional immutable private reasoning record for a new, genuinely unrevealed bid.
-- No historical notes are inferred. The monotonically increasing counter covers
-- visible evidence, gallery and status changes (including hide followed by restore).
ALTER TABLE posts ADD COLUMN note_context_version INTEGER NOT NULL DEFAULT 0 CHECK(note_context_version>=0);
CREATE TABLE blind_estimate_notes (
  bid_id TEXT PRIMARY KEY NOT NULL REFERENCES bids(id) ON DELETE CASCADE,
  context_version INTEGER NOT NULL CHECK(context_version>=0),
  basis TEXT NOT NULL CHECK(basis IN ('spec','condition','comparables','delivery','limits')),
  low_minor INTEGER NOT NULL CHECK(low_minor>0),
  high_minor INTEGER NOT NULL CHECK(high_minor>=low_minor)
);
CREATE TRIGGER blind_note_immutable BEFORE UPDATE ON blind_estimate_notes BEGIN SELECT RAISE(ABORT,'BLIND_NOTE_IMMUTABLE'); END;
CREATE TRIGGER blind_note_snapshot BEFORE INSERT ON blind_estimate_notes BEGIN
  SELECT CASE WHEN NOT EXISTS(
    SELECT 1 FROM bids mine JOIN posts p ON p.id=mine.post_id
    WHERE mine.id=NEW.bid_id AND p.status='active' AND p.note_context_version=NEW.context_version
      AND mine.amount_minor BETWEEN NEW.low_minor AND NEW.high_minor
      AND NOT EXISTS(SELECT 1 FROM bids other WHERE other.post_id=p.id AND other.id<>mine.id LIMIT 1 OFFSET 4)
  ) THEN RAISE(ABORT,'BLIND_NOTE_CHANGED') END;
END;
CREATE TRIGGER blind_note_post_revision AFTER UPDATE OF title,category,currency,evidence_revision,evidence_description,evidence_context,evidence_limits,image_key,status ON posts
WHEN OLD.title IS NOT NEW.title OR OLD.category IS NOT NEW.category OR OLD.currency IS NOT NEW.currency
 OR OLD.evidence_revision IS NOT NEW.evidence_revision OR OLD.evidence_description IS NOT NEW.evidence_description
 OR OLD.evidence_context IS NOT NEW.evidence_context OR OLD.evidence_limits IS NOT NEW.evidence_limits
 OR OLD.image_key IS NOT NEW.image_key OR OLD.status IS NOT NEW.status
BEGIN UPDATE posts SET note_context_version=note_context_version+1 WHERE id=NEW.id; END;
CREATE TRIGGER blind_note_media_add AFTER INSERT ON post_media BEGIN
 UPDATE posts SET note_context_version=note_context_version+1 WHERE id=NEW.post_id;
END;
CREATE TRIGGER blind_note_media_remove AFTER DELETE ON post_media BEGIN
 UPDATE posts SET note_context_version=note_context_version+1 WHERE id=OLD.post_id;
END;
CREATE TRIGGER blind_note_media_change AFTER UPDATE OF post_id,position,media_key ON post_media
WHEN OLD.post_id IS NOT NEW.post_id OR OLD.position IS NOT NEW.position OR OLD.media_key IS NOT NEW.media_key
BEGIN UPDATE posts SET note_context_version=note_context_version+1 WHERE id IN (OLD.post_id,NEW.post_id); END;
