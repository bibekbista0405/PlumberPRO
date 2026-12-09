// Backend client for the PlumbPro app. One place for the base URL, the auth token and errors.
const TOKEN_KEY = 'plumbpro_token';

function normalizeBase(value) {
  const v = String(value || '').trim().replace(/\/+$/, '');
  if (!v) return '/api';
  return /\/api$/i.test(v) ? v : `${v}/api`;
}
export const API_BASE = normalizeBase(typeof __API_URL__ !== 'undefined' ? __API_URL__ : '');

export const tokenStore = {
  get() { try { return localStorage.getItem(TOKEN_KEY); } catch { return null; } },
  set(t) { try { localStorage.setItem(TOKEN_KEY, t); } catch { /* ignore */ } },
  clear() { try { localStorage.removeItem(TOKEN_KEY); } catch { /* ignore */ } },
};

let onUnauthorized = () => {};
export const setUnauthorizedHandler = (fn) => { onUnauthorized = fn; };

export function assetUrl(url) {
  if (!url) return '';
  const v = String(url);
  if (/^(https?:|data:|blob:)/i.test(v)) return v;
  if (!v.startsWith('/')) return v;
  try { return new URL(v, new URL(API_BASE, window.location.origin).origin).toString(); } catch { return v; }
}

export class ApiError extends Error {
  constructor(message, status, retryable = false) { super(message); this.status = status; this.retryable = retryable; }
}

const FRIENDLY = {
  busy: 'PlumbPro is a little busy right now. Please try again in a few seconds.',
  network: 'Can’t reach PlumbPro. Check your internet connection and try again.',
  timeout: 'This is taking too long. Please try again.',
  server: 'Something went wrong on our side. Please try again in a moment.',
};
// Database / infrastructure text must never reach the screen.
const TECHNICAL = /SUPERUSER|connection slots|too many (clients|connections)|ECONN|ETIMEDOUT|relation ".*"|syntax error at|violates .* constraint|column ".*"|\bSQL\b|timeout exceeded when trying to connect|Connection terminated|FUNCTION_INVOCATION|Internal Server Error/i;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const TIMEOUT_MS = 25000;

async function once(path, { method, body, form, raw, auth, signal }) {
  const headers = { 'ngrok-skip-browser-warning': 'true' };
  if (raw) headers['Content-Type'] = 'application/octet-stream';
  else if (!form && body !== undefined) headers['Content-Type'] = 'application/json';
  const token = tokenStore.get();
  if (auth && token) headers.Authorization = `Bearer ${token}`;
  const ctrl = new AbortController();
  const onAbort = () => ctrl.abort();
  if (signal) { if (signal.aborted) ctrl.abort(); else signal.addEventListener('abort', onAbort, { once: true }); }
  // uploads get longer than ordinary calls
  const timer = setTimeout(() => ctrl.abort('timeout'), form || raw ? 90000 : TIMEOUT_MS);
  let res;
  try {
    res = await fetch(`${API_BASE}/${String(path).replace(/^\/+/, '')}`, {
      method, headers, signal: ctrl.signal,
      body: raw || form || (body !== undefined ? JSON.stringify(body) : undefined),
    });
  } catch (e) {
    if (signal?.aborted) throw e; // caller cancelled: let it through untouched
    throw new ApiError(e?.name === 'AbortError' ? FRIENDLY.timeout : FRIENDLY.network, 0, true);
  } finally { clearTimeout(timer); signal?.removeEventListener('abort', onAbort); }
  const type = res.headers.get('content-type') || '';
  const data = type.includes('application/json') ? await res.json().catch(() => ({})) : null;
  const transient = [502, 503, 504].includes(res.status) || data?.retryable === true;
  if (data === null) throw new ApiError(res.ok ? 'Unexpected response from the server.' : (transient ? FRIENDLY.busy : FRIENDLY.server), res.status, transient);
  if (!res.ok) {
    if (res.status === 401 && auth && token) onUnauthorized();
    let message = data.message || 'Something went wrong. Please try again.';
    if (res.status >= 500 || TECHNICAL.test(message)) message = transient ? FRIENDLY.busy : FRIENDLY.server;
    const err = new ApiError(message, res.status, transient);
    err.retryAfter = Number(res.headers.get('retry-after')) || 0;
    throw err;
  }
  return data;
}

export async function request(path, { method = 'GET', body, form, raw, auth = true, signal } = {}) {
  // Reads are retried quietly (the user just sees a spinner); a write is never silently repeated.
  const tries = method === 'GET' ? 4 : 1;
  for (let i = 0; ; i++) {
    try { return await once(path, { method, body, form, raw, auth, signal }); }
    catch (e) {
      if (!(e instanceof ApiError) || !e.retryable || i >= tries - 1 || signal?.aborted) throw e;
      await sleep(Math.min(4000, e.retryAfter ? e.retryAfter * 1000 : 500 * 2 ** i) + Math.random() * 250);
    }
  }
}

export const api = {
  login: (email, password) => request('auth/login', { method: 'POST', body: { email, password }, auth: false }),
  register: (payload) => request('auth/register', { method: 'POST', body: payload, auth: false }),
  me: () => request('auth/me'),
  settings: () => request('settings/public', { auth: false }),
  services: () => request('services', { auth: false }),
  searchPlumbers: (params) => {
    const q = new URLSearchParams();
    Object.entries(params || {}).forEach(([k, v]) => { if (v !== undefined && v !== null && v !== '') q.set(k, v); });
    return request(`plumbers/search?${q}`, { auth: false });
  },
  plumber: (id) => request(`plumbers/${id}`, { auth: false }),
  stats: () => request('plumbers/stats', { auth: false }),
  myProfile: () => request('plumbers/me'),
  updateMyProfile: (body) => request('plumbers/me', { method: 'PATCH', body }),
  uploadMyAvatar: (file) => { const f = new FormData(); f.append('photo', file); return request('auth/me/photo', { method: 'POST', form: f }); },
  removeMyAvatar: () => request('auth/me/photo', { method: 'DELETE' }),
  uploadMyPhoto: (file) => { const f = new FormData(); f.append('photo', file); return request('plumbers/me/photo', { method: 'POST', form: f }); },
  createBooking: (body) => request('bookings', { method: 'POST', body }),
  myBookings: () => request('bookings/my'),
  plumberBookings: () => request('bookings/plumber'),
  booking: (id) => request(`bookings/${id}`),
  cancelBooking: (id) => request(`bookings/${id}/cancel`, { method: 'PATCH' }),
  plumberUpdateBooking: (id, status) => request(`bookings/${id}/plumber`, { method: 'PATCH', body: { status } }),
  uploadBookingPhoto: (id, file) => { const f = new FormData(); f.append('photo', file); return request(`bookings/${id}/photo`, { method: 'POST', form: f }); },
  uploadCompletionPhoto: (id, file) => { const f = new FormData(); f.append('photo', file); return request(`bookings/${id}/completion-photo`, { method: 'POST', form: f }); },
  conversations: () => request('messages'),
  messages: (bookingId) => request(`messages/${bookingId}`),
  sendMessage: (bookingId, message, attachment_url, attachment_ms) => request(`messages/${bookingId}`, { method: 'POST', body: { message, ...(attachment_url ? { attachment_url } : {}), ...(attachment_ms ? { attachment_ms } : {}) } }),
  uploadChatImage: (file) => { const f = new FormData(); f.append('photo', file); return request('media/image', { method: 'POST', form: f }); },
  // Videos go up in 3 MB pieces (the host limits one request to ~4.5 MB); each piece is retried on its own.
  uploadChatImageRaw: (file) => request('media/image', { method: 'PUT', raw: file }),
  // Booking photo with two independent transports: multipart first, then raw bytes + booking media.
  uploadBookingPhotoSafe: async (id, file) => {
    try { return await api.uploadBookingPhoto(id, file); }
    catch (first) {
      if (first instanceof ApiError && (first.status === 0 || first.status === 401)) throw first;
      const up = await api.uploadChatImageRaw(file);
      await api.addBookingMedia(id, up.url);
      return { photo_url: up.url };
    }
  },
  uploadVideo: async (file, onProgress) => {
    const init = await request('media/video/init', { method: 'POST', body: { size: file.size } });
    for (let i = 0; i < init.total_chunks; i += 1) {
      const part = file.slice(i * init.chunk_bytes, Math.min(file.size, (i + 1) * init.chunk_bytes));
      for (let attempt = 0; ; attempt += 1) {
        try { await request(`media/video/${init.token}/${i}`, { method: 'PUT', raw: part }); break; }
        catch (e) { if (attempt >= 2 || (e.status && e.status < 500 && e.status !== 0)) throw e; await new Promise((r) => setTimeout(r, 700 * (attempt + 1))); }
      }
      onProgress?.((i + 1) / init.total_chunks);
    }
    return request(`media/video/${init.token}/complete`, { method: 'POST' });
  },
  uploadAudio: async (blob) => {
    const init = await request('media/audio/init', { method: 'POST', body: { size: blob.size } });
    for (let i = 0; i < init.total_chunks; i += 1) {
      const part = blob.slice(i * init.chunk_bytes, Math.min(blob.size, (i + 1) * init.chunk_bytes));
      for (let attempt = 0; ; attempt += 1) {
        try { await request(`media/audio/${init.token}/${i}`, { method: 'PUT', raw: part }); break; }
        catch (e) { if (attempt >= 2 || (e.status && e.status < 500 && e.status !== 0)) throw e; await new Promise((r) => setTimeout(r, 700 * (attempt + 1))); }
      }
    }
    return request(`media/audio/${init.token}/complete`, { method: 'POST' });
  },
  emergency: (body) => request('live/emergency', { method: 'POST', body }),
  openEmergencies: () => request('live/emergency/open'),
  acceptEmergency: (id) => request(`live/emergency/${id}/accept`, { method: 'POST' }),
  postLocation: (id, body) => request(`live/${id}/location`, { method: 'POST', body }),
  tracking: (id) => request(`live/${id}/tracking`),
  addBookingMedia: (id, url) => request(`bookings/${id}/media`, { method: 'POST', body: { url } }),
  pendingReviews: () => request('reviews/pending'),
  bookingReviews: (id) => request(`reviews/booking/${id}`),
  createCustomerReview: (body) => request('reviews/customer', { method: 'POST', body }),
  submitFeedback: (body) => request('feedback', { method: 'POST', body }),
  myFeedback: () => request('feedback/mine'),
  unreadCount: () => request('messages/unread-count'),
  registerDevice: (token) => request('push/device', { method: 'POST', body: { token, platform: 'android' } }),
  removeDevice: (token) => request('push/device/remove', { method: 'POST', body: { token } }),
  notifications: () => request('notifications'),
  readNotification: (id) => request(`notifications/${id}/read`, { method: 'PATCH' }),
  readAllNotifications: () => request('notifications/read-all', { method: 'PATCH' }),
  reviewable: (plumberId) => request(`reviews/reviewable/${plumberId}`),
  createReview: (body) => request('reviews', { method: 'POST', body }),
};
