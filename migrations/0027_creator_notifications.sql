-- Private creator inbox for new comments and new public-profile followers.
CREATE TABLE creator_notifications (
  id TEXT PRIMARY KEY,
  owner_hash TEXT NOT NULL CHECK (length(owner_hash) = 64),
  type TEXT NOT NULL CHECK (type IN ('new_comment', 'new_follower')),
  post_id TEXT REFERENCES posts(id) ON DELETE CASCADE,
  comment_id TEXT REFERENCES post_comments(id) ON DELETE CASCADE,
  message TEXT NOT NULL CHECK (length(message) BETWEEN 1 AND 160),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  read_at TEXT,
  CHECK (
    (type = 'new_comment' AND post_id IS NOT NULL AND comment_id IS NOT NULL) OR
    (type = 'new_follower' AND post_id IS NULL AND comment_id IS NULL)
  )
);

CREATE INDEX idx_creator_notifications_owner_created
  ON creator_notifications(owner_hash, created_at DESC, id DESC);

CREATE INDEX idx_creator_notifications_owner_unread
  ON creator_notifications(owner_hash, read_at, created_at DESC);
