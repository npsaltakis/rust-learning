# Εβδ. 9 – Σαββατοκύριακο: Οι «Ταινίες» στο κινητό σου 🎬

**Χρόνος:** 1 ώρα.

Η app `movies-desktop` των εβδομάδων 7–8 τρέχει **χωρίς να ξαναγραφτεί** σε Android: ίδιο React, ίδια commands, ίδιο `movies-core`. Μένουν δύο πραγματικά προβλήματα του κινητού: **πού** μπαίνει η βάση και **πώς** φτάνει το TMDB API key σε ένα τηλέφωνο που δεν έχει `.env`.

## Τι φτιάχνεις
- Το `projects/movies/movies-desktop` τρέχει σε emulator **και** (αν έχεις) σε κινητό Android.
- Η SQLite βάση ζει στον φάκελο δεδομένων της app.
- Οθόνη **«Ρυθμίσεις»** όπου ο χρήστης βάζει το δικό του TMDB key, που αποθηκεύεται με το **store plugin**.
- Τα UI βελτιώματα της Μέρας 4 και τα haptics της Μέρας 5.

## Βήματα

### 1. Android init
Στο `tauri.conf.json` βάλε τελικό identifier, π.χ. `com.example.movies` (χωρίς παύλες, δεν αλλάζει μετά το Google Play). Μετά:
```powershell
cd projects/movies/movies-desktop
npm run tauri android init
npm run tauri android dev
```
Η πρώτη φορά κάνει compile **όλο** το `movies-core` για Android: `rusqlite` με `bundled` (η SQLite σε C μέσω του clang του NDK) και `reqwest` με `rustls`. Αν σκάσει, ξαναδιάβασε τη Μέρα 1, ενότητα 5.

### 2. Η βάση στον φάκελο δεδομένων της app
Στο κινητό δεν υπάρχει «τρέχων φάκελος» στον οποίο μπορείς να γράψεις. Αν από την εβδ. 7 ανοίγεις τη βάση με σχετικό path (`"movies.db"`), άλλαξέ το:
```rust
use tauri::Manager;

.setup(|app| {
    let dir = app.path().app_data_dir()?;      // Android: /data/user/0/<identifier>/...
    std::fs::create_dir_all(&dir)?;
    let repo = MovieRepository::open(dir.join("movies.db"))?;
    // ... manage(...) όπως παρακάτω
    Ok(())
})
```
(Αν οι μέθοδοι του δικού σου `movies-core` λέγονται αλλιώς, π.χ. `new` αντί για `open`, κράτα τα δικά σου ονόματα.) Ο φάκελος είναι ιδιωτικός για την app και σβήνεται όταν την απεγκαταστήσεις.

### 3. Το TMDB key σε κινητό
Στο desktop διαβάζαμε `TMDB_API_KEY` από το περιβάλλον. Στο κινητό **δεν υπάρχουν** μεταβλητές περιβάλλοντος. Επιλογές:

| Τρόπος | Πώς | Κρίση |
|---|---|---|
| Compile-time | `option_env!("TMDB_API_KEY")` μπαίνει στο binary την ώρα του build | ⚠️ μόνο για δοκιμές σου· το key **βγαίνει** από το APK με ένα `strings` |
| Οθόνη ρυθμίσεων | ο χρήστης βάζει το δικό του key, αποθηκεύεται τοπικά | ✅ σωστό για app που μοιράζεις |
| Δικός σου server-proxy | η app μιλάει στον server σου, ο server στο TMDB | ✅ για production· εκτός σκοπού εδώ |

⚠️ **Ποτέ** μην χτίσεις APK για άλλους με το προσωπικό σου key μέσα. Ό,τι υπάρχει στο APK, το διαβάζει όποιος το κατεβάσει.

Πρόσθεσε το store plugin:
```powershell
npm run tauri add store
```
Το state γίνεται «ίσως έχω client»:
```rust
use std::sync::Mutex;
use tauri::{Manager, State};
use tauri_plugin_store::StoreExt;

const SETTINGS: &str = "settings.json";
const KEY_FIELD: &str = "tmdb_api_key";

struct AppState {
    repo: Mutex<MovieRepository>,
    tmdb: Mutex<Option<TmdbClient>>,
}

fn saved_key(app: &tauri::App) -> Option<String> {
    let from_store = app
        .store(SETTINGS)
        .ok()
        .and_then(|store| store.get(KEY_FIELD))
        .and_then(|v| v.as_str().map(String::from));
    // στο desktop κρατάμε και την παλιά συμπεριφορά
    from_store.or_else(|| std::env::var("TMDB_API_KEY").ok())
}

#[tauri::command]
fn set_api_key(app: tauri::AppHandle, state: State<'_, AppState>, key: String) -> Result<(), String> {
    let key = key.trim().to_string();
    let store = app.store(SETTINGS).map_err(|e| e.to_string())?;
    store.set(KEY_FIELD, key.clone());
    store.save().map_err(|e| e.to_string())?;
    *state.tmdb.lock().unwrap() = Some(TmdbClient::new(key));
    Ok(())
}

#[tauri::command]
fn has_api_key(state: State<'_, AppState>) -> bool {
    state.tmdb.lock().unwrap().is_some()
}

#[tauri::command]
async fn search_movies(state: State<'_, AppState>, query: String) -> Result<Vec<Movie>, String> {
    // κλωνοποιούμε τον client ώστε το lock να ελευθερωθεί ΠΡΙΝ το .await
    let client = state
        .tmdb
        .lock()
        .unwrap()
        .clone()
        .ok_or("Βάλε πρώτα TMDB API key στις Ρυθμίσεις")?;
    client.search(&query).await.map_err(|e| e.to_string())
}
```
Στο `setup`: `let tmdb = saved_key(app).map(TmdbClient::new);` και `app.manage(AppState { repo: Mutex::new(repo), tmdb: Mutex::new(tmdb) });`. Πρόσθεσε τα νέα commands στο `generate_handler!`.

💡 Ο `TmdbClient` πρέπει να είναι `Clone` (βάλε `#[derive(Clone)]` στο `movies-core`· ο `reqwest::Client` είναι ήδη φτηνός στο clone, κρατάει `Arc` μέσα). Ένα `std::sync::MutexGuard` δεν επιτρέπεται να «ζει» πάνω από `.await`.

💡 Το store το χρησιμοποιούμε μόνο από τη Rust, άρα το JS δεν χρειάζεται το `store:default` permission. Αν το πρόσθεσε το `tauri add` στο `default.json`, μπορείς να το αφαιρέσεις: λιγότερα δικαιώματα, μικρότερη επιφάνεια επίθεσης.

### 4. Οθόνη «Ρυθμίσεις»
Ένα `Settings.tsx` με `<input type="password">` και κουμπί «Αποθήκευση» που καλεί `invoke("set_api_key", { key })`. Στο ξεκίνημα, αν `invoke<boolean>("has_api_key")` επιστρέψει `false`, πήγαινε τον χρήστη κατευθείαν στις Ρυθμίσεις με ένα μήνυμα «Χρειάζεσαι δωρεάν TMDB API key από το themoviedb.org».

### 5. Στο κινητό
Σύνδεσε κινητό με USB debugging, `npm run tauri android dev` και διάλεξε τη συσκευή. Πρόσθεσε αγαπημένα, κλείσε την app από τις «πρόσφατες» και ξανάνοιξέ την.

## Κριτήρια επιτυχίας
- [ ] `npm run tauri dev` (desktop) δουλεύει όπως πριν, με το key από `.env`
- [ ] `npm run tauri android dev` ανοίγει την app στον emulator
- [ ] Η βάση ανοίγει από το `app_data_dir()` και τα αγαπημένα **επιβιώνουν** κλείσιμο/άνοιγμα της app
- [ ] Χωρίς key η app δείχνει τις Ρυθμίσεις αντί να σκάει
- [ ] Το key αποθηκεύεται με το store plugin και υπάρχει μετά από επανεκκίνηση
- [ ] Κανένα key στον κώδικα, στο `tauri.conf.json` ή στο git (`git grep -i api_key` για έλεγχο)
- [ ] Safe areas και κουμπιά 48px: τίποτα κάτω από το notch ή τη μπάρα χειρονομιών
- [ ] (Αν έχεις κινητό) τρέχει σε πραγματική συσκευή, με δόνηση στο «Προσθήκη στα αγαπημένα»

## Bonus
- Χτίσε APK για εγκατάσταση με καλώδιο: `npm run tauri android build -- --apk --debug` και `adb install <path-του-apk>`.
- Στο `chrome://inspect` κοίτα το tab *Network*: βλέπεις τα requests προς το TMDB; Το key φαίνεται στο URL; Αυτός είναι ακόμα ένας λόγος για server-proxy στην production.
- Με Mac: `npm run tauri ios init` και `npm run tauri ios dev`. Χωρίς Mac: γράψε στο `README.md` του project τι θα έλεγχες πρώτο σε iOS (safe areas, `Info.ios.plist`).

## Κλείσιμο της εβδομάδας
Τσέκαρε το Σαββατοκύριακο (κουτάκι παρακάτω) και κάνε `git add .`, `git commit -m "Εβδ. 9 – Σ/Κ"`, `git push`. Μετά λύσε το κουίζ της εβδομάδας: αν σκοντάψεις σε target triples ή capabilities, γύρνα στις Μέρες 1 και 5.
