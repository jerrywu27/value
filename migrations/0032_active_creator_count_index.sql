-- Keep creator activity counts used by discovery exploration compact.
-- Only active, owned posts participate in public creator exploration scoring.
CREATE INDEX IF NOT EXISTS idx_posts_active_owner_hash
  ON posts(owner_hash)
  WHERE status = 'active' AND owner_hash IS NOT NULL;
