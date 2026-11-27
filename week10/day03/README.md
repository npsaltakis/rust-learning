# Εβδ. 10 – Μέρα 3: Android: `cargo-ndk`, `.so`, bindings σε Kotlin 🔧

Χθες γράψαμε το API. Σήμερα το κάνουμε κάτι που φορτώνει μια Android app: ένα `libmovies_ffi.so` ανά αρχιτεκτονική, κι ένα αρχείο Kotlin που το καλεί. Στο τέλος της μέρας μια άδεια Android app θα τυπώνει στο Logcat δεδομένα από τη Rust.

**Χρόνος:** Θεωρία 20' · Άσκηση 40'

## Θεωρία (20')

### 1. `cargo-ndk`
Το `cargo-ndk` είναι ένα `cargo` subcommand που βρίσκει το NDK, ρυθμίζει linker και C compiler ανά target (όλα όσα είδαμε στην εβδ. 9, Μέρα 1) και βάζει τα `.so` στη δομή φακέλων που περιμένει το Android.
```powershell
cargo install cargo-ndk
rustup target add aarch64-linux-android x86_64-linux-android   # αν δεν τα έχεις ήδη
```
Αν έχεις εγκαταστήσει το NDK από το Android Studio στην προεπιλεγμένη θέση, το `cargo-ndk` βρίσκει μόνο του την πιο πρόσφατη έκδοση. Αλλιώς όρισε το `ANDROID_NDK_HOME` στον φάκελο του NDK.

### 2. Build για Android
Από το `projects/movies/movies-ffi`:
```powershell
cargo ndk -t arm64-v8a -t x86_64 -o ../../movies-android/app/src/main/jniLibs build --release
```
| Κομμάτι | Τι σημαίνει |
|---|---|
| `-t arm64-v8a` | κινητά (= `aarch64-linux-android`) |
| `-t x86_64` | emulator στο PC σου |
| `-o .../jniLibs` | πού να αντιγραφούν τα `.so` |
| `build --release` | το κανονικό `cargo build` που θα τρέξει για κάθε target |

Αποτέλεσμα:
```
movies-android/app/src/main/jniLibs/
├── arm64-v8a/libmovies_ffi.so
└── x86_64/libmovies_ffi.so
```
Το Gradle πακετάρει αυτόματα ό,τι βρίσκεται στο `jniLibs/` μέσα στο APK. Τα αρχικά αρχεία μένουν στο `target/aarch64-linux-android/release/` της ρίζας του repo (κοινό `target/`).

💡 Τα `.so` σε `--release` είναι αρκετά MB. Για μικρότερο μέγεθος, στο `projects/movies/Cargo.toml` βάλε `[profile.release]` με `strip = true` και `lto = true` (το ξαναβλέπουμε στην εβδ. 12).

### 3. Παραγωγή Kotlin bindings
Το `uniffi-bindgen` σε **library mode** διαβάζει τα metadata μέσα από το ίδιο το `.so`. Από το `projects/movies/movies-ffi`:
```powershell
cargo run --bin uniffi-bindgen generate `
  --library ../../../target/aarch64-linux-android/release/libmovies_ffi.so `
  --language kotlin `
  --out-dir ../../movies-android/app/src/main/java
```
- Το `cargo run` χτίζει το εργαλείο για το **PC σου**. Το `.so` είναι για Android, αλλά το εργαλείο απλώς το διαβάζει, δεν το εκτελεί.
- Παράγεται το `app/src/main/java/uniffi/movies_ffi/movies_ffi.kt`, με `package uniffi.movies_ffi`.
- Αν δεις προειδοποίηση ότι λείπει το `ktlint`, αγνόησέ την: απλώς δεν μορφοποιήθηκε το αρχείο.

⚠️ Τα bindings και το `.so` πρέπει να βγαίνουν **από τον ίδιο κώδικα**. Αν αλλάξεις το API της Rust και ξεχάσεις να ξαναπαράγεις το `.kt`, η app σκάει στο ξεκίνημα με μήνυμα για checksum/API mismatch. Γι' αυτό τα κάνουμε πάντα μαζί, με ένα script.

### 4. JNA στο Gradle
Ο παραγόμενος κώδικας καλεί το `.so` μέσω της **JNA** (Java Native Access), όχι με χειρόγραφο JNI. Στο `app/build.gradle.kts`:
```kotlin
dependencies {
    // ελάχιστη έκδοση κατά τα docs του UniFFI· βάλε την πιο πρόσφατη από το Maven Central
    implementation("net.java.dev.jna:jna:5.12.0@aar")
}
```
Το `@aar` είναι σημαντικό: η Android έκδοση της JNA περιέχει το δικό της native κομμάτι για κάθε ABI. Η σκέτη `jar` είναι για desktop Java.

### 5. Τι βλέπεις στην Kotlin
Το χθεσινό API, «μεταφρασμένο»:
```kotlin
import uniffi.movies_ffi.FfiException
import uniffi.movies_ffi.MoviesApp
import uniffi.movies_ffi.SortOrder
import uniffi.movies_ffi.ffiVersion

val dbPath = context.filesDir.resolve("movies.db").absolutePath

MoviesApp(dbPath, null).use { app ->              // constructor = #[uniffi::constructor]
    Log.d("Movies", "Rust ${ffiVersion()}")
    val favorites = app.listFavorites(SortOrder.TITLE)   // List<FfiMovie>
    Log.d("Movies", "Αγαπημένα: ${favorites.size}")
    try {
        app.search("Inception")                     // χωρίς key → exception
    } catch (e: FfiException.MissingApiKey) {
        Log.w("Movies", "Λείπει το TMDB key")
    }
}
```
- `snake_case` → `camelCase`, `Option<String>` → `String?`, `Vec` → `List`.
- Οι τιμές των enums γίνονται `SCREAMING_CASE` (`SortOrder.TITLE`), όπως συνηθίζει η Kotlin.
- Το `MoviesApp` υλοποιεί `AutoCloseable`: το `close()` (ή το `use { }`) αφήνει το `Arc` της Rust. Σε μια app που ζει όσο η διεργασία, απλώς το κρατάς σε ένα singleton.

### 6. Άδεια για internet
Η Rust κάνει HTTP, αλλά η άδεια ανήκει στην **app**. Στο `app/src/main/AndroidManifest.xml`, μέσα στο `<manifest>`:
```xml
<uses-permission android:name="android.permission.INTERNET" />
```
Χωρίς αυτήν, το `reqwest` αποτυγχάνει με σφάλμα DNS/σύνδεσης, που μπερδεύει γιατί μοιάζει με πρόβλημα δικτύου.

## Άσκηση (40')
1. Στο Android Studio: *New Project → Empty Activity* (Compose). Όνομα `Movies`, package `com.example.moviesnative`, γλώσσα Kotlin, αποθήκευση στο `projects/movies-android`.
2. `cargo install cargo-ndk` και τρέξε το `cargo ndk ...` της ενότητας 2. Έλεγξε ότι υπάρχουν τα δύο `.so`.
3. Τρέξε το `uniffi-bindgen` της ενότητας 3. Άνοιξε το `movies_ffi.kt`: βρες το `data class FfiMovie`, το `enum class SortOrder` και την κλάση του exception.
4. Πρόσθεσε τη JNA και την άδεια `INTERNET`. Κάνε *Sync Project with Gradle Files*.
5. Στο `onCreate` της `MainActivity` γράψε τον κώδικα της ενότητας 5 (με `Log.d`). Τρέξε σε emulator x86_64 και δες το Logcat με φίλτρο `Movies`.
6. Γράψε το `projects/movies-android/build-rust.ps1` που κάνει με τη σειρά: `cargo ndk ... build --release` και `cargo run --bin uniffi-bindgen generate ...`, με `Set-Location` στο `movies-ffi` και `$ErrorActionPreference = "Stop"`.
7. Στο `projects/movies-android/.gitignore` πρόσθεσε `app/src/main/jniLibs/` και `app/src/main/java/uniffi/`: είναι παραγόμενα, ξαναφτιάχνονται με το script.
8. Άλλαξε στη Rust το `ffi_version` να επιστρέφει `"movies-ffi " + έκδοση`, τρέξε το script και ξανατρέξε την app.
9. **Bonus:** αφαίρεσε το `-t x86_64` και τρέξε στον emulator. Τι λάθος βλέπεις στο Logcat (`UnsatisfiedLinkError`); Τι σου λέει για τα ABIs;

Τρέξιμο: `.\build-rust.ps1` και μετά *Run* στο Android Studio, μέσα στο `projects/movies-android`

## Κλείσιμο της μέρας
Τσέκαρε τη μέρα (κουτάκι παρακάτω) και κάνε `git add .`, `git commit -m "Εβδ. 10 – Μέρα 3"`, `git push`.
