-- Optional public context for valuation. Existing posts remain valid.
ALTER TABLE posts ADD COLUMN evidence_description TEXT NOT NULL DEFAULT '' CHECK(length(evidence_description)<=600);
ALTER TABLE posts ADD COLUMN evidence_limits TEXT NOT NULL DEFAULT '' CHECK(length(evidence_limits)<=250);
ALTER TABLE posts ADD COLUMN evidence_context TEXT NOT NULL DEFAULT '' CHECK(
  (category='闲置好物' AND evidence_context IN ('','new','like_new','used','repair'))
  OR (category='技能服务' AND evidence_context IN ('','remote','onsite','hybrid'))
  OR (category='奇怪需求' AND evidence_context IN ('','idea','specified','flexible')));
ALTER TABLE posts ADD COLUMN evidence_revision TEXT;
ALTER TABLE posts ADD COLUMN evidence_updated_at TEXT;
ALTER TABLE posts ADD COLUMN evidence_prior_estimates INTEGER NOT NULL DEFAULT 0 CHECK(evidence_prior_estimates IN (0,1));
