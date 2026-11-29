export const STATUS = {
  pending: { label: 'Finding a plumber', tone: 'amber', step: 0 },
  assigned: { label: 'Awaiting plumber', tone: 'amber', step: 0 },
  confirmed: { label: 'Confirmed', tone: 'teal', step: 1 },
  on_the_way: { label: 'On the way', tone: 'blue', step: 2 },
  arrived: { label: 'Arrived', tone: 'blue', step: 3 },
  in_progress: { label: 'In progress', tone: 'blue', step: 3 },
  completed: { label: 'Completed', tone: 'green', step: 4 },
  reviewed: { label: 'Reviewed', tone: 'green', step: 4 },
  cancelled: { label: 'Cancelled', tone: 'red', step: -1 },
  rejected: { label: 'Declined', tone: 'red', step: -1 },
  expired: { label: 'Expired', tone: 'gray', step: -1 },
};
export const TRACK = [
  { key: 'requested', label: 'Requested' }, { key: 'confirmed', label: 'Confirmed' },
  { key: 'on_the_way', label: 'On the way' }, { key: 'in_progress', label: 'Working' }, { key: 'completed', label: 'Done' },
];
export const isActive = (s) => !['completed', 'reviewed', 'cancelled', 'rejected', 'expired'].includes(s);

const dateOnly = (v) => { const s = String(v || '').slice(0, 10); const [y, m, d] = s.split('-').map(Number); return y ? new Date(y, m - 1, d) : null; };
export function fmtDate(v) {
  const d = dateOnly(v); if (!d) return '';
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const diff = Math.round((d - today) / 86400000);
  if (diff === 0) return 'Today'; if (diff === 1) return 'Tomorrow';
  return d.toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' });
}
export function fmtTime(v) {
  const m = /^(\d{1,2}):(\d{2})/.exec(String(v || '')); if (!m) return '';
  const h = Number(m[1]); return `${((h + 11) % 12) + 1}:${m[2]} ${h >= 12 ? 'PM' : 'AM'}`;
}
export function timeAgo(v) {
  const t = new Date(v).getTime(); if (!t) return '';
  const s = Math.max(0, (Date.now() - t) / 1000);
  if (s < 60) return 'now'; if (s < 3600) return `${Math.floor(s / 60)}m`;
  if (s < 86400) return `${Math.floor(s / 3600)}h`; if (s < 604800) return `${Math.floor(s / 86400)}d`;
  return new Date(t).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
}
export const initials = (n) => String(n || '?').trim().split(/\s+/).slice(0, 2).map((x) => x[0]?.toUpperCase()).join('') || '?';
export function formatDistance(km) {
  const n = Number(km); if (!Number.isFinite(n)) return '';
  if (n < 1) return `${Math.max(50, Math.round((n * 1000) / 50) * 50)} m`;
  return `${n.toFixed(n < 10 ? 1 : 0)} km`;
}
export const toISODate = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const greeting = () => { const h = new Date().getHours(); return h < 5 ? 'Late night' : h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening'; };
