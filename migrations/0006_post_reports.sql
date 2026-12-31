-- User reports are private moderation queue entries; reporter identity is stored only as a one-way hash.
CREATE TABLE IF NOT EXISTS post_reports (
  id TEXT PRIMARY KEY NOT NULL,
  post_id TEXT NOT NULL,
  reporter_hash TEXT NOT NULL,
  reason TEXT NOT NULL CHECK (reason IN ('色情低俗', '欺诈诈骗', '违法违规', '骚扰辱骂', '虚假信息', '其他')),
  details TEXT CHECK (details IS NULL OR length(details) <= 300),
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'reviewed', 'dismissed', 'actioned')),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (post_id) REFERENCES posts(id) ON DELETE CASCADE,
  UNIQUE (post_id, reporter_hash)
);

CREATE INDEX IF NOT EXISTS idx_post_reports_status_created
  ON post_reports(status, created_at DESC);
