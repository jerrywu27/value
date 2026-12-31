-- There are two independent readers per row. The parent author receives the
-- guest reply. The author of this row receives the creator's editable response.
-- Version 1 also covers replies posted before this migration.
ALTER TABLE post_comments ADD COLUMN creator_reply_version INTEGER NOT NULL DEFAULT 1;
ALTER TABLE post_comments ADD COLUMN creator_read_version INTEGER NOT NULL DEFAULT 0;
ALTER TABLE post_comments ADD COLUMN parent_read_at TEXT;

CREATE INDEX idx_comments_by_participant
  ON post_comments(author_hash, status, created_at DESC, id DESC);

-- Only a recorded creator hide can be undone by a creator. Legacy 'hidden'
-- rows do not record whether it was the visitor, moderator or creator.
ALTER TABLE post_comments ADD COLUMN creator_hidden INTEGER NOT NULL DEFAULT 0
  CHECK (creator_hidden IN (0,1) AND (creator_hidden = 0 OR status = 'hidden'));

-- This also covers a visitor withdrawing a root or platform moderation.
-- Do not resolve unrelated replies or any other type of notification.
CREATE TRIGGER comment_hide_resolve_notices
AFTER UPDATE OF status ON post_comments
WHEN NEW.status='hidden' AND OLD.status='visible'
BEGIN
  UPDATE creator_notifications SET read_at = CURRENT_TIMESTAMP
    WHERE owner_hash = (SELECT owner_hash FROM posts WHERE id=NEW.post_id)
      AND type='new_comment' AND post_id=NEW.post_id AND read_at IS NULL
      AND (comment_id=NEW.id OR comment_id IN (
        SELECT id FROM post_comments WHERE parent_id=NEW.id AND post_id=NEW.post_id
      ));
END;
