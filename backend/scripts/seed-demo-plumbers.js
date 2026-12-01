// Optional: fills an EMPTY database with clearly-labelled DEMO plumbers around Kathmandu valley so
// search, "near me" and booking can be tried end to end.  Real plumbers register through the app.
//   node scripts/seed-demo-plumbers.js           add the demo plumbers
//   node scripts/seed-demo-plumbers.js --remove  delete them again
// Demo accounts use @demo.plumbpro.local e-mail addresses and a random password printed once.
require('dotenv').config();
const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const { pool, testConnection } = require('../src/config/db');

// Approximate neighbourhood centres (decimal degrees).
const DEMO = [
  ['Ramesh Karki', 'Leak & Pipe Repair', 'Thamel, Kathmandu', 27.7154, 85.3123, 9, 1],
  ['Sunita Maharjan', 'Bathroom Fitting', 'Baneshwor, Kathmandu', 27.6915, 85.3420, 7, 1],
  ['Prakash Shrestha', 'Water Heater & Boiler', 'Patan, Lalitpur', 27.6644, 85.3188, 12, 1],
  ['Anil Tamang', 'Drain Cleaning', 'Koteshwor, Kathmandu', 27.6788, 85.3496, 5, 0],
  ['Kiran Thapa', 'General Plumbing', 'Bhaktapur', 27.6710, 85.4298, 8, 0],
  ['Bishnu Adhikari', 'Emergency Plumbing', 'Balaju, Kathmandu', 27.7340, 85.3040, 6, 1],
];
const domain = '@demo.plumbpro.local';

(async () => {
  try {
    await testConnection();
    if (process.argv.includes('--remove')) {
      const [r] = await pool.query(`DELETE FROM users WHERE email LIKE ?`, [`%${domain}`]);
      console.log(`Removed ${r.affectedRows ?? 'the'} demo plumber account(s).`);
      return;
    }
    const password = crypto.randomBytes(9).toString('base64url');
    const hash = await bcrypt.hash(password, 12);
    let added = 0;
    for (const [i, [name, profession, area, lat, lng, years, verified]] of DEMO.entries()) {
      const email = `demo.plumber${i + 1}${domain}`;
      const [exists] = await pool.query('SELECT id FROM users WHERE email = ?', [email]);
      if (exists.length) continue;
      const c = await pool.getConnection();
      try {
      await c.beginTransaction();
      const [u] = await c.query(
        `INSERT INTO users (name, email, phone, password_hash, role, status, terms_accepted_at) VALUES (?, ?, ?, ?, 'plumber', 'active', NOW())`,
        [name, email, `98410000${String(i + 1).padStart(2, '0')}`, hash]);
      await c.query(
        `INSERT INTO plumber_profiles (user_id, profession, education, experience_years, work_mode, available, location_name, latitude, longitude, service_radius_km, can_travel, bio, verified, verified_at)
         VALUES (?, ?, 'Demo profile', ?, 'solo', 1, ?, ?, ?, 15, 1, ?, ?, ?)`,
        [u.insertId, profession, years, area, lat, lng, `DEMO profile: ${profession.toLowerCase()} in ${area}.`, Boolean(verified), verified ? new Date() : null]);
      await c.commit(); added += 1;
      } catch (e) { await c.rollback(); throw e; } finally { c.release(); }
    }
    console.log(`Added ${added} demo plumber(s). Password for new demo accounts: ${added ? password : '(unchanged)'}`);
    console.log('Remove them later with: node scripts/seed-demo-plumbers.js --remove');
  } catch (e) { console.error(e); process.exitCode = 1; } finally { await pool.end(); }
})();
