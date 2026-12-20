-- A post can have up to six ordered media assets. Keep the legacy image_key
-- column as the cover pointer for older clients and backfill it into the gallery.
CREATE TABLE post_media (
  media_key TEXT PRIMARY KEY,
  post_id TEXT NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
  position INTEGER NOT NULL CHECK (position BETWEEN 0 AND 5),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE (post_id, position)
);

CREATE INDEX idx_post_media_post_position ON post_media(post_id, position);

INSERT OR IGNORE INTO post_media (media_key, post_id, position)
SELECT image_key, id, 0 FROM posts WHERE image_key IS NOT NULL AND image_key <> '';

CREATE TRIGGER post_media_limit_insert
BEFORE INSERT ON post_media
WHEN (SELECT COUNT(*) FROM post_media WHERE post_id = NEW.post_id) >= 6
BEGIN
  SELECT RAISE(ABORT, 'POST_MEDIA_LIMIT');
END;
