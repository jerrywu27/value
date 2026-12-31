-- Restore deterministic notification ordering after the creator inbox table rebuild.
-- This forward migration also repairs databases where migration 0030 was already applied.
DROP INDEX IF EXISTS idx_creator_notifications_owner_unread;
CREATE INDEX idx_creator_notifications_owner_unread
  ON creator_notifications(owner_hash, read_at, created_at DESC, id DESC);
