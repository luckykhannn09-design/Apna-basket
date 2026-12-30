# APNA BASKET — Android APK, AAB & Phone Install Guide

App ID: `in.apnabasket.purnia`  
Firebase Project: `forward-phenomenon-03zd3`

> Note: This project is ready for both **instant phone installation (PWA)** and **native Android APK/AAB compilation via Capacitor + Android Studio**. Compiling and signing `.apk`/`.aab` files requires Android Studio on your computer (this web workspace cannot produce signed store binaries directly).

---

## Option 1: Install Directly on Your Android Phone (2 Minutes, Free)
1. Click **Publish** in AI Studio to get your live HTTPS link.
2. Open that link in **Google Chrome** on your Android phone.
3. Open **Profile** inside APNA BASKET and tap **Download APNA BASKET App → Install Now** (or tap Chrome menu **⋮ → Install app**).
4. APNA BASKET will appear on your home screen with its own app icon, fullscreen window, and live order/bell alerts.

---

## Option 2: Build Android APK (Direct Install File)
1. Export this project using the **GitHub** button in AI Studio and download/clone it to your computer.
2. Open a terminal inside the project folder and run:
   ```bash
   npm install
   npm install @capacitor/core @capacitor/cli @capacitor/android @capacitor/splash-screen @capacitor/push-notifications @capacitor/local-notifications
   npm run build
   npx cap add android
   npx cap sync android
   npx cap open android
   ```
3. In **Android Studio**:
   - Download `google-services.json` from your Firebase project (`forward-phenomenon-03zd3`) for package `in.apnabasket.purnia` and place it at `android/app/google-services.json`.
   - Add your SHA-1 / SHA-256 signing fingerprint inside Firebase Console → Project Settings so Google Sign-In works inside the Android APK.
   - Optional: place a loud bell `.wav` sound file at `android/app/src/main/res/raw/order_bell.wav`.
   - Add `android.permission.INTERNET`, `ACCESS_FINE_LOCATION`, `RECORD_AUDIO`, and `POST_NOTIFICATIONS` inside `android/app/src/main/AndroidManifest.xml`.
   - Click **Build → Build Bundle(s) / APK(s) → Build APK(s)**.
4. Copy the generated `app-debug.apk` (or signed release `.apk`) to your Android phone, tap it, allow *Install unknown apps*, and tap **Install**.

---

## Option 3: Build Signed Android AAB (Google Play Store)
1. Complete the same setup steps in Option 2.
2. In **Android Studio**, click **Build → Generate Signed Bundle / APK → Android App Bundle (`.aab`)**.
3. Create and safely back up your upload keystore (`.jks`) and passwords.
4. Select **release** build variant and finish generating `app-release.aab`.
5. Upload `app-release.aab` to **Google Play Console** → Production / Internal Testing.

---

## Backend Secrets Required for Live Payments & Background Push
Set these in **Settings → Secrets** (or your production server environment):
- `RAZORPAY_KEY_ID` and `RAZORPAY_KEY_SECRET` — enables live Razorpay Card/UPI/NetBanking checkout for both shopping orders and movie ticket bookings.
- `APNA_UPI_VPA` — optional custom UPI ID (defaults to `apnabasket.purnia@upi`).
- `FCM_SERVER_KEY` — enables background/lock-screen push alerts to shopkeeper phones when the app is closed.
- `VITE_FIREBASE_VAPID_KEY` — enables Web Push token registration on browsers/PWAs.

---

## Option 4: Apple App Store (iOS `.ipa`)
On a Mac with **Xcode**:
```bash
npm install @capacitor/ios
npx cap add ios
npx cap sync ios
npx cap open ios
```
Add `GoogleService-Info.plist`, enable Push Notifications & Background Modes, and upload via **Product → Archive** to App Store Connect.
