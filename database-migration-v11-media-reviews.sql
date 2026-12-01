-- PlumbPro v11: chat attachments, booking videos, plumber -> customer reviews, chunked video storage.
-- The backend creates all of this automatically on first use; running it by hand is optional.
<<<<<<< HEAD
-- Chat table first: some databases never had it (it was only in the MySQL v6 migration).
CREATE TABLE IF NOT EXISTS booking_messages (
  id SERIAL PRIMARY KEY,
  booking_id INTEGER NOT NULL REFERENCES bookings(id) ON DELETE CASCADE,
  sender_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  message TEXT NOT NULL DEFAULT '',
  is_read SMALLINT NOT NULL DEFAULT 0,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_message_booking ON booking_messages (booking_id, created_at);
=======
>>>>>>> 0a06eefb27ca125543ced3c04b77f992ad4d6c19
ALTER TABLE booking_messages ADD COLUMN IF NOT EXISTS attachment_url VARCHAR(255) DEFAULT NULL;
ALTER TABLE booking_messages ADD COLUMN IF NOT EXISTS attachment_type VARCHAR(10) DEFAULT NULL;
CREATE TABLE IF NOT EXISTS booking_media (
  id SERIAL PRIMARY KEY, booking_id INTEGER NOT NULL REFERENCES bookings(id) ON DELETE CASCADE,
  uploaded_by INTEGER NOT NULL, kind VARCHAR(10) NOT NULL, url VARCHAR(255) NOT NULL, created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE IF NOT EXISTS customer_reviews (
  id SERIAL PRIMARY KEY, booking_id INTEGER NOT NULL UNIQUE REFERENCES bookings(id) ON DELETE CASCADE,
  plumber_id INTEGER NOT NULL, customer_id INTEGER NOT NULL, rating SMALLINT NOT NULL CHECK (rating BETWEEN 1 AND 5),
  comment TEXT DEFAULT '', created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE IF NOT EXISTS stored_media (
  id SERIAL PRIMARY KEY, token VARCHAR(64) NOT NULL UNIQUE, owner_id INTEGER NOT NULL, kind VARCHAR(20) NOT NULL DEFAULT 'video',
  mime_type VARCHAR(60) NOT NULL, size_bytes BIGINT NOT NULL, total_chunks INTEGER NOT NULL,
  status VARCHAR(12) NOT NULL DEFAULT 'uploading', created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE IF NOT EXISTS stored_media_chunks (
  id SERIAL PRIMARY KEY, token VARCHAR(64) NOT NULL, idx INTEGER NOT NULL, data BYTEA NOT NULL, UNIQUE (token, idx));
