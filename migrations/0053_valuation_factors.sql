-- Voluntary public aggregate signals, never taken from private blind notes.
CREATE TABLE valuation_factors (
 seq INTEGER PRIMARY KEY AUTOINCREMENT,
 bid_id TEXT NOT NULL UNIQUE REFERENCES bids(id) ON DELETE CASCADE,
 post_id TEXT NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
 context_version INTEGER NOT NULL CHECK(context_version>=0),
 factor TEXT NOT NULL CHECK(factor IN ('spec','condition','comparables','scope','delivery','limits','feasibility')),
 gap TEXT NOT NULL CHECK(gap IN ('none','spec','condition','proof','scope','delivery','limits','feasibility'))
);
CREATE INDEX factor_context ON valuation_factors(post_id,context_version,seq);
CREATE TABLE valuation_factor_publications (
 post_id TEXT NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
 context_version INTEGER NOT NULL CHECK(context_version>=0),
 cutoff_seq INTEGER NOT NULL,
 revoked INTEGER NOT NULL DEFAULT 0 CHECK(revoked IN (0,1)),
 PRIMARY KEY(post_id,context_version)
);
CREATE TRIGGER valuation_factor_validate BEFORE INSERT ON valuation_factors
BEGIN
 SELECT CASE WHEN NOT EXISTS(
   SELECT 1 FROM bids b JOIN posts p ON p.id=b.post_id
   WHERE b.id=NEW.bid_id AND p.id=NEW.post_id AND p.status='active' AND p.note_context_version=NEW.context_version
    AND ((p.category='闲置好物' AND NEW.factor IN ('spec','condition','comparables','delivery','limits') AND NEW.gap IN ('none','spec','condition','proof','delivery','limits'))
        OR (p.category='技能服务' AND NEW.factor IN ('scope','comparables','delivery','limits','feasibility') AND NEW.gap IN ('none','scope','proof','delivery','limits','feasibility'))
        OR (p.category='奇怪需求' AND NEW.factor IN ('scope','comparables','delivery','limits','feasibility') AND NEW.gap IN ('none','scope','proof','delivery','limits','feasibility')))
   AND NOT EXISTS(SELECT 1 FROM valuation_factor_publications f WHERE f.post_id=p.id AND f.context_version=p.note_context_version)
 ) THEN RAISE(ABORT,'FACTOR_CONTEXT_INVALID') END;
END;
CREATE TRIGGER valuation_factor_immutable BEFORE UPDATE ON valuation_factors
BEGIN SELECT RAISE(ABORT,'FACTOR_IMMUTABLE'); END;
CREATE TRIGGER valuation_factor_publish AFTER INSERT ON valuation_factors
WHEN (SELECT COUNT(*) FROM valuation_factors WHERE post_id=NEW.post_id AND context_version=NEW.context_version)=12
BEGIN
 INSERT INTO valuation_factor_publications(post_id,context_version,cutoff_seq)
 VALUES(NEW.post_id,NEW.context_version,NEW.seq);
END;
-- Retraction of a published member suppresses the whole version permanently:
-- never publish a smaller/new denominator or let replacement reveal a delta.
CREATE TRIGGER valuation_factor_withdraw AFTER DELETE ON valuation_factors
BEGIN UPDATE valuation_factor_publications SET revoked=1
 WHERE post_id=OLD.post_id AND context_version=OLD.context_version AND cutoff_seq>=OLD.seq; END;
