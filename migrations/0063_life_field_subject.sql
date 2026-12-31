-- A choice prompt or guide may collect separately consented, first-person accounts.
-- No backfill based on topics, titles, answers, tags, other posts or identity.
ALTER TABLE life_notes ADD COLUMN field_subject TEXT NOT NULL DEFAULT ''
 CHECK(field_subject='' OR (kind='note' AND root_id IS NULL AND topic='open-'||lane AND length(field_subject) BETWEEN 2 AND 32));
CREATE INDEX life_field_subject_recent ON life_notes(field_subject,created_at DESC,id DESC)
 WHERE state='visible' AND kind='note' AND root_id IS NULL AND field_subject<>'';
