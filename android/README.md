# MyFamily Android

The Android wrapper opens the existing MyFamily GitHub Pages dashboard over HTTPS. It uses your current login, Apps Script API and Google Sheet/Drive data. Website updates do not require an Android update unless native features change.

- Test identity: `com.sutartech.myfamily.preview`, launcher name MyFamily Test.
- Proposed production identity: `com.sutartech.myfamily`.
- Minimum Android API 24, target API 36, version code 1 / version name 1.0.0.
- The APK from the MyFamily Android test build workflow is debug-signed for installation and testing only. If a later debug signing key differs, uninstall the prior test APK before reinstalling. Do not upload test APK to Google Play.
- The unsigned AAB is a release build output, not a Play upload-ready bundle. Use your own secure production upload key and Play App Signing; never commit or share the key. Confirm application ID and current Play Console requirements before publishing.
- A safe file picker, native report print / Save PDF, back navigation, HTTPS-only internal navigation and CSV export via the Android document picker are provided. External links use the system browser. The wrapper requests Internet only, disables app backups and does not embed any family data.
- Before distribution, test a physical Android phone: login and sign-out (including expiry), regular and project expenses, project totals, photo uploads, PDF printing, CSV export, links, reconnect, orientation and keyboard. Test with synthetic records before using private family data. Native WebView capabilities vary by device; update Android System WebView if needed.
- Build locally with JDK 17, Gradle 8.11.1, Android SDK 36: `gradle -p android :app:assembleDebug :app:bundleRelease`. No production credentials or signing keys are stored in this repository.
