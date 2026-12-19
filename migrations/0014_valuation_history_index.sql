-- Supports bounded per-post time-series aggregation without scanning unrelated bids.
CREATE INDEX IF NOT EXISTS idx_bids_post_created_amount_minor
  ON bids(post_id, created_at, amount_minor);
