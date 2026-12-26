-- Let followers pause one creator's updates without unfollowing them.
ALTER TABLE creator_follows ADD COLUMN muted_at TEXT;
