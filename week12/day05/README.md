# Εβδ. 12 – Μέρα 5: Logging, crash reporting, updates μετά την κυκλοφορία 📡

Η app είναι στο store. Από εδώ και πέρα δεν βλέπεις την οθόνη του χρήστη: όταν κάτι χαλάει, έχεις μόνο ό,τι κατέγραψες. Σήμερα στήνουμε **logging** με `tracing`, βλέπουμε πού πάνε τα logs σε Android, προσθέτουμε **crash reporting** και ξεκαθαρίζουμε πώς φτάνουν οι **ενημερώσεις** σε desktop και mobile.

**Χρόνος:** Θεωρία 20' · Άσκηση 40'

## Θεωρία (20')

### 1. `tracing`: logs με δομή
```powershell
cargo add tracing
cargo add tracing-subscriber --features env-filter
```
```rust
use tracing::{debug, info, instrument, warn};
use tracing_subscriber::EnvFilter;

fn main() {
    tracing_subscriber::fmt()
        .with_env_filter(
            EnvFilter::try_from_default_env().unwrap_or_else(|_| EnvFilter::new("info")),
        )
        .init();

    info!(version = env!("CARGO_PKG_VERSION"), "εκκίνηση");
    search("matrix");
}

#[instrument]
fn search(query: &str) {
    debug!("αναζήτηση ξεκίνησε");
    warn!(results = 0, "κανένα αποτέλεσμα");
}
```
```powershell
$env:RUST_LOG = "debug"; cargo run          # όλα από debug και πάνω
$env:RUST_LOG = "movies_core=debug,info"; cargo run
```
- Επίπεδα: `error!`, `warn!`, `info!`, `debug!`, `trace!` (όπως PSR-3 / Monolog).
- Τα πεδία (`version = ...`, `results = 0`) είναι **δομημένα**: μπορούν να γίνουν JSON και να φιλτραριστούν.
- Το `#[instrument]` ανοίγει ένα **span** με το όνομα της function και τα ορίσματά της· κάθε log μέσα της το «κουβαλάει».

✅ **Καλή πρακτική:** σε βιβλιοθήκη (π.χ. `movies-core`) βάζεις μόνο `tracing` και macros. Τον subscriber (πού πάνε τα logs) τον στήνει **η εφαρμογή** (`main` / `lib.rs` του Tauri). Σαν το PSR-3: η βιβλιοθήκη δέχεται logger, δεν αποφασίζει.

⚠️ **Ποτέ** μην γράφεις στα logs κωδικούς, tokens, API keys (π.χ. το `TMDB_API_KEY`) ή προσωπικά δεδομένα. Με `#[instrument(skip(api_key))]` εξαιρείς ορίσματα.

### 2. Logs σε Android: logcat
Σε Android το stdout/stderr μιας native βιβλιοθήκης **δεν** εμφανίζεται στο logcat. Χρειάζεσαι κάτι που γράφει στο σύστημα logging του Android:

| App | Λύση |
|---|---|
| Tauri | `npm run tauri add log` → `tauri-plugin-log`, πάνω στο crate `log` |
| Native + UniFFI | crate `android_logger` (για το `log`) ή ένα tracing layer για Android |
| Dioxus | το ενσωματωμένο `dioxus::logger` (πάνω στο `tracing`) |

Tauri, στο `src-tauri/src/lib.rs`:
```rust
use tauri_plugin_log::{Target, TargetKind};

tauri::Builder::default()
    .plugin(
        tauri_plugin_log::Builder::new()
            .target(Target::new(TargetKind::Stdout))
            .level(log::LevelFilter::Info)
            .build(),
    )
```
Για το `log::LevelFilter` χρειάζεσαι και `cargo add log` στο `src-tauri`. Στο capability: `"log:default"`. Από το frontend: `import { info, error } from '@tauri-apps/plugin-log'`.

Το plugin δουλεύει με το crate `log`. Για να φτάσουν εκεί και τα `tracing` events του `movies-core`, ενεργοποίησε το feature `log` του `tracing` (`cargo add tracing --features log`): όταν δεν υπάρχει tracing subscriber, κάθε event γίνεται και `log` record.

Προβολή στο PC:
```powershell
adb logcat | Select-String -Pattern "movies"
```
ή το παράθυρο **Logcat** του Android Studio, με φίλτρο `package:com.example.movies`.

### 3. Crash reporting
Ένα panic στο κινητό του χρήστη είναι αόρατο για σένα, εκτός αν το στείλεις κάπου.

**Δωρεάν, χωρίς κώδικα:** το Play Console έχει **Android vitals** (crashes, ANRs) και το App Store Connect / Xcode Organizer έχει crash reports από χρήστες που έχουν συναινέσει. Για να δεις ονόματα functions της Rust αντί για διευθύνσεις, χρειάζονται τα **native debug symbols**:
```kotlin
// app/build.gradle.kts, μέσα στο android { defaultConfig { ... } }
ndk { debugSymbolLevel = "SYMBOL_TABLE" }
```
Αυτό λειτουργεί μόνο αν τα `.so` **έχουν** symbols. Αν στο `[profile.release]` έβαλες `strip = true` (Μέρα 1), το Gradle δεν έχει τι να εξαγάγει. Για Android, προτίμησε να αφήσεις το Gradle να κάνει το strip (το κάνει ήδη στο release) και κράτα `strip = false` στο Cargo.

**Sentry** (επίσημο Rust SDK, crate `sentry`):
```powershell
cargo add sentry
```
```rust
fn main() {
    let _guard = sentry::init(sentry::ClientOptions {
        dsn: option_env!("SENTRY_DSN").and_then(|d| d.parse().ok()),
        release: sentry::release_name!(),
        send_default_pii: false,
        ..Default::default()
    });
    // ... μετά ξεκινά το runtime / η app
}
```
- Το `_guard` πρέπει να ζει μέχρι το τέλος του `main`: όταν γίνει drop, στέλνει ό,τι εκκρεμεί. Με `let _ = ...` γίνεται drop αμέσως και δεν στέλνεται τίποτα.
- Τα docs του Sentry ζητούν το `sentry::init` **πριν** ξεκινήσει το async runtime. Άρα όχι μέσα σε `#[tokio::main]`, αλλά σε απλό `fn main()` (ή στην αρχή του `run()` του Tauri, πριν το `Builder`).
- Με την προεπιλογή, τα panics καταγράφονται αυτόματα.
- Το DSN δεν είναι μυστικό με την έννοια του password, αλλά **μην** το γράφεις στον κώδικα: το `option_env!` το διαβάζει από μεταβλητή περιβάλλοντος την ώρα του build (από CI secret).

⚠️ **GDPR (γενικό πλαίσιο):** το crash reporting στέλνει δεδομένα σε τρίτο πάροχο. Κράτα `send_default_pii: false`, μην βάζεις προσωπικά δεδομένα στα breadcrumbs, διάλεξε περιοχή δεδομένων ΕΕ αν προσφέρεται, υπόγραψε DPA με τον πάροχο, δήλωσέ το στο privacy policy και στη Data safety / App Privacy, και σκέψου αν χρειάζεται συναίνεση (opt-in) του χρήστη. Για εταιρική app, ρώτα τον DPO.

### 4. Updates: desktop
Ανακεφαλαίωση από την εβδ. 8 Μ3: στο Tauri το `tauri-plugin-updater` κατεβάζει **υπογεγραμμένα** updates από δικό σου endpoint (κλειδιά με `npm run tauri signer generate`, `createUpdaterArtifacts` στο bundle). Το ιδιωτικό κλειδί του updater είναι secret όπως το keystore. Αν διανέμεις από Microsoft Store, οι ενημερώσεις γίνονται από το store.

### 5. Updates: mobile
- Σε Android και iOS οι ενημερώσεις κώδικα γίνονται **μόνο μέσω store**. Οι πολιτικές του Google Play και της Apple απαγορεύουν να κατεβάζει η app εκτελέσιμο κώδικα που αλλάζει τη λειτουργία της έξω από το store. Το `tauri-plugin-updater` είναι μόνο για desktop.
- Αυτό που **μπορείς** να κάνεις: έλεγχος «ελάχιστης έκδοσης». Η app διαβάζει ένα μικρό JSON από τον server σου (`{"min_version": "1.2.0"}`) και, αν είναι παλιά, δείχνει μήνυμα με link στο store.
- Στη native Android app υπάρχει το **Play In-App Updates** API (Kotlin), που δείχνει το update μέσα στην app.
- Κάθε έκδοση στο store: νέο `versionCode` / build number, release notes, και staged rollout ώστε ένα κακό build να φτάσει σε λίγους.

✅ **Καλή πρακτική:** σχεδίασε από την αρχή **backward compatibility** στα δεδομένα: μια παλιά έκδοση της app θα συνεχίσει να τρέχει σε κινητά για μήνες. Migrations στη SQLite (εβδ. 5) και API που δεν σπάει παλιούς clients.

## Άσκηση (40')
1. Στο `movies-core`: `cargo add tracing --features log` και βάλε `#[instrument(skip(self))]` + `info!`/`warn!` στις functions αναζήτησης και αγαπημένων. Κανένα log με το API key.
2. Στις «Ταινίες» (Tauri): `npm run tauri add log`, ρύθμισε target `Stdout` και επίπεδο `Info`.
3. Τρέξε σε emulator και δες τα logs με `adb logcat | Select-String -Pattern "movies"`.
4. Πρόσθεσε κουμπί «Crash test» (μόνο σε debug, `#[cfg(debug_assertions)]`) που καλεί command με `panic!("crash test")`.
5. Φτιάξε δωρεάν λογαριασμό Sentry (ή παράλειψε και γράψε τον κώδικα με κενό DSN), βάλε `sentry::init` στην αρχή του `run()` και δες το panic στο dashboard.
6. Γράψε στο privacy policy της Μέρας 3 μια παράγραφο για το crash reporting.
7. Σχεδίασε τον έλεγχο «ελάχιστης έκδοσης»: JSON σε GitHub Pages και command `check_min_version` που το συγκρίνει με το `env!("CARGO_PKG_VERSION")`.
8. **Bonus:** πρόσθεσε `ndk { debugSymbolLevel = "SYMBOL_TABLE" }` στο Gradle, άλλαξε σε `strip = false` και έλεγξε ότι το AAB περιέχει τα symbols (`BUNDLE-METADATA/com.android.tools.build.debugsymbols`).

Τρέξιμο: `npm run tauri android dev` μέσα στο `projects/movies/movies-desktop` και `adb logcat` σε δεύτερο τερματικό

## Κλείσιμο της μέρας
Τσέκαρε τη μέρα (κουτάκι παρακάτω) και κάνε `git add .`, `git commit -m "Εβδ. 12 – Μέρα 5"`, `git push`.
