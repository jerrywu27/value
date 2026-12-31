-- The initial status CHECK permits active/hidden/deleted, not 'closed'.
-- Keep the physical status non-public and distinguish owner pauses from moderation
-- without rebuilding posts (which has multiple ON DELETE CASCADE children).
ALTER TABLE posts ADD COLUMN creator_paused INTEGER NOT NULL DEFAULT 0
  CHECK (creator_paused IN (0, 1) AND (creator_paused = 0 OR status = 'hidden'));
