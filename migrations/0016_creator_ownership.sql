-- Anonymous creator ownership. Store only a one-way digest of the HttpOnly device token.
-- Existing posts remain unclaimed; ownership cannot be inferred retroactively.
ALTER TABLE posts ADD COLUMN owner_hash TEXT;
CREATE INDEX IF NOT EXISTS idx_posts_owner_created
  ON posts(owner_hash, created_at DESC, id DESC);
