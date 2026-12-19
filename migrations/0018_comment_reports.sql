-- Separate moderation queue for user reports about discussion comments.
-- Reporter identity is represented only by a one-way digest.
CREATE TABLE IF NOT EXISTS comment_reports (
  id TEXT PRIMARY KEY NOT NULL,
  comment_id TEXT NOT NULL,
  post_id TEXT NOT NULL,
  reporter_hash TEXT NOT NULL,
  reason TEXT NOT NULL CHECK (reason IN ('色情低俗', '欺诈诈骗', '违法违规', '骚扰辱骂', '虚假信息', '其他')),
  details TEXT CHECK (details IS NULL OR length(details) <= 300),
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'reviewed', 'dismissed', 'actioned')),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (comment_id) REFERENCES post_comments(id) ON DELETE CASCADE,
  FOREIGN KEY (post_id) REFERENCES posts(id) ON DELETE CASCADE,
  UNIQUE (comment_id, reporter_hash)
);
CREATE INDEX IF NOT EXISTS idx_comment_reports_status_created
  ON comment_reports(status, created_at, id);
