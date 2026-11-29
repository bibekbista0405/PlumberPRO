// Shared location helpers: a "best fix" geolocation reader and a reverse
// geocoder that returns a short, human place name plus area names for matching.

export const GOOD_ACCURACY_M = 80;      // stop waiting once we are this precise
export const ROUGH_ACCURACY_M = 2000;   // beyond this, tell the user the fix is rough

export class LocationError extends Error {
  constructor(code, message) { super(message); this.code = code; }
}

const messageFor = (err) => {
  if (!err) return 'We could not determine your location.';
  if (err.code === 1) return 'Location permission was denied. Allow it in your browser or app settings, or search by area instead.';
  if (err.code === 2) return 'Your device could not work out its position. Turn on GPS / Wi-Fi and try again, or search by area.';
  if (err.code === 3) return 'Finding your location took too long. Move to an open area, or search by area instead.';
  return 'We could not determine your location.';
};

// Watch for up to `timeoutMs`, keep the most accurate reading, and finish early
// once it is good enough. A single getCurrentPosition() often returns the first
// coarse (Wi-Fi/IP based) fix; watching lets GPS converge. onProgress receives
// each improving reading so the UI can show accuracy live.
export function getBestPosition({ goodAccuracy = GOOD_ACCURACY_M, timeoutMs = 12000, onProgress } = {}) {
  return new Promise((resolve, reject) => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      reject(new LocationError('unsupported', 'This browser does not support location lookup.'));
      return;
    }
    if (typeof window !== 'undefined' && window.isSecureContext === false) {
      reject(new LocationError('insecure', 'Browsers only allow location access on secure (https://) pages.'));
      return;
    }
    let best = null;
    let finished = false;
    let watchId = null;
    let timer = null;
    let lastError = null;

    const finish = (fn) => {
      if (finished) return;
      finished = true;
      if (watchId !== null) navigator.geolocation.clearWatch(watchId);
      clearTimeout(timer);
      fn();
    };
    const result = (p) => ({ lat: p.coords.latitude, lng: p.coords.longitude, accuracy: Math.round(p.coords.accuracy || 0), timestamp: p.timestamp });

    const fallbackLowAccuracy = () => {
      navigator.geolocation.getCurrentPosition(
        (p) => finish(() => resolve(result(p))),
        (e) => finish(() => reject(new LocationError(e.code, messageFor(e)))),
        { enableHighAccuracy: false, timeout: 8000, maximumAge: 60000 }
      );
    };

    watchId = navigator.geolocation.watchPosition(
      (p) => {
        // Ignore cached positions older than a minute: users move.
        if (Date.now() - p.timestamp > 60000) return;
        if (!best || p.coords.accuracy < best.coords.accuracy) {
          best = p;
          if (onProgress) onProgress(result(p));
        }
        if (best.coords.accuracy <= goodAccuracy) finish(() => resolve(result(best)));
      },
      (e) => {
        lastError = e;
        // Permission denied is final; other errors may recover while we keep watching.
        if (e.code === 1) finish(() => reject(new LocationError(1, messageFor(e))));
      },
      { enableHighAccuracy: true, timeout: timeoutMs, maximumAge: 0 }
    );

    timer = setTimeout(() => {
      if (best) finish(() => resolve(result(best)));
      else if (lastError && lastError.code === 1) finish(() => reject(new LocationError(1, messageFor(lastError))));
      else {
        if (watchId !== null) { navigator.geolocation.clearWatch(watchId); watchId = null; }
        fallbackLowAccuracy();
      }
    }, timeoutMs);
  });
}

export function describeAccuracy(meters) {
  if (!Number.isFinite(meters) || meters <= 0) return '';
  if (meters < 1000) return `±${Math.round(meters)} m`;
  return `±${(meters / 1000).toFixed(1)} km`;
}

export const isRoughFix = (meters) => Number(meters) > ROUGH_ACCURACY_M;

// OpenStreetMap Nominatim reverse lookup. Fails soft (returns null): the app
// still works with raw coordinates. The browser sends its own Referer, which
// satisfies Nominatim's usage policy for light, user-initiated lookups.
export async function reverseGeocode(lat, lng, { signal } = {}) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 7000);
  if (signal) signal.addEventListener('abort', () => ctrl.abort());
  try {
    const url = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&zoom=16&addressdetails=1&accept-language=en&lat=${lat}&lon=${lng}`;
    const res = await fetch(url, { signal: ctrl.signal, headers: { Accept: 'application/json' } });
    if (!res.ok) return null;
    const data = await res.json();
    const a = data.address || {};
    const local = a.suburb || a.neighbourhood || a.quarter || a.hamlet || a.village;
    const city = a.city || a.town || a.municipality || a.city_district || a.county;
    const district = a.state_district || a.county;
    const region = a.state;
    const label = [local, city, region].filter((v, i, arr) => v && arr.indexOf(v) === i).join(', ');
    // Names a plumber's free-text service area might contain, most specific first.
    const areas = [local, city, district, region]
      .filter((v) => v && v.length >= 3)
      .map((v) => v.replace(/\s+(Metropolitan City|Sub-Metropolitan City|Municipality|Rural Municipality|District|Province)$/i, '').trim())
      .filter((v, i, arr) => v && arr.indexOf(v) === i);
    return label ? { label, areas } : null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export const formatDistance = (km) => {
  const n = Number(km);
  if (!Number.isFinite(n)) return '';
  return n < 1 ? `${Math.max(50, Math.round((n * 1000) / 50) * 50)} m away` : `${n.toFixed(1)} km away`;
};
