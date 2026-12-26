-- Only source evidence with a demonstrable baseline is suitable for practice.
-- Old bids are not rewritten; an absent baseline is explicitly "unknown".
ALTER TABLE posts ADD COLUMN practice_first_context INTEGER CHECK(practice_first_context>=0);
UPDATE posts AS p SET practice_first_context=(
 SELECT n.context_version FROM bids b JOIN blind_estimate_notes n ON n.bid_id=b.id
 WHERE b.post_id=p.id AND NOT EXISTS(
   SELECT 1 FROM bids o WHERE o.post_id=p.id AND o.id<>b.id AND o.created_at<=b.created_at)
 LIMIT 1
) WHERE EXISTS (SELECT 1 FROM bids b JOIN blind_estimate_notes n ON n.bid_id=b.id WHERE b.post_id=p.id);
CREATE TRIGGER practice_record_first_context AFTER INSERT ON bids
WHEN (SELECT practice_first_context IS NULL FROM posts WHERE id=NEW.post_id)
 AND NOT EXISTS(SELECT 1 FROM bids b WHERE b.post_id=NEW.post_id AND b.id<>NEW.id)
BEGIN UPDATE posts SET practice_first_context=note_context_version WHERE id=NEW.post_id; END;
CREATE INDEX practice_current_pool ON posts(created_at DESC,id DESC)
 WHERE status='active' AND evidence_prior_estimates=0 AND practice_first_context=note_context_version;
