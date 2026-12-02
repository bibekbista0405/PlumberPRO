-- v12: optional admin-uploaded artwork per service (PostgreSQL).
-- The backend also runs this automatically the first time an admin uploads an image.
ALTER TABLE services ADD COLUMN IF NOT EXISTS image_url VARCHAR(255) DEFAULT NULL;
