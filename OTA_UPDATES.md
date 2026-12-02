# Sending updates to installed phones (over-the-air)

## The idea
The Android app is a native shell (the APK) that shows a web app (the `www` bundle). Phones check
`<your website>/ota/android/latest.json` when the app starts and when it returns to the foreground.
If the manifest lists a newer bundle, the app downloads the zip in the background, checks its SHA-256,
and applies it on the next app start (or immediately if you published it as `--mandatory`).
If the new bundle fails to start within 15 seconds, the plugin rolls back to the previous one.
Nobody installs an APK for a web-layer change.

| What you changed | How it reaches phones |
|---|---|
| Screens, styles, logic, text, bundled images, API calls | **OTA patch** (this guide) |
| New Capacitor plugin, new Android permission, icon/splash, `capacitor.config.json`, Gradle | **New APK** (announce it, see below) |
| Backend / database / website | Deploy as usual; the app talks to the live API |

## One-time setup
1. In `android/PlumbProMobile/.env.mobile` set `OTA_BASE_URL=https://<your website domain>` and `MOBILE_API_URL=https://<your api domain>`.
2. Build and install the APK **once** with that setting (`npm run apk`). Only builds that contain the updater plugin can receive patches.
3. Keep the website project's `public/ota/android/` folder in the repo that Vercel deploys.

## Every update
```
cd android/PlumbProMobile
npm run ota -- --notes "Fixed chat; faster start"
```
This builds the mobile UI, writes `public/ota/android/<version>-ota.N.zip` and `latest.json` into the website project
(the patch number goes up automatically), and prints the files to commit.
Then commit and push the website repo. When Vercel finishes deploying, phones pick the patch up.

- `--mandatory`: install right away instead of on the next app start.
- `--site <path>`: if the website project is not two folders above `android/PlumbProMobile`.
- Users can also tap Profile → App version to check immediately.

## Announcing a new APK (native changes)
Upload the APK (for example to a GitHub release), then:
```
npm run ota -- --apk-version 1.4.0 --apk-code 5 --apk-url https://github.com/<you>/<repo>/releases/latest --notes "New camera feature"
```
Phones with a lower versionCode show an "Update available" card with a Download button. Android always asks the user to confirm an APK install;
a silent APK update is not possible outside the Play Store. If you move to Google Play, use Play in-app updates for this part.

## Limits
- The checksum protects integrity, not a compromised host: anyone who can write to your website deploys can ship code to every phone. Protect that repo and the Vercel project.
- A patch is built for one native version (`nativeCode`). Phones on an older APK ignore patches built for a newer one.
- Never publish an untested bundle as `--mandatory`; test the same build in a browser or on your own phone first.
- Not verified on a physical device here: the Capgo plugin's download, apply and rollback behaviour. Test one patch on your own phone before relying on it.
