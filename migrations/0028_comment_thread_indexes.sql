-- Match the public discussion thread cursor and per-root reply lookups.
-- The partial root index stays compact by excluding replies entirely.
CREATE INDEX IF NOT EXISTS idx_post_comments_root_cursor
  ON post_comments(post_id, status, parent_id, created_at DESC, id DESC)
  WHERE parent_id IS NULL;

CREATE INDEX IF NOT EXISTS idx_post_comments_thread_lookup
  ON post_comments(post_id, parent_id, status, created_at, id);
