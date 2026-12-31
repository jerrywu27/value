-- Creator consents once per presentation of the evidence. Retain a revision tombstone after withdrawal.
CREATE TABLE museum_entries (
 post_id TEXT PRIMARY KEY NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
 room TEXT NOT NULL CHECK(room IN ('second-life','invisible-work','odd-use')),
 lens INTEGER NOT NULL CHECK(lens IN (0,1,2)), version INTEGER NOT NULL CHECK(version>=0),
 active INTEGER NOT NULL CHECK(active IN (0,1)), revision TEXT NOT NULL,
 ticket TEXT NOT NULL UNIQUE, opened_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX museum_room_wall ON museum_entries(room,opened_at DESC,ticket DESC) WHERE active=1;
CREATE TRIGGER museum_revoke_post AFTER UPDATE OF note_context_version,owner_hash,status ON posts
WHEN NEW.note_context_version IS NOT OLD.note_context_version OR NEW.owner_hash IS NOT OLD.owner_hash OR NEW.status!='active'
BEGIN UPDATE museum_entries SET active=0,revision=lower(hex(randomblob(16))) WHERE post_id=NEW.id AND active=1; END;
CREATE TRIGGER museum_revoke_bid_delete AFTER DELETE ON bids
WHEN EXISTS(SELECT 1 FROM museum_entries WHERE post_id=OLD.post_id AND active=1)
 AND NOT EXISTS(SELECT 1 FROM bids WHERE post_id=OLD.post_id AND amount_minor>0 AND created_at<=CURRENT_TIMESTAMP LIMIT 1 OFFSET 4)
BEGIN UPDATE museum_entries SET active=0,revision=lower(hex(randomblob(16))) WHERE post_id=OLD.post_id AND active=1; END;
CREATE TRIGGER museum_revoke_bid_update AFTER UPDATE OF post_id,amount_minor,created_at ON bids
WHEN EXISTS(SELECT 1 FROM museum_entries WHERE post_id=OLD.post_id AND active=1)
 AND NOT EXISTS(SELECT 1 FROM bids WHERE post_id=OLD.post_id AND amount_minor>0 AND created_at<=CURRENT_TIMESTAMP LIMIT 1 OFFSET 4)
BEGIN UPDATE museum_entries SET active=0,revision=lower(hex(randomblob(16))) WHERE post_id=OLD.post_id AND active=1; END;
