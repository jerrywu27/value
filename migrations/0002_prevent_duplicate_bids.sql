ALTER TABLE bids ADD COLUMN voter_id TEXT;

CREATE UNIQUE INDEX IF NOT EXISTS idx_bids_post_voter
ON bids (post_id, voter_id);
