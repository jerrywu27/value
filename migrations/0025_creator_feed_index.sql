-- Accelerate followed-creator feeds by filtering each creator's active posts
-- before applying the stable newest-first ordering.
CREATE INDEX IF NOT EXISTS idx_posts_owner_status_created_id
  ON posts(owner_hash, status, created_at DESC, id DESC);
