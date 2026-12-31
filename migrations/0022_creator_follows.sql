CREATE TABLE creator_follows (
  follower_hash TEXT NOT NULL,
  creator_public_id TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (follower_hash, creator_public_id),
  FOREIGN KEY (creator_public_id) REFERENCES creator_profiles(public_id) ON DELETE CASCADE,
  CHECK (length(follower_hash) = 64)
);

CREATE INDEX idx_creator_follows_follower_created
  ON creator_follows(follower_hash, created_at DESC, creator_public_id DESC);

CREATE INDEX idx_creator_follows_creator_created
  ON creator_follows(creator_public_id, created_at DESC, follower_hash);
