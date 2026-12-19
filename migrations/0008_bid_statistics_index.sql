-- Cover per-post ordered bid statistics without sorting each post's bids.
CREATE INDEX IF NOT EXISTS idx_bids_post_amount
  ON bids(post_id, amount);
