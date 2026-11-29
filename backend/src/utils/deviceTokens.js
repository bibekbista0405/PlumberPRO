// Android/iOS app push tokens (Firebase Cloud Messaging registration tokens).
// The table is created on first use, so a fresh deploy works before the migration is run by hand.
const { pool } = require('../config/db');

let ready = false;
async function ensureTable() {
  if (ready) return;
  await pool.query(`CREATE TABLE IF NOT EXISTS device_tokens (
    id SERIAL PRIMARY KEY,
    user_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    token VARCHAR(512) NOT NULL UNIQUE,
    platform VARCHAR(20) NOT NULL DEFAULT 'android',
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
  )`);
  await pool.query('CREATE INDEX IF NOT EXISTS idx_device_tokens_user ON device_tokens (user_id)');
  ready = true;
}

async function saveToken(userId, token, platform = 'android') {
  await ensureTable();
  await pool.query(
    `INSERT INTO device_tokens (user_id, token, platform) VALUES (?, ?, ?)
     ON CONFLICT (token) DO UPDATE SET user_id = EXCLUDED.user_id, platform = EXCLUDED.platform, updated_at = CURRENT_TIMESTAMP`,
    [userId, token, platform]
  );
}
async function deleteToken(userId, token) {
  await ensureTable();
  await pool.query('DELETE FROM device_tokens WHERE user_id = ? AND token = ?', [userId, token]);
}
async function deleteTokens(tokens) {
  if (!tokens.length) return;
  await ensureTable();
  await pool.query(`DELETE FROM device_tokens WHERE token IN (${tokens.map(() => '?').join(',')})`, tokens);
}
async function listTokens(userId) {
  await ensureTable();
  const [rows] = await pool.query('SELECT token FROM device_tokens WHERE user_id = ?', [userId]);
  return rows.map((r) => r.token);
}

module.exports = { ensureTable, saveToken, deleteToken, deleteTokens, listTokens };
