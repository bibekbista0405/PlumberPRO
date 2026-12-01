-- PlumbPro migration v10: profile photo for customers/admins (plumbers keep theirs on plumber_profiles).
-- The backend adds this column automatically on first use; running it by hand is optional.
ALTER TABLE users ADD COLUMN IF NOT EXISTS photo_url VARCHAR(255) DEFAULT NULL;
