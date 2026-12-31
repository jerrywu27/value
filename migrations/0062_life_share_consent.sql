-- Existing and new notes never lend their title to a social preview by default.
ALTER TABLE life_notes ADD COLUMN share_title INTEGER NOT NULL DEFAULT 0 CHECK(share_title IN(0,1));
ALTER TABLE life_notes ADD COLUMN share_title_rev INTEGER NOT NULL DEFAULT 0 CHECK(share_title_rev>=0);
CREATE TRIGGER life_share_title_close AFTER UPDATE OF state ON life_notes WHEN NEW.state!='visible' BEGIN
 UPDATE life_notes SET share_title=0,share_title_rev=share_title_rev+1
 WHERE share_title=1 AND (id=NEW.id OR root_id=NEW.id);
END;
