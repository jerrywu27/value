-- Market intelligence queries filter active posts by currency/category and scan recent bid buckets.
CREATE INDEX IF NOT EXISTS idx_posts_market_scope
  ON posts(status, currency, created_at, category, id);

CREATE INDEX IF NOT EXISTS idx_bids_market_time_post_amount
  ON bids(created_at, post_id, amount_minor);
