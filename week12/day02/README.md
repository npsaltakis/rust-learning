# Εβδ. 12 – Μέρα 2: Android release: keystore, AAB, signing 🔐

Το Google Play δέχεται μόνο **υπογεγραμμένα** πακέτα σε μορφή **AAB** (Android App Bundle). Η υπογραφή αποδεικνύει ότι κάθε νέα έκδοση έρχεται από σένα. Αν χάσεις το κλειδί ή διαρρεύσει, έχεις σοβαρό πρόβλημα. Σήμερα φτιάχνουμε keystore, ρυθμίζουμε το Gradle και βγάζουμε το πρώτο release AAB, για την Tauri και για τη native app.

**Χρόνος:** Θεωρία 20' · Άσκηση 40'

## Θεωρία (20')

### 1. APK vs AAB
| | APK | AAB |
|---|---|---|
| Τι είναι | εγκαταστήσιμο πακέτο | «πρώτη ύλη» που ανεβαίνει στο Play |
| Ποιος φτιάχνει τα APK για κάθε συσκευή | εσύ (ένα για όλες ή ανά ABI) | το Google Play, ανά συσκευή |
| Χρήση | sideload, δοκιμές, άλλα stores | **υποχρεωτικό** για νέες apps στο Google Play |

### 2. Play App Signing: δύο κλειδιά
- **Upload key**: το δικό σου κλειδί. Υπογράφεις με αυτό το AAB που ανεβάζεις.
- **App signing key**: το κρατάει η Google και υπογράφει τα APK που κατεβάζουν οι χρήστες.

Αν χάσεις το upload key, μπορείς να ζητήσεις reset από την υποστήριξη του Play Console. Παρ' όλα αυτά, φύλαξέ το σαν κωδικό τράπεζας.

### 3. Δημιουργία keystore
```powershell
keytool -genkey -v -keystore $env:USERPROFILE\upload-keystore.jks `
  -storetype JKS -keyalg RSA -keysize 2048 -validity 10000 -alias upload
```
- Το `keytool` έρχεται με το JDK. Αν δεν το βρίσκει, χρησιμοποίησε αυτό του Android Studio (`C:\Program Files\Android\Android Studio\jbr\bin\keytool.exe`).
- Σου ζητάει κωδικό και στοιχεία (όνομα, οργανισμός). Ο κωδικός **δεν** γράφεται πουθενά στο repo.
- Το αρχείο μπαίνει **έξω** από το repo (εδώ στον φάκελο χρήστη).

⚠️ **Ποτέ** commit το `.jks` ή το `keystore.properties`. Κράτα αντίγραφο του keystore και του κωδικού σε password manager ή ασφαλές backup. Αν ένα keystore έγινε ποτέ commit, η διαγραφή του αρχείου δεν αρκεί: θεώρησέ το εκτεθειμένο και ζήτα reset του upload key.

### 4. Tauri: `keystore.properties` και Gradle
Αρχείο `src-tauri/gen/android/keystore.properties`:
```properties
password=<ο κωδικός που έδωσες στο keytool>
keyAlias=upload
storeFile=C:\\Users\\<χρήστης>\\upload-keystore.jks
```
Στο `.gitignore` του project:
```
src-tauri/gen/android/keystore.properties
*.jks
*.keystore
```
Στο `src-tauri/gen/android/app/build.gradle.kts` (προσοχή: υπάρχουν κι άλλα `build.gradle.kts`, θέλουμε αυτό μέσα στο `app/`):
```kotlin
import java.io.FileInputStream
import java.util.Properties   // αν δεν υπάρχει ήδη στην κορυφή

android {
    // ...
    signingConfigs {
        create("release") {
            val keystorePropertiesFile = rootProject.file("keystore.properties")
            val keystoreProperties = Properties()
            if (keystorePropertiesFile.exists()) {
                keystoreProperties.load(FileInputStream(keystorePropertiesFile))
            }
            keyAlias = keystoreProperties["keyAlias"] as String
            keyPassword = keystoreProperties["password"] as String
            storeFile = file(keystoreProperties["storeFile"] as String)
            storePassword = keystoreProperties["password"] as String
        }
    }
    buildTypes {
        getByName("release") {
            signingConfig = signingConfigs.getByName("release")
            // ... ό,τι υπήρχε ήδη
        }
    }
}
```
Αυτό είναι το παράδειγμα των επίσημων docs του Tauri ([Android Code Signing](https://v2.tauri.app/distribute/sign/android/)). Στο CI, το `keystore.properties` και το `.jks` (σε base64) φτιάχνονται από GitHub Secrets.

### 5. Build του AAB (Tauri)
```powershell
npm run tauri android build -- --aab
```
Το αρχείο βγαίνει στο `src-tauri/gen/android/app/build/outputs/bundle/universalRelease/app-universal-release.aab`. Περιέχει και τα τέσσερα ABIs· το Play δίνει σε κάθε συσκευή μόνο το δικό της. Με `--apk` παίρνεις APK για δοκιμή σε συσκευή.

### 6. `versionCode` και `versionName`
- `versionName`: αυτό που βλέπει ο χρήστης (`1.2.0`).
- `versionCode`: ακέραιος που **πρέπει να μεγαλώνει** σε κάθε upload. Το Play απορρίπτει ίδιο ή μικρότερο.

Στο Tauri, και τα δύο βγαίνουν από το `version` του `tauri.conf.json`: `versionCode = major*1000000 + minor*1000 + patch` (άρα `1.2.3` → `1002003`). Για δικό σου σχήμα:
```json
{
  "version": "1.0.0",
  "bundle": { "android": { "versionCode": 100 } }
}
```

### 7. Native app (`projects/movies-android`)
Ίδια λογική, στο `app/build.gradle.kts` του Android Studio project: το ίδιο `signingConfigs` block, και οι εκδόσεις στο `defaultConfig`:
```kotlin
defaultConfig {
    applicationId = "com.example.movies"
    versionCode = 1
    versionName = "1.0.0"
}
```
```powershell
cargo ndk -t arm64-v8a -t armeabi-v7a -t x86_64 -o app/src/main/jniLibs build --release   # όπως στην εβδ. 10
.\gradlew bundleRelease
```
Το AAB βγαίνει στο `app/build/outputs/bundle/release/app-release.aab`. Εναλλακτικά: Android Studio → Build → Generate Signed App Bundle / APK.

✅ **Καλή πρακτική:** πριν ανεβάσεις, εγκατέστησε ένα **release** build σε πραγματική συσκευή. Bugs που κρύβονται στο debug (π.χ. R8/minify που σβήνει κλάσεις που χρειάζεται το JNA του UniFFI) εμφανίζονται μόνο στο release.

## Άσκηση (40')
1. Φτιάξε το upload keystore με `keytool` στον φάκελο χρήστη. Αποθήκευσε τον κωδικό σε password manager.
2. Πρόσθεσε τα `keystore.properties`, `*.jks`, `*.keystore` στο `.gitignore` και τρέξε `git status` για να επιβεβαιώσεις ότι δεν εμφανίζονται.
3. Γράψε το `src-tauri/gen/android/keystore.properties` για τις «Ταινίες».
4. Πρόσθεσε το `signingConfigs` και το `signingConfig` στο `app/build.gradle.kts`.
5. Όρισε `"version": "1.0.0"` στο `tauri.conf.json`. Υπολόγισε τι `versionCode` θα βγει.
6. `npm run tauri android build -- --aab`. Βρες το `.aab` και σημείωσε το μέγεθός του.
7. Βγάλε και APK (`-- --apk`) και εγκατέστησέ το σε emulator ή κινητό (`adb install <apk>`). Έλεγξε αναζήτηση και αγαπημένα.
8. **Bonus:** κάνε το ίδιο για τη native app: signing στο Gradle και `.\gradlew bundleRelease`. Αν η app κρασάρει μόνο στο release, έλεγξε τους κανόνες ProGuard/R8 για το JNA (`-keep class com.sun.jna.** { *; }`).

Τρέξιμο: `npm run tauri android build -- --aab` μέσα στο `projects/movies/movies-desktop`

## Κλείσιμο της μέρας
Τσέκαρε τη μέρα (κουτάκι παρακάτω) και κάνε `git add .`, `git commit -m "Εβδ. 12 – Μέρα 2"`, `git push`. Πριν το push, `git status`: κανένα `.jks` ή `keystore.properties`.
