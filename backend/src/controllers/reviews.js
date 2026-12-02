const { pool } = require('../config/db');
const { createNotification } = require('./notifications');
const { sanitizeFields } = require('../utils/sanitize');
const { sendPush } = require('../utils/push');
const { trackEvent } = require('../utils/analytics');
const { ensureCustomerReviews } = require('../utils/featureSchema');

async function createReview(req, res, next) {
  const connection = await pool.getConnection();
  try {
    const clean = sanitizeFields(req.body, ['comment']);
    const { booking_id, rating, comment = '' } = clean;
    if (!booking_id || !rating || rating < 1 || rating > 5) return res.status(400).json({ message: 'Booking and rating from 1 to 5 are required.' });
    const [bookings] = await connection.query("SELECT * FROM bookings WHERE id = ? AND customer_id = ? AND status = 'completed'", [booking_id, req.user.id]);
    if (!bookings.length) return res.status(400).json({ message: 'Only your completed bookings can be reviewed.' });
    const booking = bookings[0];
    if (!booking.plumber_id) return res.status(400).json({ message: 'This booking has no assigned plumber.' });
    const [existing] = await connection.query('SELECT id FROM reviews WHERE booking_id = ?', [booking_id]);
    if (existing.length) return res.status(409).json({ message: 'This booking has already been reviewed.' });
    await connection.beginTransaction();
    await connection.query('INSERT INTO reviews (booking_id, customer_id, plumber_id, rating, comment) VALUES (?, ?, ?, ?, ?)', [booking_id, req.user.id, booking.plumber_id, rating, comment.trim()]);
    await connection.query("UPDATE bookings SET status = 'reviewed' WHERE id = ?", [booking_id]);
    await connection.query('INSERT INTO booking_status_history (booking_id, status, changed_by, note) VALUES (?, ?, ?, ?)', [booking_id, 'reviewed', req.user.id, 'Customer submitted a review.']);
    await connection.commit();
    trackEvent('review_submitted', req.user.id, { booking_id, rating });
    await createNotification(booking.plumber_id, 'New review received', `A customer left you a ${rating}-star review.`);
    await sendPush(pool, booking.plumber_id, { title: 'New review received', body: `You received a ${rating}-star review.`, url: '/plumber-dashboard' });
    res.status(201).json({ message: 'Review submitted.' });
  } catch (err) { try { await connection.rollback(); } catch {} next(err); } finally { connection.release(); }
}

async function listReviews(req, res, next) {
  try {
    const [rows] = await pool.query(`SELECT r.*, c.name AS customer_name, c.photo_url AS customer_photo, p.name AS plumber_name, COALESCE(ppp.photo_url, p.photo_url) AS plumber_photo FROM reviews r JOIN users c ON c.id = r.customer_id LEFT JOIN users p ON p.id = r.plumber_id LEFT JOIN plumber_profiles ppp ON ppp.user_id = r.plumber_id ORDER BY r.created_at DESC`);
    res.json({ reviews: rows });
  } catch (err) { next(err); }
}

// Lets the public plumber profile page offer an in-place "leave a review"
// action when the logged-in customer actually has a completed, unreviewed
// booking with this plumber — rather than sending them away to find it.
async function findReviewableBooking(req, res, next) {
  try {
    const [rows] = await pool.query(
      "SELECT id, service_id, booking_date FROM bookings WHERE customer_id = ? AND plumber_id = ? AND status = 'completed' ORDER BY updated_at DESC LIMIT 1",
      [req.user.id, req.params.plumberId]
    );
    res.json({ booking: rows[0] || null });
  } catch (err) { next(err); }
}

// Plumber rates the customer after a finished job (communication, access, payment, respect).
async function createCustomerReview(req, res, next) {
  try {
    const clean = sanitizeFields(req.body, ['comment']);
    const bookingId = Number(req.body.booking_id); const rating = Number(req.body.rating);
    const comment = (clean.comment || '').trim();
    if (!Number.isInteger(bookingId) || !Number.isInteger(rating) || rating < 1 || rating > 5) return res.status(400).json({ message: 'Booking and a rating from 1 to 5 are required.' });
    if (comment.length > 1000) return res.status(400).json({ message: 'Comment is too long (max 1000 characters).' });
    await ensureCustomerReviews();
    const [rows] = await pool.query("SELECT id, customer_id FROM bookings WHERE id = ? AND plumber_id = ? AND status IN ('completed', 'reviewed')", [bookingId, req.user.id]);
    if (!rows.length) return res.status(400).json({ message: 'You can rate a customer once the job is completed.' });
    const [existing] = await pool.query('SELECT id FROM customer_reviews WHERE booking_id = ?', [bookingId]);
    if (existing.length) return res.status(409).json({ message: 'You have already rated this customer.' });
    await pool.query('INSERT INTO customer_reviews (booking_id, plumber_id, customer_id, rating, comment) VALUES (?, ?, ?, ?, ?)', [bookingId, req.user.id, rows[0].customer_id, rating, comment]);
    trackEvent('customer_review_submitted', req.user.id, { booking_id: bookingId, rating });
    await createNotification(rows[0].customer_id, 'Your plumber left feedback', `Your plumber rated the job ${rating} out of 5.`);
    res.status(201).json({ message: 'Thanks. Your rating was saved.' });
  } catch (err) { next(err); }
}

// What still needs a rating from the signed-in user? Drives the "How was your job?" prompt.
async function pendingReviews(req, res, next) {
  try {
    await ensureCustomerReviews();
    const isPlumber = req.user.role === 'plumber';
    const [rows] = isPlumber
      ? await pool.query(`SELECT b.id AS booking_id, b.booking_date, s.name AS service_name, cu.name AS other_name, cu.photo_url AS other_photo, b.updated_at
          FROM bookings b JOIN users cu ON cu.id = b.customer_id LEFT JOIN services s ON s.id = b.service_id
          WHERE b.plumber_id = ? AND b.status IN ('completed', 'reviewed') AND NOT EXISTS (SELECT 1 FROM customer_reviews x WHERE x.booking_id = b.id)
          ORDER BY b.updated_at DESC LIMIT 10`, [req.user.id])
      : await pool.query(`SELECT b.id AS booking_id, b.booking_date, s.name AS service_name, pu.name AS other_name, COALESCE(ppp.photo_url, pu.photo_url) AS other_photo, b.updated_at
          FROM bookings b JOIN users pu ON pu.id = b.plumber_id LEFT JOIN plumber_profiles ppp ON ppp.user_id = b.plumber_id LEFT JOIN services s ON s.id = b.service_id
          WHERE b.customer_id = ? AND b.status = 'completed' AND b.plumber_id IS NOT NULL ORDER BY b.updated_at DESC LIMIT 10`, [req.user.id]);
    const [fb] = await pool.query('SELECT id FROM platform_feedback WHERE user_id = ?', [req.user.id]);
    res.json({ pending: rows, platform_feedback_done: fb.length > 0 });
  } catch (err) { next(err); }
}

// Both ratings for one booking, visible to the two people on it.
async function bookingReviews(req, res, next) {
  try {
    await ensureCustomerReviews();
    const id = Number(req.params.id);
    const [b] = await pool.query('SELECT id FROM bookings WHERE id = ? AND (customer_id = ? OR plumber_id = ?)', [id, req.user.id, req.user.id]);
    if (!b.length) return res.status(404).json({ message: 'Booking not found.' });
    const [plumberReview] = await pool.query('SELECT rating, comment, created_at FROM reviews WHERE booking_id = ?', [id]);
    const [customerReview] = await pool.query('SELECT rating, comment, created_at FROM customer_reviews WHERE booking_id = ?', [id]);
    res.json({ plumber_review: plumberReview[0] || null, customer_review: customerReview[0] || null });
  } catch (err) { next(err); }
}

// A plumber can see how other plumbers rated a customer who booked them.
async function customerSummary(req, res, next) {
  try {
    await ensureCustomerReviews();
    const cid = Number(req.params.customerId);
    const [shared] = await pool.query('SELECT id FROM bookings WHERE customer_id = ? AND plumber_id = ? LIMIT 1', [cid, req.user.id]);
    if (!shared.length) return res.status(403).json({ message: 'Not available.' });
    const [[r]] = await pool.query('SELECT ROUND(AVG(rating), 1) AS rating, COUNT(*) AS count FROM customer_reviews WHERE customer_id = ?', [cid]);
    res.json({ rating: Number(r.rating) || 0, count: Number(r.count) });
  } catch (err) { next(err); }
}

module.exports = { createReview, listReviews, findReviewableBooking, createCustomerReview, pendingReviews, bookingReviews, customerSummary };
