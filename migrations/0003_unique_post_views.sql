CREATE TABLE IF NOT EXISTS post_views (
  post_id TEXT NOT NULL,
  viewer_id TEXT NOT NULL,
  viewed_at INTEGER NOT NULL,
  PRIMARY KEY (post_id, viewer_id)
);

CREATE INDEX IF NOT EXISTS idx_post_views_post_id
ON post_views (post_id);
