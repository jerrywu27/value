-- Keep public creator discovery from scanning every active post first.
-- The partial index contains only profiles that opted into public visibility.
CREATE INDEX IF NOT EXISTS idx_creator_profiles_public_owner
  ON creator_profiles(owner_hash)
  WHERE is_public = 1;
