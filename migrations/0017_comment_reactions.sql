-- Anonymous, reversible "helpful" reactions for visible discussion comments.
-- Only a SHA-256 digest of the existing voter cookie is stored; raw browser
-- credentials never enter the database.
CREATE TABLE IF NOT EXISTS comment_reactions (
  comment_id TEXT NOT NULL REFERENCES post_comments(id) ON DELETE CASCADE,
  voter_hash TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (comment_id, voter_hash)
);

CREATE INDEX IF NOT EXISTS idx_comment_reactions_voter
  ON comment_reactions(voter_hash, comment_id);
