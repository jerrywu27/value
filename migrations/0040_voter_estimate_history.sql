-- A reveal belongs to the existing anonymous bid, never the creator account.
-- NULL means the voter has not explicitly acknowledged this result.
ALTER TABLE bids ADD COLUMN reveal_seen_at TEXT;

CREATE INDEX idx_bids_voter_history
  ON bids(voter_id, created_at DESC, post_id DESC);
