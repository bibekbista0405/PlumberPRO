// Firebase Cloud Messaging sender for the mobile app. Silent no-op until a service account is configured:
// set FIREBASE_SERVICE_ACCOUNT to the service-account JSON (raw JSON or base64 of it).
let messaging = null;
let attempted = false;

function loadServiceAccount() {
  const raw = (process.env.FIREBASE_SERVICE_ACCOUNT || '').trim();
  if (!raw) return null;
  try {
    const text = raw.startsWith('{') ? raw : Buffer.from(raw, 'base64').toString('utf8');
    const json = JSON.parse(text);
    if (json.private_key) json.private_key = String(json.private_key).replace(/\\n/g, '\n');
    return json;
  } catch (err) {
    console.error('FIREBASE_SERVICE_ACCOUNT is not valid JSON/base64 JSON:', err.message);
    return null;
  }
}

function getMessaging() {
  if (messaging || attempted) return messaging;
  attempted = true;
  const account = loadServiceAccount();
  if (!account) return null;
  try {
    const admin = require('firebase-admin');
    const app = admin.apps.length ? admin.app() : admin.initializeApp({ credential: admin.credential.cert(account) });
    messaging = admin.messaging(app);
  } catch (err) {
    console.error('Firebase Admin could not start:', err.message);
    messaging = null;
  }
  return messaging;
}

const isFcmEnabled = () => !!getMessaging();

// Returns the list of tokens FCM says are no longer valid so the caller can delete them.
async function sendToTokens(tokens, { title, body, url }) {
  const m = getMessaging();
  if (!m || !tokens.length) return [];
  const res = await m.sendEachForMulticast({
    tokens,
    notification: { title: String(title || 'PlumbPro').slice(0, 120), body: String(body || '').slice(0, 300) },
    data: { url: String(url || '/') },
    android: { priority: 'high', notification: { channelId: 'plumbpro_default', icon: 'ic_stat_plumbpro', color: '#0F6659', sound: 'default', defaultSound: true, defaultVibrateTimings: true, priority: 'high', visibility: 'public' } },
  });
  const dead = [];
  res.responses.forEach((r, i) => {
    const code = r.error?.code || '';
    if (!r.success && (code.includes('registration-token-not-registered') || code.includes('invalid-registration-token') || code.includes('invalid-argument'))) dead.push(tokens[i]);
  });
  return dead;
}

module.exports = { isFcmEnabled, sendToTokens };
