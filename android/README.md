# Farm app for Android (demonstration)
For farms, livestock officers, vets and markets where there is no internet. Invented data only. It is installed from a file, not from the Play Store.

## How it works
- The person signs in once with a connection. The password is not kept. After that every screen reads the copy on the phone.
- Each record is signed with a key made in the phone's key store, and saved in the phone's database before the screen says "Saved". Records go to the service in order, when the app is open or through Android's own scheduler. Sending twice cannot record anything twice.
- The local copy, the queue and the session are encrypted. Android backup is off. A phone that an administrator cancels is cleared at its next contact.
- A refused or held record stays on the Today page until someone has read why.
- After 14 days without contact, accepting and approving wait. Recording goes on.
- The service's clock is carried forward between contacts, so a wrong phone clock does no harm until a restart.

## What is where
- `java/` Core.java holds the queue, the local copy and sending; MainActivity.java shows the screens; SendJob.java sends in the background; PhoneVault.java holds the keys.
- `web/` the screens. They share `work/forms.js`, `codes.js`, `scan.js`, the styles, fonts and drawings with the website, so a new question in forms.js reaches both. Rebuild the app after changing those.
- `test/` runs the real Core.java and screens on a computer against a local copy of the service.

## Build and test
`build.sh` and `test/run.sh` say at the top what they need. The Android tools come from Ubuntu (`apt install aapt apksigner zipalign`), r8.jar from Google's r8-releases storage, and the platform classes from Maven Central (`org.robolectric:android-all`, version 15; version 13 for ANDROID_RES).
The signing key is not here and must never be. A new version installs over the old one only if it is signed with the same key and has a higher `versionCode`.

## Not included
Photos and documents, reports, people management, slaughterhouse and shop work (all on the website), Hausa, and a PIN for the app.
