-- Allow one creator-owned R2 asset to be attached to multiple posts.
-- Preserve all existing post_media rows and per-post ordering constraints.
ALTER TABLE post_media RENAME TO post_media_legacy;

CREATE TABLE post_media (
  media_key TEXT NOT NULL,
  post_id TEXT NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
  position INTEGER NOT NULL CHECK (position BETWEEN 0 AND 5),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (media_key, post_id),
  UNIQUE (post_id, position)
);

INSERT INTO post_media (media_key, post_id, position, created_at)
SELECT media_key, post_id, position, created_at
FROM post_media_legacy;

DROP TABLE post_media_legacy;

CREATE INDEX idx_post_media_post_position ON post_media(post_id, position);

CREATE TRIGGER post_media_limit_insert
BEFORE INSERT ON post_media
WHEN (SELECT COUNT(*) FROM post_media WHERE post_id = NEW.post_id) >= 6
BEGIN
  SELECT RAISE(ABORT, 'POST_MEDIA_LIMIT');
END;
