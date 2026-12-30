# DINO SCHOLAR — Offline Android (`god.apk`) Build & Release Guide

## 1. Automated Cloud Build (GitHub Actions)
Push this repository to GitHub (`main` branch) or run **Actions → Build & Release Offline Android APK (god.apk) → Run workflow**.

Every run:
1. Generates the pre-bundled CBSE Classes 9–12 offline question packs (`public/offline-pack/`).
2. Builds the Vite + PWA app and syncs Capacitor 9 Android (embedding the offline question packs inside `god.apk`).
3. Compiles and verifies the **Debug APK** (`god-debug.apk`) and **signed Release APK** (`god.apk` when signing secrets are set; otherwise safely publishes Debug as `god.apk` pre-release).
4. Verifies ZIP structure, `AndroidManifest.xml`, `classes.dex`, bundled `assets/public/offline-pack/manifest.json`, and APK signature.
5. Uploads 30-day Actions artifacts and auto-publishes **`god.apk`** to **GitHub Releases**.

## 2. Optional: Enable Signed Release APK
Generate a keystore once locally:

```bash
keytool -genkeypair -v \
  -storetype PKCS12 \
  -keystore dino-scholar-release.jks \
  -alias dino-scholar \
  -keyalg RSA \
  -keysize 2048 \
  -validity 10000
```

Encode it to Base64 (never commit the `.jks` file):

```bash
base64 -w 0 dino-scholar-release.jks
```

Add these four secrets under **Settings → Secrets and variables → Actions**:
- `ANDROID_KEYSTORE_BASE64`
- `ANDROID_KEYSTORE_PASSWORD`
- `ANDROID_KEY_ALIAS`
- `ANDROID_KEY_PASSWORD`

## 3. Link `god.apk` Inside the Web App
After a GitHub Release is published, set `APK_DOWNLOAD_URL` to the HTTPS release link (for example `https://github.com/<owner>/<repo>/releases/latest/download/god.apk`). The **Download god.apk** button in **Profile → Appearance & installation** will automatically appear with direct download access.

For local builds (requires Node.js 24, JDK 21, and Android SDK 37):

```bash
npm run android:build-apk
```

The verified APK is automatically copied to `src/god.apk`.
