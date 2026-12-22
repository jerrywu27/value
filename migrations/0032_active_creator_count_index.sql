-- Keep creator activity counts used by discovery exploration compact.
-- The leading status key plus owner key supports active-only grouped counts.
CREATE INDEX IF NOT EXISTS idx_posts_active_owner_hash
  ON posts(status, owner_hash)
  WHERE status = 'active' AND owner_hash IS NOT NULL;
