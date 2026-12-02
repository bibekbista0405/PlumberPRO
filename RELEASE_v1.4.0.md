**Tag:** `v1.4.0`
**Target:** `main`
**Title:** PlumbPro v1.4.0: Nepali language, automatic updates, service images, profile pictures, reviews and video

---

## Highlights

PlumbPro v1.4.0 opens in Nepali, updates itself over the air, shows pictures for every service and every person, and adds two-way ratings, photo and video sharing (including live camera recording), alert sounds, and offline mode. It also removes the page "refresh" feeling and the 503 errors from the admin dashboard.

### ⭐ Reviews & feedback
- **Customers rate their plumber, plumbers rate their customer**, with quick tags (On time, Clean work, Polite, Clear details…) and an optional comment.
- Both sides are then asked to **rate PlumbPro itself** (skippable). That feedback goes straight to the admin Feedback tab.
- Prompts appear in three places: automatically once per finished booking, as a card on Home, and on the booking page.
- The booking page shows both reviews once they exist.

### 🎥 Photos & videos
- **Chat attachments.** A + button opens: take a photo, **record a video**, photo from gallery, video from gallery. Photos open full-screen; videos play inline with progress while uploading.
- **Video on bookings.** Step 5 of the booking flow lets customers add a short video of the problem, either **recorded live with the camera** (up to 30 s, flip camera, retake) or chosen from the gallery. Customers and plumbers can add more photos/videos from the booking page.
- **Booking photo upload is more reliable.** It tries two upload methods, shows the real error if both fail, and has a Retry button.
- Videos are uploaded in 3 MB pieces (works within Vercel's request-size limit), 30 MB maximum per video.

### 🔔 Alerts
- **Chime, vibration and a tappable banner** when a new notification arrives while the app is open (a different three-note chime for new job requests).
- **System notification** when the app is in the background. Turn the sound on or off in **Profile → Alert sound**.
- Firebase push notifications now carry sound and high priority (needs Firebase set up, see `PUSH_SETUP.md`).

### 📶 Offline & stability
- The app **opens offline** with your last-seen data and keeps you signed in.
- **Offline outbox:** chat messages, photos and videos, reviews and platform feedback are saved on the phone and sent automatically when you're back online. Waiting messages appear faded in the chat, and a banner shows how many are queued.
- New bookings are intentionally not queued (they need a live availability check); the app asks you to reconnect.
- Background polling is slower, which puts less load on the server.

### ⚡ Performance (older and newer phones)
- **Adaptive performance.** The app checks the phone's cores, memory and CPU speed at startup and picks Smooth, Balanced or Light automatically. If it notices repeated freezes while you use it, it steps down by itself and remembers.
- **Light mode (older phones)** removes live blur and shadows, stops decorative animations and makes screen changes instant. In a throttled-CPU test, slow frames dropped from about 12% to about 4%. Newer phones keep every effect and animate at their full refresh rate.
- **Profile → Performance** lets you force Auto, Light or Smooth.
- Faster start: the plumber screens and the booking flow load on demand, and long lists skip drawing rows that are off-screen.

### 🛠️ Build
- `npm run apk` now checks for JDK 21 and the Android SDK first, finds the SDK automatically (Android Studio's default folder or `ANDROID_HOME`), writes `android/local.properties` for you, and prints exact fix steps if the SDK is missing.

### 🔄 Automatic updates (over-the-air)
- Installed apps check for patches on start and on return to the foreground, download them in the background, verify the SHA-256, and apply them on the next start. A bundle that fails to start is rolled back automatically.
- Publish with `npm run ota -- --notes "..."`, then push the website. See `OTA_UPDATES.md`.
- Native changes still need a new APK; the app shows an "Update available" card with a Download button.

### 🖼️ Service images
- Every service now has artwork on the website (home section and Services page) and in the app (home and booking). Artwork is chosen from the service name; admins can upload their own image per service (Services tab, "Upload image") or revert to the default.
- New: `POST /api/services/:id/image` and `DELETE /api/services/:id/image` (admin). Run `database-migration-v12-service-images.sql` once, or let it be created on first upload.

### 👨‍💻 About page
- New developer photo showcase for Anil and Bibek.

### ⚡ Automatic performance
- Auto mode now measures the phone (cores, memory, a quick CPU test) and watches for slow frames while the app runs, then switches between Light, Balanced and Smooth by itself. The Profile → Performance option remains as a manual override.

### 🇳🇵 Nepali language and easier first use
- The app now opens in **Nepali (नेपाली)**. The first screen of a fresh install is a big two-button language picker (Nepali / English), followed by a smoother, swipeable intro. Language can be changed any time in Profile → Language, also before signing in. Anything without a Nepali translation stays in English instead of disappearing.
- Home shows services as large picture cards in a 2-column grid so people can choose by picture, with bigger text and buttons.

### ✨ Animations: full by default
- **Every animation and effect is on by default.** Nothing switches itself off. People on older phones can choose Profile → Animations → Balanced or Lighter (also on the first screen and in the guest Profile). Lighter only trims heavy effects (blur, large shadows, two background loops) and shortens transitions; no element is removed.

### 🖼️ Profile pictures everywhere
- Photos now show in chat (list, header and message bubbles), bookings and job cards, booking details, reviews, review prompts, the plumber and customer dashboards, and the admin Users, Plumbers and Bookings tables, with an initial as fallback. Plumber photos from either the user or plumber profile are used.

### 🔧 Admin 503 errors
- The admin dashboard no longer fires nine requests at once every few seconds. It loads two at a time, refreshes quick-changing sections every 30 s and everything every ~2.5 minutes, and the analytics endpoint is cached for 30 s. The database pool on Vercel now defaults to 1 connection per instance. See "Upgrade notes".

### 🌐 Website
- **Admin dashboard no longer reloads the page** after actions. Rows update instantly in place and sync quietly every 15 s. The loading spinner only appears on the first load.
- Same fix on the customer and plumber dashboards. The plumber dashboard no longer overwrites a profile form while you edit it.
- Chat shows attached photos and videos.

### 🔧 Backend / API
- New: `POST /api/media/image`, `PUT /api/media/image` (raw bytes), `POST /api/media/video/init`, `PUT /api/media/video/:token/:index`, `POST /api/media/video/:token/complete`, `GET /api/media/:token` (range streaming).
- New: `POST /api/bookings/:id/media`, `GET /api/reviews/pending`, `GET /api/reviews/booking/:id`, `POST /api/reviews/customer`, `GET /api/reviews/customer-summary/:customerId`.
- `GET /api/bookings/:id` now also returns `media`. Chat messages can carry `attachment_url` and `attachment_type`.
- `/api/health` returns a safe `reason` (`connection_limit`, `unreachable`, `auth_failed`…) when the database is unavailable.
- New tables are created automatically on first use. You can also run `database-migration-v11-media-reviews.sql` once. It also creates `booking_messages` if your database never had it.

## Upgrade notes
1. **Run `database-migration-v11-media-reviews.sql`** and `database-migration-v12-service-images.sql` in your SQL editor (both safe to run more than once).
2. **Redeploy the backend**, then the website.
3. Install the APK. It is **versionCode 4**, so it updates v1.1.0 in place.
4. Videos are stored in your PostgreSQL database. This is fine for launch, but move to object storage (S3, R2, Cloudinary) before heavy use.
5. **If the admin panel still shows 503**: in Vercel set `PGPOOL_MAX=1`, and in Aiven use the *connection pooling* (PgBouncer) host/port as `PGHOST`/`PGPORT`. Then redeploy. A 503 means the database ran out of connection slots.
6. If you still see "We're a little busy", open `/api/health` to see the `reason`. For `connection_limit`, set `PGPOOL_MAX=1` or use your provider's pooled connection endpoint.

## Install the Android app
Download **`PlumbPro-v1.4.0.apk`** below, open it on your phone and allow "Install unknown apps" for your browser or file manager when asked. Requires Android 7.0+ (API 24+). The app asks for camera and microphone permission when you record a video, and for notification permission to show alerts.

## If the install fails ("App not installed" / "problem parsing the package")
- **"Package conflicts with an existing package"**: an older PlumbPro signed with a different key is installed. Uninstall PlumbPro, then install again. (User data in the old copy is removed.)
- **"Problem parsing the package"**: the phone runs Android older than 7.0, or the file was not copied completely. Copy it again and compare the file size.
- Easiest way to see the exact reason: connect the phone by USB with USB debugging on and run `npm run apk:install` in `android/PlumbProMobile`.

## Known notes
- Animations are fully on by default. Choose Profile → Animations → Lighter on an older phone. This was checked in a desktop browser only, not on a real phone.
- Nepali wording has not been reviewed by a native speaker; text that comes from the server (custom service names) stays in English.
- Over-the-air updates need `OTA_BASE_URL` set when building (see `OTA_UPDATES.md`) and were not yet tested on a physical phone.
- Live video recording, alert sounds and system notifications were tested in a desktop browser only, not yet on a physical Android device. Please report anything that behaves differently on your phone.
- Alerts reach a **fully closed** app only with Firebase push set up.
- One existing backend test (`bookingValidation`) fails; it is unrelated to this release.
- The APK is a debug/side-load build. Sign a release build before publishing to Google Play.

**Full changelog:** v1.3.0...v1.4.0
