# Video Studio (StudioFlow AI) — Android APK Build (Capacitor)

You have two zero-cost ways to install **Video Studio (StudioFlow AI)** on your Android phone:

## Option A: Install Immediately Today as a PWA (Zero Build Needed)
1. Open your deployed Cloudflare Pages URL (`apps/web/`) in Chrome on Android.
2. Tap the **⋮** menu → **Add to Home screen / Install app**.
3. It installs as a full-screen RTL dark app (`#0B0F14` + `#B4FF39`) powered by `manifest.json` + `sw.js`.

## Option B: 1-Click Installable APK via GitHub Actions (Free Tier)
1. Push this repo to GitHub.
2. Go to **Actions → Build Android APK (Video Studio (StudioFlow AI)) → Run workflow**.
3. Wait ~3 minutes, then download the **`VideoStudio-v1-apk`** artifact containing the debug-signed `VideoStudio-v1.apk`.
4. Transfer to your phone and tap to install (enable *Install unknown apps* once).

## Option C: Build Locally in Android Studio
```bash
cd apps/mobile
npm install
npx cap add android
npx cap sync android
npx cap open android
```
