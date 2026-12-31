-- Cover the two most common exact-match discovery filters while preserving newest-first pagination.
CREATE INDEX IF NOT EXISTS idx_posts_status_category_created_id
  ON posts(status, category, created_at DESC, id DESC);

CREATE INDEX IF NOT EXISTS idx_posts_status_currency_created_id
  ON posts(status, currency, created_at DESC, id DESC);
