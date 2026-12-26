-- Extend the private creator inbox with the one-time valuation reveal event.
-- Rebuild is required because SQLite CHECK constraints cannot be altered in place.
CREATE TABLE creator_notifications_new (
  id TEXT PRIMARY KEY,
  owner_hash TEXT NOT NULL CHECK (length(owner_hash) = 64),
  type TEXT NOT NULL CHECK (type IN ('new_comment', 'new_follower', 'new_reveal')),
  post_id TEXT REFERENCES posts(id) ON DELETE CASCADE,
  comment_id TEXT REFERENCES post_comments(id) ON DELETE CASCADE,
  message TEXT NOT NULL CHECK (length(message) BETWEEN 1 AND 160),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  read_at TEXT,
  CHECK (
    (type = 'new_comment' AND post_id IS NOT NULL AND comment_id IS NOT NULL) OR
    (type = 'new_follower' AND post_id IS NULL AND comment_id IS NULL) OR
    (type = 'new_reveal' AND post_id IS NOT NULL AND comment_id IS NULL)
  )
);

INSERT INTO creator_notifications_new
  (id, owner_hash, type, post_id, comment_id, message, created_at, read_at)
SELECT id, owner_hash, type, post_id, comment_id, message, created_at, read_at
FROM creator_notifications;

DROP TABLE creator_notifications;
ALTER TABLE creator_notifications_new RENAME TO creator_notifications;

CREATE INDEX idx_creator_notifications_owner_created
  ON creator_notifications(owner_hash, created_at DESC, id DESC);

CREATE INDEX idx_creator_notifications_owner_unread
  ON creator_notifications(owner_hash, read_at, created_at DESC, id DESC);
