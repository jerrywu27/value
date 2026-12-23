-- Durable deletion tombstones coordinate D1 references with R2 object deletion.
-- Tombstones intentionally remain after successful deletion: media keys are immutable UUIDs.
CREATE TABLE media_deletions (
  media_key TEXT PRIMARY KEY,
  owner_hash TEXT NOT NULL,
  requested_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TRIGGER posts_media_deletion_guard_insert
BEFORE INSERT ON posts
WHEN NEW.image_key IS NOT NULL
  AND EXISTS (SELECT 1 FROM media_deletions WHERE media_key = NEW.image_key)
BEGIN
  SELECT RAISE(ABORT, 'MEDIA_DELETING');
END;

CREATE TRIGGER posts_media_deletion_guard_update
BEFORE UPDATE OF image_key ON posts
WHEN NEW.image_key IS NOT NULL
  AND EXISTS (SELECT 1 FROM media_deletions WHERE media_key = NEW.image_key)
BEGIN
  SELECT RAISE(ABORT, 'MEDIA_DELETING');
END;

CREATE TRIGGER post_media_deletion_guard_insert
BEFORE INSERT ON post_media
WHEN EXISTS (SELECT 1 FROM media_deletions WHERE media_key = NEW.media_key)
BEGIN
  SELECT RAISE(ABORT, 'MEDIA_DELETING');
END;

CREATE TRIGGER post_media_deletion_guard_update
BEFORE UPDATE OF media_key ON post_media
WHEN EXISTS (SELECT 1 FROM media_deletions WHERE media_key = NEW.media_key)
BEGIN
  SELECT RAISE(ABORT, 'MEDIA_DELETING');
END;
