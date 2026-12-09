// Pure distance / ETA helpers (no database), used by live tracking and emergency matching.
const R_KM = 6371;
const rad = (d) => (d * Math.PI) / 180;

const validLat = (v) => Number.isFinite(v) && v >= -90 && v <= 90;
const validLng = (v) => Number.isFinite(v) && v >= -180 && v <= 180;
// -> number | null. Rejects '', null, NaN and out-of-range values; (0,0) is treated as "no fix".
function parseCoord(v, kind) {
  if (v === null || v === undefined || v === '') return null;
  const n = Number(v);
  if (!(kind === 'lat' ? validLat(n) : validLng(n))) return null;
  return n;
}
const hasFix = (lat, lng) => lat !== null && lng !== null && !(lat === 0 && lng === 0);

function haversineKm(lat1, lng1, lat2, lng2) {
  const dLat = rad(lat2 - lat1); const dLng = rad(lng2 - lng1);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 2 * R_KM * Math.asin(Math.min(1, Math.sqrt(a)));
}

// Road distance is longer than the straight line; 1.35 is a typical urban factor.
const ROAD_FACTOR = 1.35;
const DEFAULT_SPEED_KMH = 25; // assumed for a plumber on a motorbike in town when no measured speed exists
// speedMps: measured speed in metres/second from the phone (optional). Ignored when it is below 5 km/h.
function etaMinutes(distanceKm, speedMps) {
  if (!Number.isFinite(distanceKm) || distanceKm < 0) return null;
  const measured = Number.isFinite(speedMps) ? speedMps * 3.6 : 0;
  const kmh = measured >= 5 ? Math.min(Math.max(measured, 8), 60) : DEFAULT_SPEED_KMH;
  return Math.max(1, Math.round(((distanceKm * ROAD_FACTOR) / kmh) * 60));
}

module.exports = { haversineKm, etaMinutes, parseCoord, hasFix, ROAD_FACTOR, DEFAULT_SPEED_KMH };
