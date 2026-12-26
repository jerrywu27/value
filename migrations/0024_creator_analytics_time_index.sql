-- Support bounded 14-day creator analytics scans without wrapping indexed columns in date().
CREATE INDEX IF NOT EXISTS idx_post_views_viewed_at_post_id
  ON post_views(viewed_at, post_id);
