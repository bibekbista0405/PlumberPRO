# Website: "Open in app" and always-latest APK download

## What visitors see
- **Android phone, browser:** after a moment a bottom card offers **Open app** and **Get app**. Open app tries `plumbpro://open`; if the app is not installed the card changes to "App not installed yet" and sends them to `/app`.
- **`/app` page:** Open / Download / Install progress bar, the newest version number, size and date, four clear install steps after the download starts, release notes, FAQ. Reachable from the menu ("Get the App"), the footer and the banner.
- **Desktop:** the same page shows a QR code to scan with the phone, plus a direct download button.
- **iPhone:** told the app is Android-only and how to add the website to the Home Screen.
- The banner can be dismissed (hidden for 3 days) and never shows inside the app, on dashboards or on `/app`.

## How the "latest" file is found (no website redeploy)
The website calls `GET /api/app/latest`. The backend asks GitHub Releases for the newest non-draft release that has an `.apk` file (preferring a name containing `plumbpro`, release over debug), caches the answer for 5 minutes, and serves the file through `GET /api/app/download` (a redirect, never cached). So:

1. Publish a GitHub Release and attach the APK (for example `PlumbPro-v1.6.0.apk`).
2. Within about 5 minutes the website shows the new version and downloads it.

### Backend settings (Vercel project of the backend)
| Variable | Needed | Meaning |
|---|---|---|
| `GITHUB_REPO` | yes | `owner/name` of the repository that holds the releases, for example `yourname/PlumberPRO` |
| `GITHUB_TOKEN` | no | read-only token, only needed for a private repository or heavy traffic |
| `APK_URL` | no | fixed https link used if GitHub is not configured or is unreachable |
| `APK_VERSION` | no | version text shown for `APK_URL` |

If neither is set the page honestly says the download is not published yet. A private repository's files cannot be downloaded by visitors, so the releases must be public.

## Opening the app from the browser
The app registers the link `plumbpro://open`. Chrome on Android uses an `intent:` link with the website's `/app?missing=1` page as the automatic fallback. Firefox and in-app browsers (Facebook, Instagram) are handled by a timer: if the page is still visible after about 2 seconds the app is treated as not installed.
This needs an APK built **v1.6.0 or newer** (the link is added to the Android manifest, so it cannot arrive by OTA). Older installs will look "not installed" and the visitor is offered the download, which updates in place.

## Download counting (v1.7.0)
`GET /api/app/download` now records one `app_download` event (version, source `site`/`banner`/`qr`/`direct`, Android yes/no) in `analytics_events`. Link-preview bots and script clients (WhatsApp, Facebook, Slack, curl, crawlers) are not counted. The count shows in Admin → Analytics ("App downloads", with a version and source breakdown). No IP address or user identity is stored. The website's download button uses this endpoint whenever the backend answers; only the GitHub fallback link bypasses the counter.
