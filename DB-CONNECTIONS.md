# "remaining connection slots are reserved for roles with the SUPERUSER attribute"

**What it means.** PostgreSQL has a fixed number of connection slots (small on Aiven's free/hobby plans). Every Vercel serverless instance opens its own pool, so many instances x a pool of 10 used up all the slots and the database refused new connections. Every API call then failed with a 500, which is why the admin dashboard showed 500s on `/admin/stats`, `/bookings/admin/all`, `/notifications`, and so on at the same moment.

**What changed**
- `backend/src/config/db.js`: on Vercel the pool defaults to 2 connections (`PGPOOL_MAX`), idle connections are released after 5 s, and getting a connection is retried with backoff (4 attempts) before giving up.
- `backend/src/middleware/error.js`: database/infrastructure errors become a friendly `503 {code:"SERVICE_BUSY", retryable:true}`. Other 5xx responses never include internal text. The real error is still logged on the server.
- Website (`src/api/apiClient.js`) and mobile app (`mobile-ui/src/lib/api.js`): reads (GET) retry quietly on 502/503/504, timeouts and network drops; writes are never repeated automatically. Technical text is replaced with a friendly message. Identical simultaneous GETs share one request.
- Admin dashboard: each section loads independently (one failure no longer blanks everything), assigning a plumber updates just that row instead of reloading nine endpoints, and unverified/unavailable plumbers are disabled in the assign list (the server only accepts verified + available ones).

**If it still happens**
1. Set `PGPOOL_MAX=1` or `2` on the backend Vercel project and redeploy.
2. In the Aiven console, create a **connection pool** (PgBouncer) and point `PGHOST`/`PGPORT`/`PGDATABASE` at it. This is the real fix for traffic growth.
3. Check the `/api/health` endpoint; it reports `database: unavailable` while slots are exhausted.

Note: the `401` on `/api/auth/login` in the console is a normal "wrong email or password" answer, not a bug.

---

# "I can't see any plumbers" - how plumber search works now

**Causes found**
1. Search, the public profile, booking and admin assignment all required `verified = 1`, so every newly registered plumber was invisible until an admin verified them (and editing key profile fields resets verification). The admin page already described verification as "a trust signal, not a visibility gate", so the backend contradicted it.
2. With "near me" the search only returned plumbers inside the radius, with nothing when no one was close; the app showed an empty list and no way forward.
3. A fresh database has no plumbers at all.

**What changed**
- Verification is now a badge: active + available plumbers are searchable and bookable, verified ones rank first. To require verification again set `REQUIRE_VERIFIED_PLUMBERS=true` on the backend.
- If nobody is within the radius, search returns the nearest plumbers (`meta.widened`, each flagged `outside_area`). If there are none at all, `meta.platform` says how many plumbers exist, so the app can say "No plumbers have joined yet".
- Booking: customers can pick a plumber or choose "Any available plumber" (the request goes to the admin queue as `pending`). The mobile wizard has a new "Who should come?" step; both apps and the website always offer "Book without choosing".
- Optional demo data for an empty database: `npm run seed:demo` in `backend` (6 clearly-labelled demo plumbers around Kathmandu; the password is printed once; `node scripts/seed-demo-plumbers.js --remove` deletes them).
