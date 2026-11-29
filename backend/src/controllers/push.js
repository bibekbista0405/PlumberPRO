const { pool } = require('../config/db');
const { isPushEnabled } = require('../utils/push');
const { isFcmEnabled } = require('../utils/fcm');
const { saveToken, deleteToken } = require('../utils/deviceTokens');

async function status(req, res) {
  res.json({ enabled: isPushEnabled(), mobile: isFcmEnabled() });
}

async function subscribe(req, res, next) {
  try {
    const { endpoint, keys } = req.body;
    if (!endpoint || !keys?.p256dh || !keys?.auth) return res.status(400).json({ message: 'Invalid subscription.' });
    await pool.query(
      `INSERT INTO push_subscriptions (user_id, endpoint, p256dh, auth) VALUES (?, ?, ?, ?)
       ON CONFLICT (endpoint) DO UPDATE SET user_id = EXCLUDED.user_id, p256dh = EXCLUDED.p256dh, auth = EXCLUDED.auth`,
      [req.user.id, endpoint, keys.p256dh, keys.auth]
    );
    res.status(201).json({ message: 'Subscribed to push notifications.' });
  } catch (err) { next(err); }
}

async function unsubscribe(req, res, next) {
  try {
    const { endpoint } = req.body;
    if (endpoint) await pool.query('DELETE FROM push_subscriptions WHERE user_id = ? AND endpoint = ?', [req.user.id, endpoint]);
    res.json({ message: 'Unsubscribed.' });
  } catch (err) { next(err); }
}

async function registerDevice(req, res, next) {
  try {
    const token = String(req.body?.token || '').trim();
    const platform = ['android', 'ios'].includes(req.body?.platform) ? req.body.platform : 'android';
    if (token.length < 20 || token.length > 512) return res.status(400).json({ message: 'Invalid device token.' });
    await saveToken(req.user.id, token, platform);
    res.status(201).json({ message: 'Device registered for push notifications.' });
  } catch (err) { next(err); }
}

async function unregisterDevice(req, res, next) {
  try {
    const token = String(req.body?.token || '').trim();
    if (token) await deleteToken(req.user.id, token);
    res.json({ message: 'Device unregistered.' });
  } catch (err) { next(err); }
}

module.exports = { status, subscribe, unsubscribe, registerDevice, unregisterDevice };
