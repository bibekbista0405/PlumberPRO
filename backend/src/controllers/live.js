const { pool } = require('../config/db');
const { verifiedSql } = require('../config/policy');
const { ensureLiveTracking } = require('../utils/featureSchema');
const { createNotification } = require('./notifications');
const { sendPush } = require('../utils/push');
const { haversineKm, etaMinutes, parseCoord, hasFix } = require('../utils/geo');

const LIVE_STATUSES = ['on_the_way', 'arrived'];
const EMERGENCY_RADIUS_KM = Math.max(1, Number(process.env.EMERGENCY_RADIUS_KM || 15));
const EMERGENCY_MAX_NOTIFY = Math.max(1, Number(process.env.EMERGENCY_MAX_NOTIFY || 8));
const EMERGENCY_WINDOW_MIN = 45; // an unanswered emergency stops being offered after this long
const STALE_AFTER_S = 90;

const HAV = `(2 * 6371 * ASIN(SQRT(LEAST(1, POWER(SIN(RADIANS(pp.latitude - ?) / 2), 2) + COS(RADIANS(?)) * COS(RADIANS(pp.latitude)) * POWER(SIN(RADIANS(pp.longitude - ?) / 2), 2)))))`;

// Called when a job ends so the plumber's position is not kept: best effort, never throws.
async function purgeLive(bookingId) {
  try { await ensureLiveTracking(); await pool.query('DELETE FROM plumber_live_location WHERE booking_id = ?', [bookingId]); } catch { /* ignore */ }
}

// ---- plumber shares position while on the way ----
async function postLocation(req, res, next) {
  try {
    await ensureLiveTracking();
    const lat = parseCoord(req.body.lat, 'lat'); const lng = parseCoord(req.body.lng, 'lng');
    if (!hasFix(lat, lng)) return res.status(400).json({ message: 'A valid location is required.' });
    const [rows] = await pool.query('SELECT id, status FROM bookings WHERE id = ? AND plumber_id = ?', [req.params.id, req.user.id]);
    if (!rows.length) return res.status(404).json({ message: 'Booking not found.' });
    if (!LIVE_STATUSES.includes(rows[0].status)) return res.status(409).json({ message: 'Location is shared only while you are on the way.', sharing: false });
    const acc = Number(req.body.accuracy); const spd = Number(req.body.speed); const hd = Number(req.body.heading);
    await pool.query(
      `INSERT INTO plumber_live_location (booking_id, plumber_id, latitude, longitude, accuracy_m, speed_mps, heading, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP)
       ON CONFLICT (booking_id) DO UPDATE SET latitude = EXCLUDED.latitude, longitude = EXCLUDED.longitude, accuracy_m = EXCLUDED.accuracy_m,
         speed_mps = EXCLUDED.speed_mps, heading = EXCLUDED.heading, updated_at = CURRENT_TIMESTAMP`,
      [rows[0].id, req.user.id, lat, lng, Number.isFinite(acc) ? acc : null, Number.isFinite(spd) && spd >= 0 ? spd : null, Number.isFinite(hd) ? hd : null]
    );
    res.json({ ok: true, sharing: true });
  } catch (err) { next(err); }
}

// ---- customer (or the plumber) reads the live state ----
async function getTracking(req, res, next) {
  try {
    await ensureLiveTracking();
    const [rows] = await pool.query(
      `SELECT b.id, b.status, b.customer_id, b.plumber_id, b.address, b.latitude, b.longitude, b.is_emergency, pu.name AS plumber_name
       FROM bookings b LEFT JOIN users pu ON pu.id = b.plumber_id WHERE b.id = ?`, [req.params.id]);
    const b = rows[0];
    if (!b || (b.customer_id !== req.user.id && b.plumber_id !== req.user.id && req.user.role !== 'admin')) return res.status(404).json({ message: 'Booking not found.' });
    const destLat = parseCoord(b.latitude, 'lat'); const destLng = parseCoord(b.longitude, 'lng');
    const destination = hasFix(destLat, destLng) ? { lat: destLat, lng: destLng, address: b.address } : null;
    const base = { booking_id: b.id, status: b.status, is_emergency: !!Number(b.is_emergency), plumber_name: b.plumber_name || null, destination };
    if (!LIVE_STATUSES.includes(b.status)) {
      if (['completed', 'cancelled', 'rejected', 'expired', 'reviewed'].includes(b.status)) await purgeLive(b.id);
      return res.json({ ...base, active: false, reason: b.status === 'confirmed' ? 'Live tracking starts when your plumber is on the way.' : 'Tracking is not active for this booking.' });
    }
    const [loc] = await pool.query('SELECT latitude, longitude, accuracy_m, speed_mps, heading, EXTRACT(EPOCH FROM (CURRENT_TIMESTAMP - updated_at)) AS age_s FROM plumber_live_location WHERE booking_id = ?', [b.id]);
    if (!loc.length) return res.json({ ...base, active: true, plumber: null, reason: 'Waiting for your plumber’s location…' });
    const l = loc[0]; const age = Math.max(0, Math.round(Number(l.age_s) || 0));
    const plumber = { lat: Number(l.latitude), lng: Number(l.longitude), accuracy_m: l.accuracy_m, heading: l.heading, age_s: age, stale: age > STALE_AFTER_S };
    let distance_km = null; let eta_min = null;
    if (destination) {
      distance_km = Math.round(haversineKm(plumber.lat, plumber.lng, destination.lat, destination.lng) * 10) / 10;
      eta_min = b.status === 'arrived' ? 0 : etaMinutes(distance_km, l.speed_mps);
    }
    res.json({ ...base, active: true, plumber, distance_km, eta_min, eta_is_estimate: true });
  } catch (err) { next(err); }
}

// ---- emergency ----
async function createEmergency(req, res, next) {
  try {
    await ensureLiveTracking();
    const lat = parseCoord(req.body.latitude, 'lat'); const lng = parseCoord(req.body.longitude, 'lng');
    if (!hasFix(lat, lng)) return res.status(400).json({ message: 'Turn on your location so we can find the nearest plumber.' });
    const address = String(req.body.address || '').trim().slice(0, 255);
    if (address.length < 5) return res.status(400).json({ message: 'Please add your address or a landmark.' });
    const description = String(req.body.description || '').trim().slice(0, 1000);
    const serviceId = Number(req.body.service_id);
    if (!Number.isInteger(serviceId) || serviceId <= 0) return res.status(400).json({ message: 'Choose what is wrong.' });
    const [svc] = await pool.query("SELECT id, name FROM services WHERE id = ? AND status = 'active' LIMIT 1", [serviceId]);
    if (!svc.length) return res.status(400).json({ message: 'That service is unavailable.' });

    const [open] = await pool.query(
      `SELECT id FROM bookings WHERE customer_id = ? AND is_emergency = 1 AND status IN ('pending','confirmed','on_the_way','arrived') AND created_at > CURRENT_TIMESTAMP - INTERVAL '3 hours' LIMIT 1`, [req.user.id]);
    if (open.length) return res.status(409).json({ message: 'You already have an emergency request in progress.', booking_id: open[0].id });

    const [ins] = await pool.query(
      `INSERT INTO bookings (customer_id, plumber_id, service_id, address, booking_date, booking_time, description, status, latitude, longitude, is_emergency)
       VALUES (?, NULL, ?, ?, (CURRENT_TIMESTAMP AT TIME ZONE 'Asia/Kathmandu')::date, date_trunc('minute', (CURRENT_TIMESTAMP AT TIME ZONE 'Asia/Kathmandu')::time), ?, 'pending', ?, ?, 1)`,
      [req.user.id, serviceId, address, `EMERGENCY: ${description || svc[0].name}`.slice(0, 1000), lat, lng]);
    const bookingId = ins.insertId;
    await pool.query('INSERT INTO booking_status_history (booking_id, status, changed_by, note) VALUES (?, ?, ?, ?)', [bookingId, 'pending', req.user.id, 'Emergency request: nearest plumbers alerted.']);

    const [near] = await pool.query(
      `SELECT u.id, ${HAV} AS km FROM users u JOIN plumber_profiles pp ON pp.user_id = u.id
       WHERE u.role = 'plumber' AND u.status = 'active' AND pp.available = 1${verifiedSql()} AND pp.latitude IS NOT NULL AND pp.longitude IS NOT NULL
         AND ${HAV} <= ? AND u.id <> ? ORDER BY km ASC LIMIT ${EMERGENCY_MAX_NOTIFY}`,
      [lat, lat, lng, lat, lat, lng, EMERGENCY_RADIUS_KM, req.user.id]);

    for (const p of near) {
      const km = Math.round(Number(p.km) * 10) / 10;
      await pool.query('INSERT INTO emergency_offers (booking_id, plumber_id, distance_km) VALUES (?, ?, ?) ON CONFLICT (booking_id, plumber_id) DO NOTHING', [bookingId, p.id, km]);
      const body = `${svc[0].name} · about ${km} km from you. First to accept gets the job.`;
      await createNotification(p.id, '🚨 Emergency job nearby', body);
      await sendPush(pool, p.id, { title: '🚨 Emergency job nearby', body, url: '/plumber-dashboard' });
    }
    if (!near.length) {
      const [admins] = await pool.query("SELECT id FROM users WHERE role = 'admin' AND status = 'active' LIMIT 20");
      for (const a of admins) await createNotification(a.id, 'Emergency request: no plumber nearby', `Emergency booking #${bookingId} (${svc[0].name}) has no available plumber within ${EMERGENCY_RADIUS_KM} km. Please assign one.`);
    }
    const [rows] = await pool.query('SELECT * FROM bookings WHERE id = ?', [bookingId]);
    res.status(201).json({ booking: rows[0], notified: near.length, radius_km: EMERGENCY_RADIUS_KM });
  } catch (err) { next(err); }
}

async function openEmergencies(req, res, next) {
  try {
    await ensureLiveTracking();
    const [rows] = await pool.query(
      `SELECT b.id, b.address, b.description, b.latitude, b.longitude, b.created_at, s.name AS service_name, s.icon AS service_icon, o.distance_km
       FROM emergency_offers o JOIN bookings b ON b.id = o.booking_id LEFT JOIN services s ON s.id = b.service_id
       WHERE o.plumber_id = ? AND b.is_emergency = 1 AND b.plumber_id IS NULL AND b.status = 'pending'
         AND b.created_at > CURRENT_TIMESTAMP - INTERVAL '${EMERGENCY_WINDOW_MIN} minutes' ORDER BY b.created_at DESC LIMIT 10`, [req.user.id]);
    res.json({ emergencies: rows });
  } catch (err) { next(err); }
}

// First plumber to accept wins: the UPDATE only succeeds while nobody has taken it.
async function acceptEmergency(req, res, next) {
  try {
    await ensureLiveTracking();
    const id = Number(req.params.id);
    const [offer] = await pool.query('SELECT id FROM emergency_offers WHERE booking_id = ? AND plumber_id = ?', [id, req.user.id]);
    if (!offer.length) return res.status(403).json({ message: 'This emergency was not sent to you.' });
    const [prof] = await pool.query('SELECT available FROM plumber_profiles WHERE user_id = ?', [req.user.id]);
    if (!prof.length || !Number(prof[0].available)) return res.status(409).json({ message: 'Set yourself as available before accepting.' });
    const [upd] = await pool.query(
      `UPDATE bookings SET plumber_id = ?, status = 'confirmed' WHERE id = ? AND is_emergency = 1 AND plumber_id IS NULL AND status = 'pending'
         AND created_at > CURRENT_TIMESTAMP - INTERVAL '${EMERGENCY_WINDOW_MIN} minutes'`, [req.user.id, id]);
    if (!upd.affectedRows) return res.status(409).json({ message: 'Too late. Another plumber already took this job.', taken: true });
    await pool.query('INSERT INTO booking_status_history (booking_id, status, changed_by, note) VALUES (?, ?, ?, ?)', [id, 'confirmed', req.user.id, 'Emergency accepted.']);
    const [[b]] = await pool.query('SELECT customer_id FROM bookings WHERE id = ?', [id]);
    await createNotification(b.customer_id, 'A plumber is coming', 'A nearby plumber accepted your emergency request. Open the booking to see them.');
    await sendPush(pool, b.customer_id, { title: 'A plumber accepted your emergency', body: 'Open PlumbPro to see who is coming.', url: '/' });
    res.json({ ok: true, booking_id: id });
  } catch (err) { next(err); }
}

module.exports = { postLocation, getTracking, createEmergency, openEmergencies, acceptEmergency, purgeLive, LIVE_STATUSES };
