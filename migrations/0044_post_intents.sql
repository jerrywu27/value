-- Opt-in, non-binding expressions of interest. No payments, orders, personal
-- contact fields or public lead counts. A closure revokes outstanding interest.
ALTER TABLE posts ADD COLUMN intake_open INTEGER NOT NULL DEFAULT 0 CHECK(intake_open IN (0,1));
ALTER TABLE posts ADD COLUMN intake_revision TEXT;
CREATE TABLE post_intents (
  id TEXT PRIMARY KEY NOT NULL,
  post_id TEXT NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
  visitor_hash TEXT NOT NULL,
  kind TEXT NOT NULL CHECK(kind IN ('ready','exploring')),
  state TEXT NOT NULL CHECK(state IN ('pending','acknowledged','declined','closed')),
  revision TEXT NOT NULL,
  seen_revision TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(post_id,visitor_hash)
);
CREATE INDEX post_intents_visitor_recent ON post_intents(visitor_hash,updated_at DESC,id DESC);
CREATE INDEX post_intents_post_state ON post_intents(post_id,state,updated_at DESC,id DESC);
CREATE TRIGGER intake_explicit_close AFTER UPDATE OF intake_open ON posts
WHEN OLD.intake_open=1 AND NEW.intake_open=0
BEGIN
  UPDATE post_intents SET state='closed',revision=lower(hex(randomblob(16))),updated_at=CURRENT_TIMESTAMP
  WHERE post_id=NEW.id AND state IN ('pending','acknowledged');
END;
CREATE TRIGGER intake_hidden_close AFTER UPDATE OF status ON posts
WHEN OLD.status='active' AND NEW.status<>'active'
BEGIN
  UPDATE posts SET intake_open=0,intake_revision=lower(hex(randomblob(16))) WHERE id=NEW.id AND intake_open=1;
  UPDATE post_intents SET state='closed',revision=lower(hex(randomblob(16))),updated_at=CURRENT_TIMESTAMP
  WHERE post_id=NEW.id AND state IN ('pending','acknowledged');
END;
CREATE TRIGGER intents_visitor_cap BEFORE INSERT ON post_intents
WHEN (SELECT COUNT(*) FROM post_intents WHERE visitor_hash=NEW.visitor_hash)>=30
BEGIN SELECT RAISE(ABORT,'INTENT_VISITOR_LIMIT'); END;
CREATE TRIGGER intents_pending_cap BEFORE INSERT ON post_intents
WHEN NEW.state='pending' AND (SELECT COUNT(*) FROM post_intents WHERE post_id=NEW.post_id AND state='pending')>=100
BEGIN SELECT RAISE(ABORT,'INTENT_POST_LIMIT'); END;
CREATE TRIGGER intents_reopen_cap BEFORE UPDATE OF state ON post_intents
WHEN OLD.state<>'pending' AND NEW.state='pending'
  AND (SELECT COUNT(*) FROM post_intents WHERE post_id=NEW.post_id AND state='pending')>=100
BEGIN SELECT RAISE(ABORT,'INTENT_POST_LIMIT'); END;
