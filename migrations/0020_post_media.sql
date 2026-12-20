ALTER TABLE posts ADD COLUMN image_key TEXT;
CREATE INDEX IF NOT EXISTS idx_posts_image_key ON posts(image_key);
