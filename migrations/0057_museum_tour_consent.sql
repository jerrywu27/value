-- Joining a museum wall never implies consent to inclusion in another visitor's tour.
-- A fresh public tour key is minted for each explicit reuse grant, never reused after revocation.
ALTER TABLE museum_entries ADD COLUMN tour_key TEXT CHECK(tour_key IS NULL OR (length(tour_key)=32 AND tour_key NOT GLOB '*[^0-9a-f]*'));
CREATE UNIQUE INDEX museum_tour_grant ON museum_entries(tour_key) WHERE tour_key IS NOT NULL;
CREATE TRIGGER museum_withdraw_tour_grant AFTER UPDATE OF active ON museum_entries
WHEN NEW.active=0 AND NEW.tour_key IS NOT NULL BEGIN
 UPDATE museum_entries SET tour_key=NULL WHERE post_id=NEW.post_id;
END;
