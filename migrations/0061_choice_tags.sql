-- No backfill. A label appears only at the author's explicit request.
CREATE TABLE choice_tag_sets (
 kind TEXT NOT NULL CHECK(kind IN ('post','life','creator')),target TEXT NOT NULL,
 revision TEXT NOT NULL,codes TEXT NOT NULL CHECK(json_valid(codes) AND json_type(codes)='array' AND json_array_length(codes)<=3),
 PRIMARY KEY(kind,target)
);
CREATE TABLE choice_tag_members (
 kind TEXT NOT NULL,target TEXT NOT NULL,tag TEXT NOT NULL CHECK(tag IN ('food','outdoors','tech','culture','home','secondhand','budget','time','convenience','durability','first-try','repair')),
 marked_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,PRIMARY KEY(kind,target,tag),
 FOREIGN KEY(kind,target) REFERENCES choice_tag_sets(kind,target) ON DELETE CASCADE
);
CREATE INDEX choice_tag_browse ON choice_tag_members(tag,kind,marked_at DESC,target DESC);
CREATE TRIGGER choice_tag_set_add AFTER INSERT ON choice_tag_sets BEGIN
 INSERT INTO choice_tag_members(kind,target,tag) SELECT NEW.kind,NEW.target,value FROM json_each(NEW.codes);
END;
CREATE TRIGGER choice_tag_set_change AFTER UPDATE OF codes ON choice_tag_sets BEGIN
 DELETE FROM choice_tag_members WHERE kind=NEW.kind AND target=NEW.target;
 INSERT INTO choice_tag_members(kind,target,tag) SELECT NEW.kind,NEW.target,value FROM json_each(NEW.codes);
END;
CREATE TRIGGER choice_tag_set_remove AFTER DELETE ON choice_tag_sets BEGIN
 DELETE FROM choice_tag_members WHERE kind=OLD.kind AND target=OLD.target;
END;
CREATE TRIGGER choice_tags_post_hide AFTER UPDATE OF status ON posts WHEN NEW.status!='active' BEGIN
 DELETE FROM choice_tag_sets WHERE kind='post' AND target=NEW.id;
END;
CREATE TRIGGER choice_tags_post_delete AFTER DELETE ON posts BEGIN
 DELETE FROM choice_tag_sets WHERE kind='post' AND target=OLD.id;
END;
CREATE TRIGGER choice_tags_life_hide AFTER UPDATE OF state ON life_notes WHEN NEW.state!='visible' BEGIN
 DELETE FROM choice_tag_sets WHERE kind='life' AND (target=NEW.id OR target IN (SELECT id FROM life_notes WHERE root_id=NEW.id));
END;
CREATE TRIGGER choice_tags_life_delete AFTER DELETE ON life_notes BEGIN
 DELETE FROM choice_tag_sets WHERE kind='life' AND target=OLD.id;
END;
CREATE TRIGGER choice_tags_profile_private AFTER UPDATE OF is_public ON creator_profiles WHEN NEW.is_public!=1 BEGIN
 DELETE FROM choice_tag_sets WHERE kind='creator' AND target=NEW.public_id;
END;
CREATE TRIGGER choice_tags_profile_delete AFTER DELETE ON creator_profiles BEGIN
 DELETE FROM choice_tag_sets WHERE kind='creator' AND target=OLD.public_id;
END;
