const { pool } = require('../config/db');

// Tables/columns added after the first release. Created on first use so nothing has to be run by hand
// (database-migration-v11-media-reviews.sql contains the same statements).
let chat = null; let booking = null; let reviews = null;
const once = (cache, fn) => { if (!cache.p) cache.p = fn().catch((e) => { cache.p = null; throw e; }); return cache.p; };
const c1 = {}; const c2 = {}; const c3 = {}; const c4 = {};

const ensureChatMedia = () => once(c1, async () => {
  await pool.query(`CREATE TABLE IF NOT EXISTS booking_messages (
    id SERIAL PRIMARY KEY, booking_id INTEGER NOT NULL REFERENCES bookings(id) ON DELETE CASCADE,
    sender_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, message TEXT NOT NULL DEFAULT '',
    is_read SMALLINT NOT NULL DEFAULT 0, created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP)`);
  await pool.query("CREATE INDEX IF NOT EXISTS idx_message_booking ON booking_messages (booking_id, created_at)");
  await pool.query("ALTER TABLE booking_messages ADD COLUMN IF NOT EXISTS attachment_url VARCHAR(255) DEFAULT NULL");
  await pool.query("ALTER TABLE booking_messages ADD COLUMN IF NOT EXISTS attachment_type VARCHAR(10) DEFAULT NULL");
  await pool.query("ALTER TABLE booking_messages ADD COLUMN IF NOT EXISTS attachment_ms INTEGER DEFAULT NULL");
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

const ensureServiceImages = () => once(c4, async () => {
  await pool.query("ALTER TABLE services ADD COLUMN IF NOT EXISTS image_url VARCHAR(255) DEFAULT NULL");
});

module.exports = { ensureChatMedia, ensureBookingMedia, ensureCustomerReviews, ensureServiceImages };

// Live tracking + emergency requests.
let cLive = null;
const ensureLiveTracking = () => once(cLive || (cLive = {}), async () => {
  await pool.query("ALTER TABLE bookings ADD COLUMN IF NOT EXISTS latitude DOUBLE PRECISION DEFAULT NULL");
  await pool.query("ALTER TABLE bookings ADD COLUMN IF NOT EXISTS longitude DOUBLE PRECISION DEFAULT NULL");
  await pool.query("ALTER TABLE bookings ADD COLUMN IF NOT EXISTS is_emergency SMALLINT NOT NULL DEFAULT 0");
  await pool.query(`CREATE TABLE IF NOT EXISTS plumber_live_location (
    id SERIAL PRIMARY KEY, booking_id INTEGER NOT NULL UNIQUE REFERENCES bookings(id) ON DELETE CASCADE, plumber_id INTEGER NOT NULL,
    latitude DOUBLE PRECISION NOT NULL, longitude DOUBLE PRECISION NOT NULL, accuracy_m REAL, speed_mps REAL, heading REAL,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP)`);
  await pool.query(`CREATE TABLE IF NOT EXISTS emergency_offers (
    id SERIAL PRIMARY KEY, booking_id INTEGER NOT NULL REFERENCES bookings(id) ON DELETE CASCADE, plumber_id INTEGER NOT NULL,
    distance_km REAL, notified_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP, UNIQUE (booking_id, plumber_id))`);
  await pool.query("CREATE INDEX IF NOT EXISTS idx_emergency_offers_plumber ON emergency_offers (plumber_id, notified_at)");
});
module.exports.ensureLiveTracking = ensureLiveTracking;
