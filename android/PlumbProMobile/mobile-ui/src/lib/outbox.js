// Offline outbox: actions that can safely wait (chat messages, photos/videos, reviews, feedback) are stored
// on the device and sent automatically when the connection is back. New bookings are NOT queued: they need
// a live availability check, so the app tells the person to reconnect instead.
import { api, ApiError } from './api';

const DB = 'plumbpro-outbox'; const STORE = 'items';
let dbp = null;
const open = () => dbp || (dbp = new Promise((res, rej) => {
  if (!window.indexedDB) { rej(new Error('no idb')); return; }
  const r = indexedDB.open(DB, 1);
  r.onupgradeneeded = () => r.result.createObjectStore(STORE, { keyPath: 'id', autoIncrement: true });
  r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
}));
const tx = async (mode, fn) => { const db = await open(); return new Promise((res, rej) => { const t = db.transaction(STORE, mode); const out = fn(t.objectStore(STORE)); t.oncomplete = () => res(out?.result); t.onerror = () => rej(t.error); }); };
const all = () => tx('readonly', (s) => s.getAll()).catch(() => []);
const emit = async (name = 'pp:outbox', detail) => { const n = (await all()).length; window.dispatchEvent(new CustomEvent(name, { detail: { count: n, ...(detail || {}) } })); return n; };

export const isOfflineError = (e) => e instanceof ApiError ? (e.status === 0 || e.status === 503 && e.retryable) : false;

export async function enqueue(item, who) {
  await tx('readwrite', (s) => s.add({ ...item, who, createdAt: Date.now(), tries: 0 }));
  await emit(); schedule();
}
export const pendingCount = async (who) => (await all()).filter((i) => !who || i.who === who).length;

const handlers = {
  message: (i) => api.sendMessage(i.bookingId, i.message),
  chatMedia: async (i) => { const up = i.kind === 'video' ? await api.uploadVideo(i.file) : await api.uploadChatImage(i.file); return api.sendMessage(i.bookingId, i.message || '', up.url); },
  chatAudio: async (i) => { const up = await api.uploadAudio(i.file); return api.sendMessage(i.bookingId, '', up.url, i.ms); },
  bookingMedia: async (i) => { const up = i.kind === 'video' ? await api.uploadVideo(i.file) : await api.uploadChatImage(i.file); return api.addBookingMedia(i.bookingId, up.url); },
  review: (i) => (i.role === 'plumber' ? api.createCustomerReview(i.body) : api.createReview(i.body)),
  feedback: (i) => api.submitFeedback(i.body),
};

let running = false; let timer = null;
export async function flush() {
  if (running || (typeof navigator !== 'undefined' && navigator.onLine === false)) return;
  running = true;
  try {
    const items = (await all()).sort((a, b) => a.id - b.id);
    for (const it of items) {
      try { await handlers[it.type](it); await tx('readwrite', (s) => s.delete(it.id)); await emit('pp:outbox', { sent: it.type, bookingId: it.bookingId }); }
      catch (e) {
        if (isOfflineError(e)) break;                       // still no connection: keep everything, try later
        // The server said no (booking closed, file refused…): drop it and tell the person once.
        await tx('readwrite', (s) => s.delete(it.id));
        window.dispatchEvent(new CustomEvent('pp:outbox-fail', { detail: { type: it.type, message: e?.message || 'A queued item could not be sent.' } }));
        await emit();
      }
    }
  } finally { running = false; }
  if ((await all()).length) schedule();
}
function schedule() { clearTimeout(timer); timer = setTimeout(flush, 15000); }

let started = false;
export function startOutbox() {
  if (started) return; started = true;
  window.addEventListener('online', () => flush());
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') flush(); });
  emit().then((n) => { if (n) flush(); });
}

export const queuedFor = async (bookingId) => (await all()).filter((i) => i.bookingId === bookingId && (i.type === 'message' || i.type === 'chatMedia')).sort((a, b) => a.id - b.id);
