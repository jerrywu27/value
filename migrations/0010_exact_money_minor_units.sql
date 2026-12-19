-- Exact money storage: *_minor columns are the source of truth.
-- Legacy INTEGER columns remain populated for compatibility with old readers.
ALTER TABLE posts
  ADD COLUMN ask_minor INTEGER
  CHECK (ask_minor BETWEEN 1 AND 1000000000);

ALTER TABLE bids
  ADD COLUMN amount_minor INTEGER
  CHECK (amount_minor BETWEEN 1 AND 1000000000);

UPDATE posts
SET ask_minor = ask * CASE WHEN currency = 'JPY' THEN 1 ELSE 100 END;

UPDATE bids
SET amount_minor = amount * CASE
  WHEN (SELECT currency FROM posts WHERE posts.id = bids.post_id) = 'JPY' THEN 1
  ELSE 100
END;

CREATE INDEX IF NOT EXISTS idx_bids_post_amount_minor
  ON bids(post_id, amount_minor);
