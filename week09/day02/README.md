# Εβδ. 9 – Μέρα 2: Setup Android: Android Studio, SDK, NDK, `tauri android init` 🤖

Σήμερα στήνουμε όλη την αλυσίδα για Android στα Windows και βλέπουμε μια Tauri app να ανοίγει σε emulator ή στο κινητό σου. Είναι η πιο «βαρετή» μέρα της εβδομάδας, αλλά γίνεται μία φορά.

**Χρόνος:** Θεωρία 20' · Άσκηση 40'

## Θεωρία (20')

### 1. Τι εγκαθιστούμε και γιατί
| Κομμάτι | Γιατί |
|---|---|
| **Android Studio** | IDE, emulator, SDK Manager και ένα έτοιμο JDK (`jbr`) για το Gradle |
| Android SDK Platform | τα APIs του Android για compile |
| Platform-Tools | το `adb`: μιλάει με emulator και κινητό |
| Build-Tools | εργαλεία πακεταρίσματος APK |
| **NDK (Side by side)** | clang/linkers για να γίνει η Rust `.so` (μάθημα 1) |
| Command-line Tools | `sdkmanager` κ.λπ. από τερματικό |

Στο Android Studio: **More Actions → SDK Manager**. Στην καρτέλα *SDK Platforms* τσέκαρε μια πρόσφατη έκδοση Android. Στην καρτέλα *SDK Tools* τσέκαρε **Android SDK Build-Tools**, **NDK (Side by side)**, **Android SDK Command-line Tools**, **Android SDK Platform-Tools**.

### 2. Μεταβλητές περιβάλλοντος (PowerShell)
Οι εντολές είναι αυτές των [επίσημων docs του Tauri](https://v2.tauri.app/start/prerequisites/). Τις γράφουν μόνιμα για τον χρήστη σου:
```powershell
[System.Environment]::SetEnvironmentVariable("JAVA_HOME", "C:\Program Files\Android\Android Studio\jbr", "User")
[System.Environment]::SetEnvironmentVariable("ANDROID_HOME", "$env:LocalAppData\Android\Sdk", "User")

$VERSION = Get-ChildItem -Name "$env:LocalAppData\Android\Sdk\ndk" | Select-Object -Last 1
[System.Environment]::SetEnvironmentVariable("NDK_HOME", "$env:LocalAppData\Android\Sdk\ndk\$VERSION", "User")
```
- `JAVA_HOME`: το JDK που φέρνει το Android Studio (`jbr` = JetBrains Runtime). Δεν χρειάζεσαι άλλη Java.
- `ANDROID_HOME`: πού είναι το SDK.
- `NDK_HOME`: η **τελευταία** εγκατεστημένη έκδοση NDK.

⚠️ Οι νέες μεταβλητές δεν φαίνονται σε ήδη ανοιχτά προγράμματα. Κλείσε και ξανάνοιξε **τερματικό και VS Code**. Έλεγχος:
```powershell
echo $env:JAVA_HOME; echo $env:ANDROID_HOME; echo $env:NDK_HOME
```

### 3. Rust targets
```powershell
rustup target add aarch64-linux-android armv7-linux-androideabi i686-linux-android x86_64-linux-android
```
(Αν τα πρόσθεσες χθες, απλώς θα πει ότι υπάρχουν ήδη.)

### 4. `tauri android init`
Μέσα σε ένα Tauri 2 project:
```powershell
npm run tauri android init
```
Δημιουργεί το `src-tauri/gen/android/`: ένα κανονικό Gradle project που «τυλίγει» τη Rust lib και το WebView. Μπορείς να το ανοίξεις στο Android Studio.

💡 Το `identifier` στο `tauri.conf.json` (π.χ. `com.example.movies`) γίνεται το **package name** του Android. Χωρίς παύλες, γιατί τα package names της Java δεν τις δέχονται. Διάλεξέ το προσεκτικά: στο Google Play δεν αλλάζει μετά τη δημοσίευση.

### 5. `tauri android dev`
```powershell
npm run tauri android dev            # διαλέγει συνδεδεμένη συσκευή ή σε ρωτάει για emulator
npm run tauri android dev -- --open  # ανοίγει το Android Studio αντί για απευθείας deploy
```
Η πρώτη φορά αργεί (compile όλων των crates για ARM/x86_64 + Gradle). Οι επόμενες είναι πολύ πιο γρήγορες. Το hot reload του React δουλεύει κανονικά.

**Γιατί το Vite πρέπει να ακούει στο δίκτυο:** το WebView τρέχει **μέσα** στο κινητό. Το `localhost` εκεί είναι το κινητό, όχι το PC σου. Το Tauri CLI βάζει τη διεύθυνση του PC σου στη μεταβλητή `TAURI_DEV_HOST` και το Vite πρέπει να ακούει εκεί. Το template του `create-tauri-app` το έχει ήδη:
```ts
// vite.config.ts
const host = process.env.TAURI_DEV_HOST;

export default defineConfig(async () => ({
  plugins: [react()],
  clearScreen: false,
  server: {
    port: 1420,
    strictPort: true,
    host: host || false,
    hmr: host ? { protocol: "ws", host, port: 1421 } : undefined,
    watch: { ignored: ["**/src-tauri/**"] },
  },
}));
```
⚠️ Ο dev server δεν έχει κρυπτογράφηση ούτε έλεγχο ταυτότητας. Δοκίμαζε σε δίκτυο που εμπιστεύεσαι (όχι Wi-Fi καφετέριας). Αν το Windows Firewall ρωτήσει για το Node, επίτρεψε **μόνο** «Private networks».

### 6. Emulator ή κινητό
- **Emulator:** Android Studio → *Device Manager* → *Create Device*, διάλεξε system image **x86_64** (το PC σου είναι x86_64, άρα τρέχει γρήγορα).
- **Κινητό:** Ρυθμίσεις → Σχετικά με το τηλέφωνο → πάτα 7 φορές τον «Αριθμό έκδοσης» → *Developer options* → **USB debugging**. Σύνδεσε με καλώδιο και αποδέξου το μήνυμα στο κινητό.
```powershell
& "$env:ANDROID_HOME\platform-tools\adb.exe" devices   # πρέπει να δεις τη συσκευή ως "device"
```
💡 **Debugging:** άνοιξε `chrome://inspect` στον Chrome του PC. Βλέπεις το WebView της app σου με κανονικά DevTools (console, network). Τα logs της Rust βγαίνουν στο *Logcat* του Android Studio.

⚠️ Αν δεις λάθος για **symbolic link** στα Windows, ενεργοποίησε το *Developer Mode* (Ρυθμίσεις → Σύστημα → Για προγραμματιστές). Το Tauri συνδέει το `.so` στο Gradle project με symlink.

## Άσκηση (40')
1. Εγκατάστησε Android Studio και, από το SDK Manager, τα 5 κομμάτια της ενότητας 1.
2. Όρισε `JAVA_HOME`, `ANDROID_HOME`, `NDK_HOME` με τις εντολές της ενότητας 2. Άνοιξε νέο τερματικό και έλεγξέ τες.
3. Πρόσθεσε τα Android Rust targets.
4. Στο `week09/day02/` τρέξε `npm create tauri-app@latest` και διάλεξε όνομα `exercise`, identifier `com.example.w09d02`, TypeScript, npm, React, TypeScript. Μετά `cd exercise` και `npm install`.
5. Τρέξε `npm run tauri android init`. Άνοιξε τον φάκελο `src-tauri/gen/android/` και βρες το `app/build.gradle.kts`: πού εμφανίζεται το identifier σου;
6. Φτιάξε emulator x86_64 στο Device Manager και τρέξε `npm run tauri android dev`.
7. Άλλαξε ένα κείμενο στο `App.tsx` και δες το hot reload στον emulator. Άνοιξε `chrome://inspect` και γράψε `console.log("γεια από το κινητό")` στο console του WebView.
8. Αν έχεις κινητό Android: ενεργοποίησε USB debugging, έλεγξε με `adb devices` και τρέξε ξανά το `dev` διαλέγοντας τη συσκευή.
9. **Bonus:** τρέξε `npm run tauri android build -- --apk` και βρες το APK μέσα στο `src-tauri/gen/android/app/build/outputs/`. Τι μέγεθος έχει;

Τρέξιμο: `npm run tauri android dev` μέσα στο `week09/day02/exercise`

## Κλείσιμο της μέρας
Τσέκαρε τη μέρα (κουτάκι παρακάτω) και κάνε `git add .`, `git commit -m "Εβδ. 9 – Μέρα 2"`, `git push`.
