-- Record every privileged moderation decision without storing the admin secret.
CREATE TABLE IF NOT EXISTS admin_audit_log (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  report_id TEXT NOT NULL,
  post_id TEXT NOT NULL,
  action TEXT NOT NULL CHECK (action IN ('reviewed', 'dismissed', 'actioned')),
  post_hidden INTEGER NOT NULL DEFAULT 0 CHECK (post_hidden IN (0, 1)),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_admin_audit_created
  ON admin_audit_log(created_at DESC);
