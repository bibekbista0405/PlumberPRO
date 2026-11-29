// Normalize the configured backend URL once at build time. The frontend
// environment variable may be supplied as either the backend origin or an
// origin already ending in /api; both forms resolve to exactly one /api path.
// This prevents malformed URLs such as https://host.vercel.app//auth/login
// and ensures requests match the Express routes mounted under /api.
function normalizeApiBase(value) {
  const configured = String(value || '/api').trim().replace(/\/+$/, '');
  if (!configured) return '/api';
  if (configured.startsWith('/')) {
    return configured === '/api' || configured.endsWith('/api')
      ? configured
      : `${configured}/api`;
  }

  const withoutTrailingSlash = configured.replace(/\/+$/, '');
  return /\/api$/i.test(withoutTrailingSlash)
    ? withoutTrailingSlash
    : `${withoutTrailingSlash}/api`;
}

const API_URL = normalizeApiBase(process.env.REACT_APP_API_URL);

// Server-relative asset paths (e.g. /api/images/<token>, legacy /uploads/...) must be
// loaded from the backend host. A bare relative path would resolve against the
// frontend origin, which is a different site when the two are deployed separately.
export function assetUrl(url) {
  if (!url) return url;
  const value = String(url);
  if (/^(https?:|data:|blob:)/i.test(value)) return value;
  if (!value.startsWith('/')) return value;
  try {
    return new URL(value, new URL(API_URL, window.location.origin).origin).toString();
  } catch { return value; }
}

const FRIENDLY = {
  busy: 'We’re a little busy right now. Please try again in a few seconds.',
  network: 'Can’t reach the server. Check your internet connection and try again.',
  timeout: 'The server is taking too long to respond. Please try again.',
  server: 'Something went wrong on our side. Please try again in a moment.',
};
// Raw database / infrastructure text must never reach a user.
const TECHNICAL = /SUPERUSER|connection slots|too many (clients|connections)|ECONN|ETIMEDOUT|relation ".*"|syntax error at|violates .* constraint|column ".*"|pg_|\bSQL\b|timeout exceeded when trying to connect|Connection terminated|FUNCTION_INVOCATION|Internal Server Error/i;

export class ApiError extends Error {
  constructor(message, { status = 0, retryable = false, code = '', retryAfter = 0 } = {}) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.retryable = retryable;
    this.code = code;
    this.retryAfter = retryAfter;
  }
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const REQUEST_TIMEOUT_MS = 25000;
// Identical GETs that are already in flight share one request. The dashboards fire many calls at
// once (and several tabs poll), so this keeps load on the API and the database down.
const inflight = new Map();

async function attempt(url, options, headers) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), REQUEST_TIMEOUT_MS);
  let response;
  try {
    response = await fetch(url, { ...options, headers, signal: options.signal || ctrl.signal });
  } catch (err) {
    clearTimeout(timer);
    if (err?.name === 'AbortError' && options.signal?.aborted) throw err;
    throw new ApiError(err?.name === 'AbortError' ? FRIENDLY.timeout : FRIENDLY.network, { retryable: true, code: err?.name === 'AbortError' ? 'TIMEOUT' : 'NETWORK' });
  }
  clearTimeout(timer);
  const contentType = response.headers.get('content-type') || '';
  const retryAfter = Number(response.headers.get('retry-after')) || 0;
  if (!contentType.includes('application/json')) {
    // An ngrok interstitial, a proxy error page or a platform error answered instead of the API.
    if (response.ok) throw new ApiError('The server returned an unexpected response. Please refresh the page and try again.', { status: response.status });
    const transient = [502, 503, 504].includes(response.status);
    throw new ApiError(transient ? FRIENDLY.busy : FRIENDLY.server, { status: response.status, retryable: transient, code: 'HTML_ERROR', retryAfter });
  }
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    let message = data.message || 'Something went wrong.';
    const transient = data.retryable === true || [502, 503, 504].includes(response.status);
    if (response.status >= 500 && (transient || TECHNICAL.test(message))) message = transient ? FRIENDLY.busy : FRIENDLY.server;
    else if (TECHNICAL.test(message)) message = FRIENDLY.server;
    const err = new ApiError(message, { status: response.status, retryable: transient, code: data.code || '' });
    err.retryAfter = retryAfter;
    throw err;
  }
  return data;
}

export async function apiRequest(path, options = {}) {
  const token = localStorage.getItem('plumbpro_token');
  const headers = {
    ...(options.body instanceof FormData ? {} : { 'Content-Type': 'application/json' }),
    // ngrok's free tier serves an HTML interstitial in front of tunnel URLs; this header skips it
    // (ignored by every other host).
    'ngrok-skip-browser-warning': 'true',
    ...(options.headers || {}),
  };
  if (token) headers.Authorization = `Bearer ${token}`;
  const normalizedPath = `/${String(path || '').replace(/^\/+/, '')}`;
  const url = `${API_URL}${normalizedPath}`;
  const method = String(options.method || 'GET').toUpperCase();
  const isGet = method === 'GET' && !options.signal;

  const run = async () => {
    // Only reads are retried automatically; a write is never silently repeated.
    const maxTries = method === 'GET' ? 4 : 1;
    for (let i = 0; ; i++) {
      try { return await attempt(url, options, headers); }
      catch (err) {
        if (!(err instanceof ApiError) || !err.retryable || i >= maxTries - 1) throw err;
        await sleep(Math.min(4000, (err.retryAfter ? err.retryAfter * 1000 : 500 * 2 ** i)) + Math.random() * 250);
      }
    }
  };

  if (!isGet) return run();
  const key = `${token || ''}|${url}`;
  if (inflight.has(key)) return inflight.get(key);
  const p = run().finally(() => inflight.delete(key));
  inflight.set(key, p);
  return p;
}

export { API_URL };
