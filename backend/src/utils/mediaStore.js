const crypto = require('crypto');
const { pool } = require('../config/db');

// Chat / booking videos. Vercel limits a request or response body to ~4.5 MB, so a video is uploaded as
// a series of 3 MB chunks and stored in PostgreSQL, then streamed back with HTTP Range requests
// (each response is capped well below the limit). Images keep using utils/imageStore.
const CHUNK_BYTES = 3 * 1024 * 1024;
const MAX_VIDEO_BYTES = Math.max(1, Number(process.env.MEDIA_VIDEO_MAX_MB || 30)) * 1024 * 1024;
const MAX_AUDIO_BYTES = Math.max(1, Number(process.env.MEDIA_AUDIO_MAX_MB || 8)) * 1024 * 1024;
const MAX_RESPONSE_BYTES = 3 * 1024 * 1024;
const URL_PREFIX = '/api/media/';

let ready = null;
function ensureTables() {
  if (!ready) {
    ready = (async () => {
      await pool.query(`CREATE TABLE IF NOT EXISTS stored_media (
        id SERIAL PRIMARY KEY, token VARCHAR(64) NOT NULL UNIQUE, owner_id INTEGER NOT NULL, kind VARCHAR(20) NOT NULL DEFAULT 'video',
        mime_type VARCHAR(60) NOT NULL, size_bytes BIGINT NOT NULL, total_chunks INTEGER NOT NULL,
        status VARCHAR(12) NOT NULL DEFAULT 'uploading', created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP)`);
      await pool.query(`CREATE TABLE IF NOT EXISTS stored_media_chunks (
        id SERIAL PRIMARY KEY, token VARCHAR(64) NOT NULL, idx INTEGER NOT NULL, data BYTEA NOT NULL, UNIQUE (token, idx))`);
    })().catch((err) => { ready = null; throw err; });
  }
  return ready;
}

const fail = (status, message) => Object.assign(new Error(message), { status });

// Check the first bytes really are a video container (MP4/MOV/3GP or WebM/Matroska).
function sniffVideo(buf) {
  if (!buf || buf.length < 12) return null;
  if (buf.slice(4, 8).toString('ascii') === 'ftyp') {
    const brand = buf.slice(8, 12).toString('ascii');
    return brand.startsWith('qt') ? 'video/quicktime' : brand.startsWith('3g') ? 'video/3gpp' : 'video/mp4';
  }
  if (buf[0] === 0x1a && buf[1] === 0x45 && buf[2] === 0xdf && buf[3] === 0xa3) return 'video/webm';
  return null;
}

// Voice notes: Ogg/Opus, WebM, MP4/M4A/3GP, MP3, WAV, AMR. Returns the MIME to serve, or null.
function sniffAudio(buf) {
  if (!buf || buf.length < 12) return null;
  const a = buf.slice(0, 4).toString('ascii');
  if (a === 'OggS') return 'audio/ogg';
  if (buf[0] === 0x1a && buf[1] === 0x45 && buf[2] === 0xdf && buf[3] === 0xa3) return 'audio/webm';
  if (buf.slice(4, 8).toString('ascii') === 'ftyp') return buf.slice(8, 12).toString('ascii').startsWith('3g') ? 'audio/3gpp' : 'audio/mp4';
  if (a === 'RIFF' && buf.slice(8, 12).toString('ascii') === 'WAVE') return 'audio/wav';
  if (a.startsWith('ID3') || (buf[0] === 0xff && (buf[1] & 0xe0) === 0xe0)) return 'audio/mpeg';
  if (buf.slice(0, 6).toString('ascii') === '#!AMR\n') return 'audio/amr';
  return null;
}

async function initVideo(ownerId, sizeBytes, kind = 'video') {
  kind = kind === 'audio' ? 'audio' : 'video';
  const size = Number(sizeBytes);
  if (!Number.isFinite(size) || size <= 0) throw fail(400, 'The video file is empty.');
  if (kind === 'audio' && size > MAX_AUDIO_BYTES) throw fail(413, 'That voice note is too long. Please record a shorter one.');
  if (kind === 'video' && size > MAX_VIDEO_BYTES) throw fail(413, `That video is too large (max ${Math.round(MAX_VIDEO_BYTES / 1048576)} MB). Record a shorter clip.`);
  await ensureTables();
  const token = crypto.randomBytes(18).toString('hex');
  const total = Math.ceil(size / CHUNK_BYTES);
  await pool.query('INSERT INTO stored_media (token, owner_id, kind, mime_type, size_bytes, total_chunks) VALUES (?, ?, ?, ?, ?, ?)', [token, ownerId, kind, kind === 'audio' ? 'audio/webm' : 'video/mp4', size, total]);
  return { token, chunk_bytes: CHUNK_BYTES, total_chunks: total };
}

async function putChunk(ownerId, token, index, buffer) {
  await ensureTables();
  const [rows] = await pool.query('SELECT size_bytes, total_chunks, status FROM stored_media WHERE token = ? AND owner_id = ?', [token, ownerId]);
  if (!rows.length) throw fail(404, 'Upload not found.');
  const m = rows[0];
  if (m.status !== 'uploading') throw fail(409, 'This upload is already finished.');
  if (!Number.isInteger(index) || index < 0 || index >= m.total_chunks) throw fail(400, 'Bad chunk number.');
  const expected = index === m.total_chunks - 1 ? Number(m.size_bytes) - CHUNK_BYTES * (m.total_chunks - 1) : CHUNK_BYTES;
  if (!buffer || buffer.length !== expected) throw fail(400, 'Chunk size does not match what was announced. Please retry.');
  await pool.query('INSERT INTO stored_media_chunks (token, idx, data) VALUES (?, ?, ?) ON CONFLICT (token, idx) DO UPDATE SET data = EXCLUDED.data', [token, index, buffer]);
  return { received: index };
}

async function completeVideo(ownerId, token) {
  await ensureTables();
  const [rows] = await pool.query('SELECT size_bytes, total_chunks, status, kind FROM stored_media WHERE token = ? AND owner_id = ?', [token, ownerId]);
  if (!rows.length) throw fail(404, 'Upload not found.');
  const m = rows[0];
  const [[c]] = await pool.query('SELECT COUNT(*) AS n FROM stored_media_chunks WHERE token = ?', [token]);
  if (Number(c.n) !== m.total_chunks) throw fail(400, 'Some parts of the video did not arrive. Please try again.');
  const [first] = await pool.query('SELECT data FROM stored_media_chunks WHERE token = ? AND idx = 0', [token]);
  const isAudio = m.kind === 'audio';
  const mime = isAudio ? sniffAudio(first[0]?.data) : sniffVideo(first[0]?.data);
  if (!mime) {
    await removeMedia(token);
    throw fail(400, isAudio ? 'That is not a supported voice recording.' : 'That file is not a supported video (MP4, MOV, 3GP or WebM).');
  }
  await pool.query("UPDATE stored_media SET status = 'ready', mime_type = ? WHERE token = ?", [mime, token]);
  return { url: `${URL_PREFIX}${token}`, mime_type: mime, size_bytes: Number(m.size_bytes), type: isAudio ? 'audio' : 'video' };
}

async function removeMedia(token) {
  try { await pool.query('DELETE FROM stored_media_chunks WHERE token = ?', [token]); await pool.query('DELETE FROM stored_media WHERE token = ?', [token]); } catch { /* best effort */ }
}

// Does this URL point at finished media uploaded by this user?
async function ownsMedia(url, userId) {
  const s = String(url || '');
  if (s.startsWith('/api/images/')) {
    const token = s.slice('/api/images/'.length);
    if (!/^[a-f0-9]{36}$/.test(token)) return null;
    const [rows] = await pool.query('SELECT id FROM stored_images WHERE token = ? AND owner_id = ?', [token, userId]).catch(() => [[]]);
    return rows.length ? 'image' : null;
  }
  if (s.startsWith(URL_PREFIX)) {
    const token = s.slice(URL_PREFIX.length);
    if (!/^[a-f0-9]{36}$/.test(token)) return null;
    await ensureTables();
    const [rows] = await pool.query("SELECT kind FROM stored_media WHERE token = ? AND owner_id = ? AND status = 'ready'", [token, userId]);
    return rows.length ? (rows[0].kind === 'audio' ? 'audio' : 'video') : null;
  }
  return null;
}

async function readRange(token, rangeHeader) {
  if (!/^[a-f0-9]{36}$/.test(String(token))) return null;
  await ensureTables();
  const [rows] = await pool.query("SELECT mime_type, size_bytes FROM stored_media WHERE token = ? AND status = 'ready'", [token]);
  if (!rows.length) return null;
  const size = Number(rows[0].size_bytes);
  let start = 0; let end = size - 1; let partial = false;
  const m = /^bytes=(\d*)-(\d*)$/.exec(String(rangeHeader || ''));
  if (m && (m[1] !== '' || m[2] !== '')) {
    partial = true;
    if (m[1] === '') { start = Math.max(0, size - Number(m[2])); } else { start = Number(m[1]); if (m[2] !== '') end = Math.min(end, Number(m[2])); }
    if (start >= size || start > end) return { unsatisfiable: true, size };
  }
  if (end - start + 1 > MAX_RESPONSE_BYTES) { end = start + MAX_RESPONSE_BYTES - 1; partial = true; }
  const first = Math.floor(start / CHUNK_BYTES); const last = Math.floor(end / CHUNK_BYTES);
  const [chunks] = await pool.query('SELECT idx, data FROM stored_media_chunks WHERE token = ? AND idx BETWEEN ? AND ? ORDER BY idx', [token, first, last]);
  const joined = Buffer.concat(chunks.map((c) => c.data));
  const offset = start - first * CHUNK_BYTES;
  return { mime: rows[0].mime_type, size, start, end, partial, data: joined.subarray(offset, offset + (end - start + 1)) };
}

module.exports = { sniffAudio, initVideo, putChunk, completeVideo, readRange, ownsMedia, removeMedia, ensureTables, CHUNK_BYTES, MAX_VIDEO_BYTES, URL_PREFIX };
