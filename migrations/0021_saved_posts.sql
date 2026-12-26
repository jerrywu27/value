CREATE TABLE IF NOT EXISTS saved_posts (
  owner_hash TEXT NOT NULL,
  post_id TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (owner_hash, post_id),
  FOREIGN KEY (post_id) REFERENCES posts(id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS idx_saved_posts_owner_created
  ON saved_posts(owner_hash, created_at DESC, post_id DESC);
CREATE INDEX IF NOT EXISTS idx_saved_posts_post
  ON saved_posts(post_id);
