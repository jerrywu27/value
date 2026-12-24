-- Snapshot the current public progress on save. Existing bookmarks keep their
-- original save dates and start from the current baseline (no invented alerts).
ALTER TABLE saved_posts ADD COLUMN watch_progress INTEGER NOT NULL DEFAULT 0 CHECK(watch_progress BETWEEN 0 AND 5);
ALTER TABLE saved_posts ADD COLUMN watch_revision TEXT;
ALTER TABLE saved_posts ADD COLUMN watch_generation TEXT;
UPDATE saved_posts SET
  watch_progress=(SELECT COUNT(*) FROM (SELECT 1 FROM bids b WHERE b.post_id=saved_posts.post_id LIMIT 5)),
  watch_revision=(SELECT evidence_revision FROM posts p WHERE p.id=saved_posts.post_id),
  watch_generation=lower(hex(randomblob(16)));
CREATE TRIGGER saved_watch_initialize AFTER INSERT ON saved_posts BEGIN
  UPDATE saved_posts SET
    watch_progress=(SELECT COUNT(*) FROM (SELECT 1 FROM bids b WHERE b.post_id=NEW.post_id LIMIT 5)),
    watch_revision=(SELECT evidence_revision FROM posts p WHERE p.id=NEW.post_id),
    watch_generation=lower(hex(randomblob(16)))
  WHERE owner_hash=NEW.owner_hash AND post_id=NEW.post_id;
END;
-- Serialize the cap at the database boundary, not a racy client pre-check.
CREATE TRIGGER saved_watch_cap BEFORE INSERT ON saved_posts
WHEN NOT EXISTS(SELECT 1 FROM saved_posts s WHERE s.owner_hash=NEW.owner_hash AND s.post_id=NEW.post_id)
  AND (SELECT COUNT(*) FROM saved_posts s WHERE s.owner_hash=NEW.owner_hash)>=30
BEGIN
  SELECT RAISE(ABORT,'SAVED_POST_LIMIT');
END;
