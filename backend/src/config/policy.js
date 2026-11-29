// Verification is a trust badge, not a visibility gate: unverified plumbers can be found and booked
// (verified ones rank first and carry the badge). Set REQUIRE_VERIFIED_PLUMBERS=true to make
// verification mandatory for search, booking, assignment and accepting jobs.
const requireVerified = String(process.env.REQUIRE_VERIFIED_PLUMBERS || '').toLowerCase() === 'true';
const verifiedSql = (alias = 'pp') => (requireVerified ? ` AND ${alias}.verified = 1` : '');
module.exports = { requireVerified, verifiedSql };
