**Tag:** `v1.5.0`
**Target:** `main`
**Title:** PlumbPro v1.5.0: new launch screen, animated onboarding, full animations by default

---

## Highlights
PlumbPro v1.5.0 opens in Nepali, shows a new launch screen and a fully animated first-run intro, and runs every animation by default. It also carries everything from earlier releases: two-way ratings, photos and video in chat and bookings, alert sounds, offline sending, over-the-air updates, pictures for every service and every person, and an admin panel that no longer hammers the server.

## What's new in v1.5.0
- **Full animations really are on by default.** An old `prefers-reduced-motion` rule squashed every animation to near zero whenever Android had system animations off or battery saver on. It is removed. Only Profile → Animations → Lighter (also on the first screen) lowers them, and it never removes them completely.
- **New launch screen.** Regenerated native launch image (gradient, glow, crisp mark, all 11 sizes). The in-app splash starts with the finished mark in the same place (no jump), then a pulse ring, letter-by-letter "PlumbPro", tagline and progress bar.
- **Onboarding rebuilt.** Colour-changing light orbs, swipe parallax, staggered art / title / text / chips on each slide, floating art, stretching page dots, a nudging arrow, and a shimmering "Explore the app" button that ends with a water-drop burst. Nepali text for the new chips.
- **UI polish.** Cards rise in softly, buttons, cards and chips respond to touch, primary buttons have a slow sheen, the active tab icon lifts. All skipped in Lighter mode.

## Website: open in app and always-latest download
- **Mobile website banner (Android):** "Open app" / "Get app". If the app is not installed it switches to "App not installed yet" and goes to the new `/app` page.
- **New `/app` page:** Open, Download and Install progress, the newest version with size and date, a 4-step install guide, release notes, FAQ, QR code on desktop, an iPhone note, and an honest "not published yet" state. "Get the App" is in the menu and footer.
- **Always the newest APK:** the backend reads the newest GitHub Release that has an `.apk` (cached 5 minutes) and `/api/app/download` redirects to it. Publish a release with the APK and the website follows by itself. See `APP_DOWNLOAD.md`.
- **App deep link:** the app now answers `plumbpro://open` (needs the new APK).
- New backend variable **`GITHUB_REPO`** (`owner/name`); optional `GITHUB_TOKEN`, `APK_URL`, `APK_VERSION`.

## Onboarding, step by step (5 steps)
1. Three animated intro slides. 2. **"How will you use PlumbPro?"**: I need a plumber / I am a plumber. A plumber is taken straight to the create-account form with the plumber role selected. 3. **"Two quick things that help"**: Allow location and Allow alerts with live On / not-allowed states, both optional. Nepali text added for all of it.

## Included from v1.4.0 (and earlier)
- **Nepali first:** big two-button language picker on a fresh install, easy picture-led services grid, language switchable any time.
- **Reviews:** customers and plumbers rate each other; both can rate PlumbPro (goes to admin Feedback).
- **Photos and video:** chat attachments, live video recording, video on bookings (30 s, 30 MB max), more reliable uploads.
- **Alerts:** chime, vibration and banner in the app, system notification in the background, Profile → Alert sound.
- **Offline:** opens offline, outbox for messages, media, reviews and feedback.
- **Over-the-air updates:** `npm run ota -- --notes "..."` (see `OTA_UPDATES.md`).
- **Service images** on website and app, admin upload per service. **Profile pictures** in chat, bookings, reviews, dashboards and admin tables. **About page** developer showcase.
- **Admin 503 fix:** fewer simultaneous requests, cached analytics, in-place updates without page reloads.
- **Build:** `npm run apk` checks JDK and SDK; `npm run apk:install` installs over USB and explains errors.

## Everything you need to do for this release
0. **Backend variable:** in the backend's Vercel project add `GITHUB_REPO=owner/name` (the repository whose Releases hold the APK; it must be public). Redeploy the backend and the website. Details in `APP_DOWNLOAD.md`.
1. **Database (once, safe to repeat):** run `database-migration-v11-media-reviews.sql` and `database-migration-v12-service-images.sql` in your SQL editor, unless already run. Skip if you ran them for v1.4.0.
2. **Vercel / Aiven:** set `PGPOOL_MAX=1` in the backend project. In Aiven use the connection pooling (PgBouncer) host and port as `PGHOST` / `PGPORT`. Redeploy the backend, then the website.
3. **Build the app** from `android/PlumbProMobile`:
   - Create `.env.mobile` from `.env.mobile.example` and set `OTA_BASE_URL` to your website (otherwise over-the-air updates are OFF).
   - `npm install` (once), then `npm run apk`.
   - The APK is **versionCode 6 / 1.5.0** and updates earlier installs in place if signed with the same key.
4. **Install:** phone by USB with debugging on, `npm run apk:install` (add `--clean` to uninstall the old copy first). Or copy `app-debug.apk` to the phone and allow "Install unknown apps".
5. **Publish an OTA copy (optional):** `npm run ota -- --notes "v1.5.0"` then push the website, so phones already on 1.4.0 get the animation and onboarding changes without reinstalling. The new launch image is native, so it only appears after installing the new APK.
6. **GitHub release:** tag `v1.5.0`, attach `PlumbPro-v1.5.0.apk`, paste this text.
7. **Push alerts for a fully closed app:** set up Firebase (see `PUSH_SETUP.md`).

## If the install fails
- "Package conflicts with an existing package": uninstall the old PlumbPro (different signing key), then install again.
- "Problem parsing the package": Android older than 7.0, or an incomplete copy. Copy again and compare the file size.
- For the exact reason, run `npm run apk:install` with the phone connected and send me the message it prints.

## Test on a real phone before you publish
- Website on an Android phone: the banner, Open app (installed and not installed), Get app, the download and install steps.
- Publish a GitHub Release with a new APK and confirm the website offers it within about 5 minutes.
- Fresh install: launch screen, language picker, onboarding swipe and the final burst, then the guest home with animations running.
- Phone with system animations off: animations should still run.
- Profile → Animations → Lighter: smoother on an old phone, animations still present.
- Chat and booking photos and video, alert sound, a message sent offline, an OTA update and its rollback.
- Admin panel: no 503s after the Vercel / Aiven settings.

## Known notes
- The open-in-app link and the permission prompts were checked in a desktop browser with a simulated Android phone only. The real intent-link behaviour (Chrome, Firefox, Facebook / Instagram browsers) must be tried on a phone.
- Everything was verified in a desktop browser and against a test database. The APK was not built or run on a physical phone here.
- Nepali wording has not been reviewed by a native speaker; text that comes from the server (custom service names) stays in English.
- Video is stored in PostgreSQL. Move to object storage (S3, R2, Cloudinary) before heavy use.
- The APK is a debug / side-load build. Sign a release build before publishing to Google Play.
- Over-the-air updates cannot change native things (launch image, permissions, plugins). Those need a new APK.
- One existing backend test (`bookingValidation`) fails and is unrelated to this release.

**Full changelog:** v1.4.0...v1.5.0
