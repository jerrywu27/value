-- Keep active-post pagination deterministic when multiple posts share a timestamp.
-- The id tie-breaker matches the Worker query's stable ordering.
CREATE INDEX IF NOT EXISTS idx_posts_status_created_id
  ON posts(status, created_at DESC, id DESC);
