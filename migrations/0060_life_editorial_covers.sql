-- Authors explicitly select stock AI illustrations, never as photographic evidence.
ALTER TABLE life_notes ADD COLUMN cover_key TEXT NOT NULL DEFAULT '' CHECK(cover_key IN ('','soup','picnic','walk','camp','show','home') AND (cover_key='' OR photo_key IS NULL));
ALTER TABLE life_notes ADD COLUMN cover_motion INTEGER NOT NULL DEFAULT 0 CHECK(cover_motion IN (0,1) AND (cover_motion=0 OR cover_key!=''));
