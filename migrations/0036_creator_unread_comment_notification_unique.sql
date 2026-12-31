-- Keep one unread new-comment notification per creator and post.
-- Remove any historical duplicates before adding the concurrency-safe constraint.
DELETE FROM creator_notifications
WHERE type = 'new_comment'
  AND read_at IS NULL
  AND post_id IS NOT NULL
  AND id NOT IN (
    SELECT MIN(id)
    FROM creator_notifications
    WHERE type = 'new_comment'
      AND read_at IS NULL
      AND post_id IS NOT NULL
    GROUP BY owner_hash, post_id
  );

CREATE UNIQUE INDEX IF NOT EXISTS idx_creator_notifications_unread_comment_post
  ON creator_notifications(owner_hash, post_id)
  WHERE type = 'new_comment'
    AND read_at IS NULL
    AND post_id IS NOT NULL;
