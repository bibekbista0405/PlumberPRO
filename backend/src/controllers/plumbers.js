const { pool } = require('../config/db');
const { sanitizeFields } = require('../utils/sanitize');
const { saveImage, deleteByUrl } = require('../utils/imageStore');
const { trackEvent } = require('../utils/analytics');
const { verifiedSql } = require('../config/policy');

const profileFields = `
  u.id, u.name, u.email, u.phone, u.status, u.created_at,
  pp.profession, pp.education, pp.certifications, pp.experience_years, pp.work_mode,
  pp.available, pp.location_name, pp.latitude, pp.longitude,
  pp.service_radius_km, pp.can_travel, pp.bio, COALESCE(pp.photo_url, u.photo_url) AS photo_url, pp.verified, pp.verified_at
`;

const ratingJoin = `
  LEFT JOIN (
    SELECT plumber_id,
           ROUND(AVG(rating), 1) AS rating,
           COUNT(*) AS review_count
    FROM reviews
    GROUP BY plumber_id
  ) r ON r.plumber_id = u.id
`;

const { parseBoolean, validateProfileInput } = require('../utils/plumberProfileValidation');

// Great-circle distance (haversine) between a fixed point and a plumber's saved
// coordinates, in km. Haversine stays accurate at short distances, unlike the
// spherical law of cosines. Placeholders: lat, lng, lat.
const HAVERSINE_SQL = `(2 * 6371 * ASIN(SQRT(LEAST(1,
    POWER(SIN(RADIANS(pp.latitude - ?) / 2), 2) +
    COS(RADIANS(?)) * COS(RADIANS(pp.latitude)) * POWER(SIN(RADIANS(pp.longitude - ?) / 2), 2)
  ))))`;
// Placeholders are filled in (lat, lat, lng) order below.

const escapeLike = (value) => String(value).replace(/[\\%_]/g, (m) => `\\${m}`);

// Strict numeric parse: Number('') is 0, which would silently mean "0,0".
function parseCoordinate(raw, min, max) {
  if (raw === undefined || raw === null || String(raw).trim() === '') return null;
  const n = Number(raw);
  return Number.isFinite(n) && n >= min && n <= max ? n : null;
}

async function searchPlumbers(req, res, next) {
  try {
    const q = String(req.query.q || '').trim();
    const latValue = parseCoordinate(req.query.lat, -90, 90);
    const lngValue = parseCoordinate(req.query.lng, -180, 180);
    const hasCoords = latValue !== null && lngValue !== null;
    const radius = Math.min(Math.max(Number(req.query.radius) || 25, 1), 100);
    // Area names derived from the searcher's position (e.g. "Baneshwor,Kathmandu").
    // Used so plumbers who listed only a text service area, with no saved coordinates,
    // are still found instead of silently dropped from "near me".
    const areas = hasCoords
      ? String(req.query.area || '').split(',').map((v) => v.trim()).filter((v) => v.length >= 3 && v.length <= 60).slice(0, 5)
      : [];
    const service = String(req.query.service || '').trim();

    // geo: true  -> only plumbers that cover the searcher's position
    // geo: false -> every available plumber, nearest first (used when nothing is in range)
    const run = async (geo) => {
      const where = [`u.role = 'plumber'`, `u.status = 'active'`, `pp.available = 1`];
      const whereParams = [];
      if (verifiedSql()) where.push(verifiedSql().replace(/^ AND /, ''));

      if (q) {
        where.push(`(pp.location_name ILIKE ? OR pp.profession ILIKE ? OR u.name ILIKE ?)`);
        const term = `%${escapeLike(q)}%`;
        whereParams.push(term, term, term);
      }
      if (service) {
        // A service filter is a soft preference: match the trade or the bio, but a plumber who
        // listed only a generic profession such as "Plumber" still qualifies.
        where.push(`(pp.profession ILIKE ? OR pp.bio ILIKE ? OR pp.profession ILIKE ?)`);
        const term = `%${escapeLike(service)}%`;
        whereParams.push(term, term, '%plumb%');
      }

      let selectDistance = `NULL::float AS distance_km, FALSE AS area_match`;
      const selectParams = [];
      let order = '';
      if (hasCoords) {
        const distance = HAVERSINE_SQL;
        if (geo) {
          const areaClause = areas.length ? areas.map(() => `pp.location_name ILIKE ?`).join(' OR ') : 'FALSE';
          const areaParams = areas.map((v) => `%${escapeLike(v)}%`);
          where.push(`(
            (pp.latitude IS NOT NULL AND pp.longitude IS NOT NULL
              AND ${distance} <= ?
              AND (pp.service_radius_km IS NULL OR ${distance} <= pp.service_radius_km OR pp.can_travel = 1))
            OR ((pp.latitude IS NULL OR pp.longitude IS NULL) AND (${areaClause}))
          )`);
          whereParams.push(latValue, latValue, lngValue, radius, latValue, latValue, lngValue, ...areaParams);
        }
        selectDistance = `CASE WHEN pp.latitude IS NOT NULL AND pp.longitude IS NOT NULL THEN ${distance} END AS distance_km,
          (pp.latitude IS NULL OR pp.longitude IS NULL) AS area_match`;
        selectParams.push(latValue, latValue, lngValue);
        order = 'distance_km ASC NULLS LAST, ';
      }
      const sql = `
        SELECT ${profileFields},
          COALESCE(r.rating, 0) AS rating, COALESCE(r.review_count, 0) AS review_count,
          ${selectDistance}
        FROM users u
        LEFT JOIN plumber_profiles pp ON pp.user_id = u.id
        ${ratingJoin}
        WHERE ${where.join(' AND ')}
        ORDER BY ${order}pp.verified DESC, rating DESC, review_count DESC, u.name ASC
        LIMIT ${geo ? 30 : 12}`;
      const [rows] = await pool.query(sql, [...selectParams, ...whereParams]);
      return rows;
    };

    let rows = await run(true);
    let widened = false;
    if (!rows.length && hasCoords) { rows = await run(false); widened = rows.length > 0; }

    let platformTotal = null;
    if (!rows.length) {
      const [[t]] = await pool.query(`SELECT COUNT(*) AS total FROM users u JOIN plumber_profiles pp ON pp.user_id = u.id WHERE u.role = 'plumber' AND u.status = 'active'`);
      const [[a]] = await pool.query(`SELECT COUNT(*) AS total FROM users u JOIN plumber_profiles pp ON pp.user_id = u.id WHERE u.role = 'plumber' AND u.status = 'active' AND pp.available = 1`);
      platformTotal = { plumbers: Number(t.total), available: Number(a.total) };
    }

    // Never expose a plumber's exact saved coordinates to the public search.
    const plumbers = rows.map(({ latitude, longitude, email, phone, ...rest }) => ({
      ...rest,
      distance_km: rest.distance_km === null || rest.distance_km === undefined ? null : Math.round(Number(rest.distance_km) * 10) / 10,
      outside_area: widened,
    }));
    trackEvent('plumber_search', req.user?.id || null, { has_location: hasCoords, has_service_filter: Boolean(service), result_count: plumbers.length, widened });
    res.json({ plumbers, meta: { widened, radius_km: radius, searched_by_location: hasCoords, platform: platformTotal } });
  } catch (err) {
    next(err);
  }
}

// Public plumber profile — shown when a customer clicks through from search
// results. Deliberately omits email/phone (only shared once a booking exists)
// and includes real, recent reviews rather than just the aggregate rating.
async function getPublicProfile(req, res, next) {
  try {
    const [rows] = await pool.query(`
      SELECT
        u.id, u.name, u.created_at,
        pp.profession, pp.education, pp.certifications, pp.experience_years, pp.work_mode,
        pp.available, pp.location_name, pp.service_radius_km, pp.can_travel, pp.bio, COALESCE(pp.photo_url, u.photo_url) AS photo_url,
        pp.verified, pp.verified_at,
        COALESCE(r.rating, 0) AS rating,
        COALESCE(r.review_count, 0) AS review_count
      FROM users u
      LEFT JOIN plumber_profiles pp ON pp.user_id = u.id
      ${ratingJoin}
      WHERE u.id = ? AND u.role = 'plumber' AND u.status = 'active'${verifiedSql()}
      LIMIT 1
    `, [req.params.id]);
    if (!rows.length || !rows[0].profession) return res.status(404).json({ message: 'Plumber not found.' });

    const [reviews] = await pool.query(`
      SELECT rv.rating, rv.comment, rv.created_at, c.name AS customer_name, c.photo_url AS customer_photo
      FROM reviews rv JOIN users c ON c.id = rv.customer_id
      WHERE rv.plumber_id = ?
      ORDER BY rv.created_at DESC
      LIMIT 20
    `, [req.params.id]);

    const [[completedCount]] = await pool.query(
      "SELECT COUNT(*) AS total FROM bookings WHERE plumber_id = ? AND status IN ('completed','reviewed')",
      [req.params.id]
    );

    res.json({ profile: { ...rows[0], completed_jobs: completedCount.total }, reviews });
  } catch (err) {
    next(err);
  }
}

async function getMyProfile(req, res, next) {
  try {
    const [rows] = await pool.query(`
      SELECT
        ${profileFields},
        COALESCE(r.rating, 0) AS rating,
        COALESCE(r.review_count, 0) AS review_count
      FROM users u
      LEFT JOIN plumber_profiles pp ON pp.user_id = u.id
      ${ratingJoin}
      WHERE u.id = ?
      LIMIT 1
    `, [req.user.id]);
    res.json({ profile: rows[0] || null });
  } catch (err) {
    next(err);
  }
}

async function updateMyProfile(req, res, next) {
  try {
    const clean = sanitizeFields(req.body, ['profession', 'education', 'certifications', 'location_name', 'bio']);
    const {
      profession = '', education = '', certifications = '', experience_years = 0, work_mode = 'solo',
      available: availableInput = true, location_name = '', latitude = null, longitude = null,
      service_radius_km = 15, can_travel: canTravelInput = true, bio = ''
    } = clean;
    const profileErrors = validateProfileInput(clean);
    if (profileErrors.length) return res.status(400).json({ message: profileErrors[0], errors: profileErrors });
    let available, can_travel;
    try {
      available = parseBoolean(availableInput, true, 'Availability');
      can_travel = parseBoolean(canTravelInput, true, 'Travel preference');
    } catch (error) {
      return res.status(400).json({ message: error.message });
    }

    if (!profession.trim() || !location_name.trim()) {
      return res.status(400).json({ message: 'Profession and location are required.' });
    }
    if (!['solo', 'team'].includes(work_mode)) {
      return res.status(400).json({ message: 'Invalid work mode.' });
    }
    if (latitude !== null && latitude !== '' && (!Number.isFinite(Number(latitude)) || Number(latitude) < -90 || Number(latitude) > 90)) {
      return res.status(400).json({ message: 'Invalid latitude.' });
    }
    if (longitude !== null && longitude !== '' && (!Number.isFinite(Number(longitude)) || Number(longitude) < -180 || Number(longitude) > 180)) {
      return res.status(400).json({ message: 'Invalid longitude.' });
    }

    await pool.query(`
      INSERT INTO plumber_profiles
        (user_id, profession, education, certifications, experience_years, work_mode, available, location_name, latitude, longitude, service_radius_km, can_travel, bio, verified)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0)
      ON CONFLICT (user_id) DO UPDATE SET
        verified = CASE WHEN
          (plumber_profiles.profession, plumber_profiles.education, plumber_profiles.certifications,
           plumber_profiles.experience_years, plumber_profiles.work_mode, plumber_profiles.location_name,
           plumber_profiles.latitude, plumber_profiles.longitude, plumber_profiles.service_radius_km,
           plumber_profiles.can_travel, plumber_profiles.bio)
          IS DISTINCT FROM
          (EXCLUDED.profession, EXCLUDED.education, EXCLUDED.certifications,
           EXCLUDED.experience_years, EXCLUDED.work_mode, EXCLUDED.location_name,
           EXCLUDED.latitude, EXCLUDED.longitude, EXCLUDED.service_radius_km,
           EXCLUDED.can_travel, EXCLUDED.bio)
          THEN 0 ELSE plumber_profiles.verified END,
        verified_at = CASE WHEN
          (plumber_profiles.profession, plumber_profiles.education, plumber_profiles.certifications,
           plumber_profiles.experience_years, plumber_profiles.work_mode, plumber_profiles.location_name,
           plumber_profiles.latitude, plumber_profiles.longitude, plumber_profiles.service_radius_km,
           plumber_profiles.can_travel, plumber_profiles.bio)
          IS DISTINCT FROM
          (EXCLUDED.profession, EXCLUDED.education, EXCLUDED.certifications,
           EXCLUDED.experience_years, EXCLUDED.work_mode, EXCLUDED.location_name,
           EXCLUDED.latitude, EXCLUDED.longitude, EXCLUDED.service_radius_km,
           EXCLUDED.can_travel, EXCLUDED.bio)
          THEN NULL ELSE plumber_profiles.verified_at END,
        profession=EXCLUDED.profession, education=EXCLUDED.education, certifications=EXCLUDED.certifications,
        experience_years=EXCLUDED.experience_years, work_mode=EXCLUDED.work_mode, available=EXCLUDED.available,
        location_name=EXCLUDED.location_name, latitude=EXCLUDED.latitude, longitude=EXCLUDED.longitude,
        service_radius_km=EXCLUDED.service_radius_km, can_travel=EXCLUDED.can_travel, bio=EXCLUDED.bio
    `, [
      req.user.id, profession.trim(), education.trim(), certifications.trim(), Number(experience_years), work_mode,
      available ? 1 : 0, location_name.trim(), latitude === null || latitude === '' ? null : Number(latitude),
      longitude === null || longitude === '' ? null : Number(longitude), Number(service_radius_km),
      can_travel ? 1 : 0, bio.trim()
    ]);

    const [rows] = await pool.query(`
      SELECT
        ${profileFields},
        COALESCE(r.rating, 0) AS rating,
        COALESCE(r.review_count, 0) AS review_count
      FROM users u
      LEFT JOIN plumber_profiles pp ON pp.user_id = u.id
      ${ratingJoin}
      WHERE u.id = ?
      LIMIT 1
    `, [req.user.id]);

    res.json({ profile: rows[0] || null });
  } catch (err) {
    next(err);
  }
}

async function uploadProfilePhoto(req, res, next) {
  try {
    if (!req.file) return res.status(400).json({ message: 'No image was uploaded.' });
    const [existing] = await pool.query('SELECT photo_url FROM plumber_profiles WHERE user_id = ?', [req.user.id]);
    const photoUrl = await saveImage(req.file, 'plumber', req.user.id);

    await pool.query(
      `INSERT INTO plumber_profiles (user_id, profession, location_name, photo_url)
       VALUES (?, '', '', ?)
       ON CONFLICT (user_id) DO UPDATE SET photo_url = EXCLUDED.photo_url`,
      [req.user.id, photoUrl]
    );

    // Clean up the previous photo file so uploads don't accumulate forever.
    await deleteByUrl(existing[0]?.photo_url);

    res.json({ photo_url: photoUrl });
  } catch (err) {
    next(err);
  }
}

// Public, non-sensitive counts used for honest trust indicators on the marketing
// site (never fabricated numbers — this is the same principle the rest of the
// app follows: real data or no claim at all).
async function publicStats(req, res, next) {
  try {
    const [[verified]] = await pool.query(
      "SELECT COUNT(*) AS total FROM plumber_profiles WHERE verified = 1"
    );
    const [[completed]] = await pool.query(
      "SELECT COUNT(*) AS total FROM bookings WHERE status IN ('completed','reviewed')"
    );
    const [[areas]] = await pool.query(
      "SELECT COUNT(DISTINCT location_name) AS total FROM plumber_profiles WHERE verified = 1 AND location_name IS NOT NULL AND location_name <> ''"
    );
    const [[ratings]] = await pool.query(
      "SELECT ROUND(AVG(rating), 1) AS avg_rating, COUNT(*) AS total FROM reviews"
    );
    res.json({
      verifiedPlumbers: verified.total,
      completedBookings: completed.total,
      areasCovered: areas.total,
      averageRating: ratings.total > 0 ? Number(ratings.avg_rating) : null,
      totalReviews: ratings.total,
    });
  } catch (err) {
    next(err);
  }
}

module.exports = { searchPlumbers, getPublicProfile, getMyProfile, updateMyProfile, uploadProfilePhoto, publicStats };
