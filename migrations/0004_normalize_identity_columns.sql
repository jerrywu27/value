-- Normalize the original visitor-based schema to the API's canonical columns.
-- Existing anonymous identifiers are preserved during the rebuild.

CREATE TABLE bids_new (
  id TEXT PRIMARY KEY NOT NULL,
  post_id TEXT NOT NULL,
  voter_id TEXT NOT NULL,
  amount INTEGER NOT NULL CHECK (amount BETWEEN 1 AND 10000000),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (post_id) REFERENCES posts(id) ON DELETE CASCADE,
  UNIQUE (post_id, voter_id)
);

INSERT INTO bids_new (id, post_id, voter_id, amount, created_at)
SELECT id, post_id, COALESCE(voter_id, visitor_id), amount, created_at
FROM bids;

DROP TABLE bids;
ALTER TABLE bids_new RENAME TO bids;

CREATE INDEX idx_bids_post_id ON bids(post_id);
CREATE INDEX idx_bids_post_created_at ON bids(post_id, created_at DESC);

CREATE TABLE post_views_new (
  post_id TEXT NOT NULL,
  viewer_id TEXT NOT NULL,
  viewed_at INTEGER NOT NULL,
  PRIMARY KEY (post_id, viewer_id),
  FOREIGN KEY (post_id) REFERENCES posts(id) ON DELETE CASCADE
);

INSERT OR IGNORE INTO post_views_new (post_id, viewer_id, viewed_at)
SELECT post_id, visitor_id, CAST(strftime('%s', created_at) AS INTEGER) * 1000
FROM post_views;

DROP TABLE post_views;
ALTER TABLE post_views_new RENAME TO post_views;

CREATE INDEX idx_post_views_post_id ON post_views(post_id);
