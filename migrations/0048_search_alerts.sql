-- A post's milestones are shared facts, not a fan-out to every subscriber.
-- No backfill. AUTOINCREMENT provides an ordering across same-second writes,
-- including after moderation or retention removes the latest event.
CREATE TABLE discovery_events (
  seq INTEGER PRIMARY KEY AUTOINCREMENT,
  token TEXT NOT NULL UNIQUE DEFAULT (lower(hex(randomblob(16)))),
  post_id TEXT NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
  milestone TEXT NOT NULL CHECK(milestone IN ('posted','5','10','20','intake')),
  recorded_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(post_id,milestone)
);
CREATE INDEX discovery_by_milestone ON discovery_events(milestone,seq DESC);
CREATE INDEX discovery_expiry ON discovery_events(recorded_at);
CREATE TABLE saved_searches (
  id TEXT PRIMARY KEY NOT NULL,
  owner_hash TEXT NOT NULL,
  criteria TEXT NOT NULL,
  ordering TEXT NOT NULL,
  start_seq INTEGER NOT NULL,
  paused INTEGER NOT NULL DEFAULT 0 CHECK(paused IN (0,1)),
  revision TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(owner_hash,criteria)
);
CREATE TABLE search_receipts (
  search_id TEXT NOT NULL REFERENCES saved_searches(id) ON DELETE CASCADE,
  event_seq INTEGER NOT NULL REFERENCES discovery_events(seq) ON DELETE CASCADE,
  PRIMARY KEY(search_id,event_seq)
);
CREATE INDEX search_receipt_expiry ON search_receipts(event_seq);
CREATE TRIGGER search_quota BEFORE INSERT ON saved_searches
WHEN NOT EXISTS(SELECT 1 FROM saved_searches WHERE owner_hash=NEW.owner_hash AND criteria=NEW.criteria)
 AND (SELECT COUNT(*) FROM saved_searches WHERE owner_hash=NEW.owner_hash)>=8
BEGIN SELECT RAISE(ABORT,'SEARCH_LIMIT'); END;
CREATE TRIGGER discovery_posted AFTER INSERT ON posts WHEN NEW.status='active'
BEGIN
  INSERT INTO discovery_events(post_id,milestone) VALUES(NEW.id,'posted');
END;
CREATE TRIGGER discovery_estimates AFTER INSERT ON bids
BEGIN
  -- Bound the lookup even for very popular posts. Never use the cached vote count.
  INSERT INTO discovery_events(post_id,milestone)
    SELECT NEW.post_id,CAST(n AS TEXT) FROM (
      SELECT COUNT(*) AS n FROM (SELECT 1 FROM bids WHERE post_id=NEW.post_id LIMIT 21)
    ) WHERE n IN (5,10,20) AND EXISTS(SELECT 1 FROM posts WHERE id=NEW.post_id AND status='active')
    ON CONFLICT(post_id,milestone) DO NOTHING;
END;
CREATE TRIGGER discovery_intake AFTER UPDATE OF intake_open ON posts
WHEN NEW.intake_open=1 AND OLD.intake_open=0 AND NEW.status='active'
 AND EXISTS(SELECT 1 FROM bids WHERE post_id=NEW.id LIMIT 1 OFFSET 4)
BEGIN
  DELETE FROM discovery_events WHERE post_id=NEW.id AND milestone='intake';
  INSERT INTO discovery_events(post_id,milestone) VALUES(NEW.id,'intake');
END;
CREATE TRIGGER discovery_unavailable AFTER UPDATE OF status ON posts
WHEN OLD.status='active' AND NEW.status<>'active'
BEGIN DELETE FROM discovery_events WHERE post_id=NEW.id; END;
CREATE TRIGGER discovery_prune AFTER INSERT ON discovery_events
BEGIN
  DELETE FROM discovery_events WHERE seq IN (
    SELECT seq FROM discovery_events WHERE recorded_at<datetime('now','-30 days') ORDER BY recorded_at LIMIT 32
  );
END;
