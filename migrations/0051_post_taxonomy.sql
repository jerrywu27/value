-- Optional creator-classified leaves; all historical posts remain unclassified.
ALTER TABLE posts ADD COLUMN subcategory TEXT NOT NULL DEFAULT '' CHECK(
 subcategory='' OR
 (category='闲置好物' AND subcategory IN ('goods-digital','goods-home','goods-fashion','goods-sport','goods-books','goods-tools')) OR
 (category='技能服务' AND subcategory IN ('service-design','service-tech','service-education','service-business','service-local','service-repair')) OR
 (category='奇怪需求' AND subcategory IN ('request-sourcing','request-creative','request-help','request-advice'))
);
ALTER TABLE posts ADD COLUMN taxonomy_revision INTEGER NOT NULL DEFAULT 0 CHECK(taxonomy_revision>=0);
CREATE INDEX posts_active_subcategory ON posts(category,subcategory,created_at DESC,id DESC) WHERE status='active';
-- Keep evidence and note/experiment observers aware of reclassification.
-- It is not a new post, and creates no additional discovery milestone.
CREATE TRIGGER post_taxonomy_changed AFTER UPDATE OF subcategory ON posts
WHEN OLD.subcategory IS NOT NEW.subcategory
BEGIN
 UPDATE posts SET taxonomy_revision=taxonomy_revision+1,
   evidence_revision=lower(hex(randomblob(16))),evidence_updated_at=CURRENT_TIMESTAMP,
   evidence_prior_estimates=CASE WHEN evidence_prior_estimates=1 OR EXISTS(SELECT 1 FROM bids b WHERE b.post_id=NEW.id) THEN 1 ELSE 0 END
 WHERE id=NEW.id;
END;
