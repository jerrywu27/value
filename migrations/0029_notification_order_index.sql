-- Match the notification inbox's stable newest-first ordering, including timestamp ties.
DROP INDEX IF EXISTS idx_creator_notifications_owner_unread;
CREATE INDEX idx_creator_notifications_owner_unread
  ON creator_notifications(owner_hash, read_at, created_at DESC, id DESC);
