-- Community-originated questions and independent first-hand answers, not votes.
ALTER TABLE life_notes ADD COLUMN kind TEXT NOT NULL DEFAULT 'note' CHECK(kind IN ('note','question'));
ALTER TABLE life_notes ADD COLUMN root_id TEXT REFERENCES life_notes(id);
ALTER TABLE life_notes ADD COLUMN angle TEXT NOT NULL DEFAULT '' CHECK(angle IN ('','same','different','alternative'));
CREATE INDEX life_circles_recent ON life_notes(created_at DESC,id DESC) WHERE state='visible' AND kind='question';
CREATE INDEX life_circles_owner ON life_notes(owner_hash,created_at DESC) WHERE kind='question';
CREATE INDEX life_circle_replies ON life_notes(root_id,state,created_at DESC,id DESC);
CREATE INDEX life_circle_voices ON life_notes(root_id,state,owner_hash);
-- Only one public level. Closing the question atomically unpublishes all answers.
CREATE TRIGGER life_circle_close AFTER UPDATE OF state ON life_notes WHEN OLD.kind='question' AND OLD.state='visible' AND NEW.state!='visible'
BEGIN UPDATE life_notes SET state='hidden' WHERE root_id=OLD.id AND state='visible'; END;
