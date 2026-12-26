-- Preserve existing intent revisions, unread status and opt-in preferences.
-- Topics and replies are closed vocabularies, never visitor contact fields.
ALTER TABLE post_intents ADD COLUMN topic TEXT NOT NULL DEFAULT 'general'
  CHECK (topic IN ('general','details','scope','timing','handoff'));
ALTER TABLE post_intents ADD COLUMN response_code TEXT
  CHECK (response_code IN ('reviewing','see_details','discussion','unavailable','capacity','mismatch'));
CREATE TRIGGER intents_clear_closed_response AFTER UPDATE OF state ON post_intents
WHEN NEW.state='closed' AND NEW.response_code IS NOT NULL
BEGIN
  UPDATE post_intents SET response_code=NULL WHERE id=NEW.id;
END;
CREATE INDEX posts_open_intake ON posts(created_at DESC,id DESC)
  WHERE status='active' AND intake_open=1;
