const crypto = require('crypto');
const { pool } = require('../config/db');

// Durable image storage in PostgreSQL. Disk storage does not survive on
// serverless hosts (Vercel's filesystem is temporary and not shared between
// instances), which made uploaded photos disappear. Images are small (the app
// resizes them in the browser first), so bytea rows are a good fit and need no
// extra vendor. Each image gets an unguessable token used in its URL.
const URL_PREFIX = '/api/images/';
let tableReady = null;

function ensureTable() {
  if (!tableReady) {
    tableReady = pool.query(`
      CREATE TABLE IF NOT EXISTS stored_images (
        id SERIAL PRIMARY KEY,
        token VARCHAR(64) NOT NULL UNIQUE,
        kind VARCHAR(30) NOT NULL,
        owner_id INTEGER,
        mime_type VARCHAR(50) NOT NULL,
        size_bytes INTEGER NOT NULL,
        data BYTEA NOT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )`).catch((err) => { tableReady = null; throw err; });
  }
  return tableReady;
}

// Verify the bytes really are the image type the client claimed.
function sniffMime(buf) {
  if (!buf || buf.length < 12) return null;
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'image/jpeg';
  if (buf.slice(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'image/png';
  if (buf.slice(0, 4).toString('ascii') === 'RIFF' && buf.slice(8, 12).toString('ascii') === 'WEBP') return 'image/webp';
  return null;
}

async function saveImage(file, kind, ownerId) {
  const mime = sniffMime(file && file.buffer);
  if (!mime) {
    const err = new Error('That file is not a valid JPG, PNG or WEBP image.');
    err.status = 400;
    throw err;
  }
  await ensureTable();
  const token = crypto.randomBytes(18).toString('hex');
  await pool.query(
    'INSERT INTO stored_images (token, kind, owner_id, mime_type, size_bytes, data) VALUES (?, ?, ?, ?, ?, ?)',
    [token, kind, ownerId, mime, file.buffer.length, file.buffer]
  );
  return `${URL_PREFIX}${token}`;
}

async function deleteByUrl(url) {
  if (!url || !String(url).startsWith(URL_PREFIX)) return;
  const token = String(url).slice(URL_PREFIX.length);
  if (!/^[a-f0-9]{36}$/.test(token)) return;
  try { await ensureTable(); await pool.query('DELETE FROM stored_images WHERE token = ?', [token]); } catch { /* best effort */ }
}

async function getImage(token) {
  if (!/^[a-f0-9]{36}$/.test(String(token))) return null;
  await ensureTable();
  const [rows] = await pool.query('SELECT mime_type, data FROM stored_images WHERE token = ?', [token]);
  return rows[0] || null;
}

module.exports = { saveImage, deleteByUrl, getImage, URL_PREFIX };
