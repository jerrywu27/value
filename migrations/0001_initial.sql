PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS posts (
  id TEXT PRIMARY KEY NOT NULL,
  title TEXT NOT NULL CHECK (length(title) BETWEEN 1 AND 60),
  ask INTEGER NOT NULL CHECK (ask BETWEEN 1 AND 10000000),
  category TEXT NOT NULL CHECK (
    category IN ('闲置好物', '技能服务', '奇怪需求')
  ),
  views INTEGER NOT NULL DEFAULT 0 CHECK (views >= 0),
  votes INTEGER NOT NULL DEFAULT 0 CHECK (votes >= 0),
  status TEXT NOT NULL DEFAULT 'active' CHECK (
    status IN ('active', 'hidden', 'deleted')
  ),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS bids (
  id TEXT PRIMARY KEY NOT NULL,
  post_id TEXT NOT NULL,
  visitor_id TEXT NOT NULL,
  amount INTEGER NOT NULL CHECK (amount BETWEEN 1 AND 10000000),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,

  FOREIGN KEY (post_id)
    REFERENCES posts(id)
    ON DELETE CASCADE,

  UNIQUE (post_id, visitor_id)
);

CREATE TABLE IF NOT EXISTS post_views (
  post_id TEXT NOT NULL,
  visitor_id TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,

  PRIMARY KEY (post_id, visitor_id),

  FOREIGN KEY (post_id)
    REFERENCES posts(id)
    ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_posts_created_at
  ON posts(created_at DESC);

CREATE INDEX IF NOT EXISTS idx_posts_category
  ON posts(category);

CREATE INDEX IF NOT EXISTS idx_posts_status_created_at
  ON posts(status, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_bids_post_id
  ON bids(post_id);

CREATE INDEX IF NOT EXISTS idx_bids_post_created_at
  ON bids(post_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_post_views_post_id
  ON post_views(post_id);
