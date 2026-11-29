// Web Push is free (no SMS/payment gateway needed) — it's a browser-native
// API. It needs a VAPID key pair to identify your server to push services.
// Generate one with: node backend/scripts/generate-vapid-keys.js
// then set VAPID_PUBLIC_KEY / VAPID_PRIVATE_KEY in .env. Until then, this
// silently no-ops so nothing breaks.
const { isFcmEnabled, sendToTokens } = require('./fcm');
const { listTokens, deleteTokens } = require('./deviceTokens');

let webpush;
try {
  webpush = require('web-push');
} catch {
  webpush = null;
}

let configured = false;
function ensureConfigured() {
  if (configured || !webpush) return configured;
  const { VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, VAPID_CONTACT_EMAIL } = process.env;
  if (!VAPID_PUBLIC_KEY || !VAPID_PRIVATE_KEY) return false;
  webpush.setVapidDetails(
    `mailto:${VAPID_CONTACT_EMAIL || 'support@plumbpro.local'}`,
    VAPID_PUBLIC_KEY,
    VAPID_PRIVATE_KEY
  );
  configured = true;
  return true;
}

function isPushEnabled() {
  return ensureConfigured();
}

// Sends to every browser subscription and every mobile-app device token of a user; drops any
// endpoint/token the push service reports as gone so the tables don't accumulate dead rows.
async function sendWebPush(pool, userId, payload) {
  if (!ensureConfigured()) return;
  const [subs] = await pool.query('SELECT id, endpoint, p256dh, auth FROM push_subscriptions WHERE user_id = ?', [userId]);
  await Promise.all(subs.map(async (sub) => {
    try {
      await webpush.sendNotification(
        { endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth } },
        JSON.stringify(payload)
      );
    } catch (err) {
      if (err.statusCode === 404 || err.statusCode === 410) {
        await pool.query('DELETE FROM push_subscriptions WHERE id = ?', [sub.id]);
      }
    }
  }));
}

async function sendDevicePush(userId, payload) {
  if (!isFcmEnabled()) return;
  const tokens = await listTokens(userId);
  const dead = await sendToTokens(tokens, payload);
  await deleteTokens(dead);
}

async function sendPush(pool, userId, payload) {
  // Each channel is independent: one failing must not stop the other, or the caller.
  await Promise.allSettled([sendWebPush(pool, userId, payload), sendDevicePush(userId, payload)]);
}

module.exports = { sendPush, isPushEnabled };
