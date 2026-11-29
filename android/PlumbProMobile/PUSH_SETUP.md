# Push notifications for the PlumbPro app

Everything is already coded. Push needs your own free Firebase project, because Google issues the keys. Until you add them the app works normally and falls back to in-app polling (the Chat badge and Notifications screen).

## 1. Create the Firebase project (5 minutes)
1. Go to https://console.firebase.google.com and create a project (any name, Analytics optional).
2. Project settings > General > **Add app > Android**. Package name must be exactly `com.plumbpro.app`. Register the app.
3. Download **google-services.json** and put it at `android/PlumbProMobile/android/app/google-services.json`.

## 2. Give the backend a service account
1. Firebase console > Project settings > **Service accounts > Generate new private key**. This downloads a JSON file.
2. Set it on your backend (Vercel > Settings > Environment Variables) as `FIREBASE_SERVICE_ACCOUNT`. Paste the whole JSON, or its base64 (`base64 -w0 key.json` on Linux, `[Convert]::ToBase64String([IO.File]::ReadAllBytes("key.json"))` in PowerShell). Do not commit this file.
3. Redeploy the backend. `GET /api/push/status` should now return `{"enabled": ..., "mobile": true}`.
4. The `device_tokens` table is created automatically; `database-migration-v9-device-tokens.sql` is there if you prefer running it yourself.

## 3. Rebuild the app
```powershell
cd android\PlumbProMobile
npm install
npm run sync      # prints "Push notifications: ON" when google-services.json is found
cd android
./gradlew assembleDebug
```

## What the user sees
- After signing in, Android 13+ asks for notification permission once (Profile > Push alerts can re-ask).
- Notifications are sent for new booking requests, status changes, new messages and reviews, using the same events that already create in-app notifications.
- With the app open, a banner appears and badges refresh. Tapping a notification opens the app (plumbers land on Jobs for job alerts; otherwise Notifications).
- Signing out removes the device from the server, so it stops receiving that account's alerts.

## Troubleshooting
- No push at all: check `push/status` shows `mobile: true`, and that the build printed "Push notifications: ON".
- Works on one phone only: tokens are per device; each phone must sign in once on the new build.
- Debug logs: `adb logcat | findstr -i "FCM Firebase Capacitor"`.
