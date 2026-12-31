-- A creator receives at most one reveal notification per post.
-- The partial unique index makes concurrent threshold checks idempotent.
CREATE UNIQUE INDEX idx_creator_notifications_reveal_once
  ON creator_notifications(post_id)
  WHERE type = 'new_reveal' AND post_id IS NOT NULL;
