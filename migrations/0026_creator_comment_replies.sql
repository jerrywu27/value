-- Store one editable public response from the post owner on each comment.
ALTER TABLE post_comments ADD COLUMN creator_reply TEXT;
ALTER TABLE post_comments ADD COLUMN creator_replied_at TEXT;
