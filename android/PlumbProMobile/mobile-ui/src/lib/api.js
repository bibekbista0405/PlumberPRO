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
  constructor(message, status) { super(message); this.status = status; }
}

export async function request(path, { method = 'GET', body, form, auth = true, signal } = {}) {
  const headers = { 'ngrok-skip-browser-warning': 'true' };
  if (!form && body !== undefined) headers['Content-Type'] = 'application/json';
  const token = tokenStore.get();
  if (auth && token) headers.Authorization = `Bearer ${token}`;
  let res;
  try {
    res = await fetch(`${API_BASE}/${String(path).replace(/^\/+/, '')}`, {
      method, headers, signal,
      body: form || (body !== undefined ? JSON.stringify(body) : undefined),
    });
  } catch (e) {
    if (e?.name === 'AbortError') throw e;
    throw new ApiError('Can’t reach PlumbPro. Check your internet connection and try again.', 0);
  }
  const type = res.headers.get('content-type') || '';
  const data = type.includes('application/json') ? await res.json().catch(() => ({})) : null;
  if (data === null) throw new ApiError(res.ok ? 'Unexpected response from the server.' : `Server error (${res.status}).`, res.status);
  if (!res.ok) {
    if (res.status === 401 && auth && token) onUnauthorized();
    throw new ApiError(data.message || 'Something went wrong. Please try again.', res.status);
  }
  return data;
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
  sendMessage: (bookingId, message) => request(`messages/${bookingId}`, { method: 'POST', body: { message } }),
  unreadCount: () => request('messages/unread-count'),
  registerDevice: (token) => request('push/device', { method: 'POST', body: { token, platform: 'android' } }),
  removeDevice: (token) => request('push/device/remove', { method: 'POST', body: { token } }),
  notifications: () => request('notifications'),
  readNotification: (id) => request(`notifications/${id}/read`, { method: 'PATCH' }),
  readAllNotifications: () => request('notifications/read-all', { method: 'PATCH' }),
  reviewable: (plumberId) => request(`reviews/reviewable/${plumberId}`),
  createReview: (body) => request('reviews', { method: 'POST', body }),
};
