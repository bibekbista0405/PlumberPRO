const { pool } = require('../config/db');

// Tables/columns added after the first release. Created on first use so nothing has to be run by hand
// (database-migration-v11-media-reviews.sql contains the same statements).
let chat = null; let booking = null; let reviews = null;
const once = (cache, fn) => { if (!cache.p) cache.p = fn().catch((e) => { cache.p = null; throw e; }); return cache.p; };
const c1 = {}; const c2 = {}; const c3 = {};

const ensureChatMedia = () => once(c1, async () => {
<<<<<<< HEAD
  await pool.query(`CREATE TABLE IF NOT EXISTS booking_messages (
    id SERIAL PRIMARY KEY, booking_id INTEGER NOT NULL REFERENCES bookings(id) ON DELETE CASCADE,
    sender_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, message TEXT NOT NULL DEFAULT '',
    is_read SMALLINT NOT NULL DEFAULT 0, created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP)`);
  await pool.query("CREATE INDEX IF NOT EXISTS idx_message_booking ON booking_messages (booking_id, created_at)");
=======
>>>>>>> 0a06eefb27ca125543ced3c04b77f992ad4d6c19
  await pool.query("ALTER TABLE booking_messages ADD COLUMN IF NOT EXISTS attachment_url VARCHAR(255) DEFAULT NULL");
  await pool.query("ALTER TABLE booking_messages ADD COLUMN IF NOT EXISTS attachment_type VARCHAR(10) DEFAULT NULL");
});

const ensureBookingMedia = () => once(c2, async () => {
  await pool.query(`CREATE TABLE IF NOT EXISTS booking_media (
    id SERIAL PRIMARY KEY, booking_id INTEGER NOT NULL REFERENCES bookings(id) ON DELETE CASCADE,
    uploaded_by INTEGER NOT NULL, kind VARCHAR(10) NOT NULL, url VARCHAR(255) NOT NULL, created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP)`);
});

const ensureCustomerReviews = () => once(c3, async () => {
  await pool.query(`CREATE TABLE IF NOT EXISTS customer_reviews (
    id SERIAL PRIMARY KEY, booking_id INTEGER NOT NULL UNIQUE REFERENCES bookings(id) ON DELETE CASCADE,
    plumber_id INTEGER NOT NULL, customer_id INTEGER NOT NULL, rating SMALLINT NOT NULL CHECK (rating BETWEEN 1 AND 5),
    comment TEXT DEFAULT '', created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP)`);
});

module.exports = { ensureChatMedia, ensureBookingMedia, ensureCustomerReviews };
