// Native push (Firebase Cloud Messaging) via @capacitor/push-notifications.
// Compiled in only when android/app/google-services.json exists; otherwise every call is a safe no-op
// and the app falls back to polling for notifications.
import { PushNotifications } from '@capacitor/push-notifications';
import { isNative } from './native';
import { api } from './api';

export const pushAvailable = typeof __PUSH__ !== 'undefined' && __PUSH__ && isNative;
let token = null;
let wired = false;
const emit = (name, detail) => window.dispatchEvent(new CustomEvent(name, { detail }));

function wire() {
  if (wired) return; wired = true;
  PushNotifications.addListener('registration', async (t) => {
    token = t.value;
    try { await api.registerDevice(token); } catch { /* retried on next launch */ }
  });
  PushNotifications.addListener('registrationError', () => { /* Firebase not configured on this build */ });
  PushNotifications.addListener('pushNotificationReceived', (n) => emit('pp:push', { title: n.title, body: n.body, data: n.data || {} }));
  PushNotifications.addListener('pushNotificationActionPerformed', (a) => emit('pp:push-open', { data: a.notification?.data || {} }));
  PushNotifications.createChannel({ id: 'plumbpro_default', name: 'Bookings & messages', description: 'Job updates, requests and chat messages', importance: 5, visibility: 1, vibration: true }).catch(() => {});
}

// 'granted' | 'denied' | 'prompt' | 'unavailable'
export async function pushStatus() {
  if (!pushAvailable) return 'unavailable';
  try { return (await PushNotifications.checkPermissions()).receive; } catch { return 'unavailable'; }
}

// ask=false: only register when permission was already granted (used right after login)
export async function enablePush({ ask = true } = {}) {
  if (!pushAvailable) return 'unavailable';
  try {
    wire();
    let status = (await PushNotifications.checkPermissions()).receive;
    if (status === 'prompt' || status === 'prompt-with-rationale') { if (!ask) return status; status = (await PushNotifications.requestPermissions()).receive; }
    if (status === 'granted') await PushNotifications.register();
    return status;
  } catch { return 'unavailable'; }
}

// Call while still signed in so the server can forget this device.
export async function disablePush() {
  if (!pushAvailable) return;
  try { if (token) await api.removeDevice(token); await PushNotifications.unregister(); } catch { /* ignore */ }
  token = null;
}
