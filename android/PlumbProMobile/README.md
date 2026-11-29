# PlumbPro mobile app (Android)

A dedicated mobile app, not the website in a wrapper. The UI lives in `mobile-ui/` (Vite + React + Framer Motion) and talks to the same PlumbPro backend. Capacitor packages it as an Android app.

**Customers:** animated splash and onboarding, sign in / create account, Home (location chip, live active-job card, services, plumbers near you), Explore (distance-sorted search, trade filters, radius), plumber profile, 4-step booking wizard, bookings with a live job tracker, chat, notifications, profile and dark mode.

**Plumbers:** Today dashboard (online/offline switch, verification progress, new requests with Accept/Decline), Jobs (requests / active / history) with one-tap status updates and a completion photo, chat, and a profile editor with service-location detection and photo upload.

**Admins:** the app shows a notice; admin tools stay in the web dashboard.

## Requirements
- Node.js 18+
- **JDK 21** (Capacitor 8 needs it; JDK 17 fails with `invalid source release: 21`)
- Android Studio, or the Android SDK with `ANDROID_HOME` set

## Build the APK

From `android/PlumbProMobile`:

```powershell
# 1. Tell the app where your deployed backend is (must be https://)
Set-Content -Path .env.mobile -Value "MOBILE_API_URL=https://YOUR-REAL-BACKEND-HOST" -Encoding ascii
# 2. Install, build the UI and copy it into the Android project
npm install
npm run sync
# 3. Build the APK (JDK 21 must be active: java -version)
cd android
./gradlew assembleDebug        # Windows: gradlew.bat assembleDebug
```

The APK is at `android/app/build/outputs/apk/debug/app-debug.apk`. Or run `npm run open` and use Android Studio's Build > Build APK(s).

Rebuild with `npm run sync` after any change to `mobile-ui/` or the backend URL.

## Develop the UI in a browser

```bash
MOBILE_API_URL=https://your-backend npm run dev   # http://localhost:5180, use a phone-sized window
```

## Icon, splash and push
- The launcher icon (adaptive and themed), the splash and the notification icon are in `android/app/src/main/res`. Source and generator: `branding/gen-assets.cjs`; the 512px Play Store icon is `branding/play-store-icon-512.png`.
- Push notifications need your Firebase files: see `PUSH_SETUP.md`. Without them the app still works and polls for updates.

## Backend requirements
- Deploy the latest backend (image storage, search, CORS for `https://localhost`).
- Plumbers appear in customer search only when verified by an admin.
- For distance sorting, plumbers should tap "Detect my service location" in Edit profile.

## Release build
Use Android Studio: Build > Generate Signed Bundle / APK. Keep your keystore safe (`*.keystore` is git-ignored).
