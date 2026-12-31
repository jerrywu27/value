-- Public topic discovery starts from a bounded recent visible-comment pool.
-- Partial index; no new user data, no rewriting existing comments.
CREATE INDEX idx_topic_visible_recent
  ON post_comments(created_at DESC, id DESC, post_id)
  WHERE status = 'visible';
