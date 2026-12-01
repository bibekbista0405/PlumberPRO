// Optional error monitoring: if @sentry/node is installed and SENTRY_DSN is
// set, errors get reported there too. Completely inert otherwise — nothing
// breaks if the package isn't installed or the DSN isn't configured.
let Sentry = null;
if (process.env.SENTRY_DSN) {
  try {
    Sentry = require('@sentry/node');
    Sentry.init({ dsn: process.env.SENTRY_DSN, environment: process.env.NODE_ENV || 'development' });
  } catch {
    Sentry = null;
  }
}

const { isTransientDbError } = require('../config/db');

function notFound(req, res) {
  res.status(404).json({ message: `Route ${req.method} ${req.originalUrl} not found.` });
}

// Structured JSON logs (one line per error) — grep-able, and ready to ship to
// any log aggregator (CloudWatch, Loki, a hosted logging service) without
// changing this code, since it's already just structured stdout.
function errorHandler(err, req, res, next) {
  if (err && err.name === 'MulterError') {
    err.status = err.code === 'LIMIT_FILE_SIZE' ? 413 : 400;
    if (err.code === 'LIMIT_FILE_SIZE') err.message = 'That image is too large. Please choose a smaller photo (max 4MB).';
    else if (err.code === 'LIMIT_UNEXPECTED_FILE') err.message = 'Unexpected upload field.';
  } else if (err && /^Only JPG, PNG, or WEBP/.test(err.message || '')) {
    err.status = 400;
  }
  const transient = isTransientDbError(err);
  const status = transient ? 503 : (err.status || 500);
  const entry = {
    level: 'error',
    time: new Date().toISOString(),
    method: req.method,
    path: req.originalUrl,
    status,
    message: err.message,
    userId: req.user?.id || null,
    ...(process.env.NODE_ENV !== 'production' ? { stack: err.stack } : {}),
  };
  console.error(JSON.stringify(entry));
  if (Sentry && status >= 500) Sentry.captureException(err);
  if (res.headersSent) return next(err);
  // Never show internals (SQL, connection-slot or stack messages) to users.
  // 4xx messages are written for users on purpose; 5xx messages are replaced.
  if (transient) {
    res.set('Retry-After', '3');
    return res.status(503).json({ code: 'SERVICE_BUSY', retryable: true, message: 'We’re a little busy right now. Please try again in a few seconds.' });
  }
  if (status >= 500) return res.status(status).json({ code: 'SERVER_ERROR', retryable: false, message: 'Something went wrong on our side. Please try again, and contact support if it keeps happening.' });
  res.status(status).json({ message: err.message || 'Request failed.' });
}

module.exports = { notFound, errorHandler };
