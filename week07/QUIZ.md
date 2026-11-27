# 📝 Κουίζ · Εβδ. 7: Tauri 2 για desktop

## Το Tauri ενσωματώνει δικό του Chromium σε κάθε installer, όπως το Electron.
- [ ] Σωστό
- [x] Λάθος
> Το Tauri χρησιμοποιεί το WebView του λειτουργικού (WebView2 στα Windows, WKWebView στο macOS, WebKitGTK στο Linux). Γι' αυτό οι installers είναι λίγα MB.

## Γιατί ο κώδικας ενός Tauri 2 app γράφεται στο `lib.rs` και όχι στο `main.rs`;
- [ ] Γιατί το `main.rs` δεν επιτρέπει macros
- [x] Γιατί στο mobile το app γίνεται compile ως βιβλιοθήκη, με entry point το `#[cfg_attr(mobile, tauri::mobile_entry_point)]`
- [ ] Γιατί το `cargo` δεν χτίζει binaries για Tauri
- [ ] Γιατί έτσι τρέχει πιο γρήγορα στο desktop
> Το `main.rs` απλώς καλεί το `run()` του lib για το desktop. Android και iOS φορτώνουν το ίδιο crate ως βιβλιοθήκη.

## Κάνει compile και δουλεύουν και τα δύο commands;
```rust
tauri::Builder::default()
    .invoke_handler(tauri::generate_handler![greet])
    .invoke_handler(tauri::generate_handler![add])
```
- [ ] Ναι, και τα δύο commands είναι διαθέσιμα
- [x] Κάνει compile, αλλά μόνο το `add` είναι διαθέσιμο
- [ ] Δεν κάνει compile
- [ ] Κάνει compile, αλλά μόνο το `greet` είναι διαθέσιμο
> Το δεύτερο `invoke_handler` αντικαθιστά το πρώτο. Όλα τα commands μπαίνουν σε ένα `generate_handler![greet, add]`.

## Με ποια κλήση από το JS δουλεύει αυτό το command;
```rust
#[tauri::command]
fn rate_movie(movie_id: i64, stars: u8) -> String { format!("{movie_id}: {stars}") }
```
- [ ] `invoke("rateMovie", { movieId: 1, stars: 5 })`
- [ ] `invoke("rate_movie", { movie_id: 1, stars: 5 })`
- [x] `invoke("rate_movie", { movieId: 1, stars: 5 })`
- [ ] `invoke("rateMovie", { movie_id: 1, stars: 5 })`
> Το όνομα του command μένει όπως στη Rust. Τα ορίσματα στο JS γράφονται camelCase, εκτός αν βάλεις `rename_all = "snake_case"`.

## Όταν ένα command επιστρέφει `Err(...)`, το Promise του `invoke` κάνει reject.
- [x] Σωστό
- [ ] Λάθος
> `Ok` γίνεται resolve με την τιμή, `Err` γίνεται reject και το πιάνεις με `try/catch`. Γι' αυτό το error type πρέπει να είναι `Serialize`.

## Κάνει compile;
```rust
#[tauri::command]
fn open_file(path: String) -> Result<String, std::io::Error> {
    std::fs::read_to_string(path)
}
```
- [ ] Ναι
- [x] Όχι, γιατί το `std::io::Error` δεν υλοποιεί `Serialize`
- [ ] Όχι, γιατί τα commands δεν επιστρέφουν `Result`
- [ ] Όχι, γιατί λείπει το `async`
> Το error ενός command πρέπει να είναι `Serialize`. Λύσεις: `.map_err(|e| e.to_string())` ή δικό σου enum με `thiserror` και `impl Serialize`.

## Τι γίνεται αν ένα command ζητήσει `State<'_, Counter>` ενώ έκανες `.manage(Mutex::new(Counter::default()))`;
- [ ] Compile error
- [ ] Το Tauri τυλίγει αυτόματα το `Counter` σε `Mutex`
- [x] Κάνει compile, αλλά η κλήση αποτυγχάνει στο runtime με «state not managed»
- [ ] Παίρνεις ένα νέο, κενό `Counter`
> Ο τύπος του state ελέγχεται στο runtime. Ένα type alias (`type AppState = Mutex<Counter>;`) αποτρέπει το λάθος.

## Για managed state στο Tauri πρέπει να το τυλίξεις σε `Arc<Mutex<T>>`.
- [ ] Σωστό
- [x] Λάθος
> Το Tauri κρατά ήδη το state με ασφάλεια ανάμεσα στα threads. Αρκεί `Mutex<T>` (ή σκέτο `T` αν δεν αλλάζει ή είναι ήδη `Sync`).

## Ποιο trait χρειάζεσαι στη Rust για `app.emit("job-progress", payload)`;
- [ ] `tauri::Listener`
- [x] `tauri::Emitter`
- [ ] `tauri::Manager`
- [ ] `serde::Serialize`
> Το `emit` / `emit_to` έρχεται από το `Emitter`. Το payload πρέπει επιπλέον να είναι `Serialize + Clone`.

## Τι κάνει το `npm run tauri add dialog`;
- [ ] Εγκαθιστά μόνο το npm package
- [ ] Εγκαθιστά μόνο το crate
- [ ] Προσθέτει crate και npm package, αλλά τα permissions τα βάζεις πάντα με το χέρι
- [x] Προσθέτει crate, npm package, `.plugin(...)` στο `lib.rs` και το `dialog:default` στις capabilities
> Μία εντολή στήνει και τα δύο μέρη του plugin, το καταχωρίζει και του δίνει το default σετ permissions. Κοίτα το diff μετά.

## Το `fs:default` επιτρέπει στο JS να γράφει σε αρχεία μέσα στο `$APPDATA`.
- [ ] Σωστό
- [x] Λάθος
> Το `fs:default` δίνει ανάγνωση στους φακέλους του app. Για εγγραφή χρειάζεσαι επιπλέον permissions (π.χ. `fs:allow-write-text-file`) με κατάλληλο scope.

## Τι ορίζει ένα αρχείο στο `src-tauri/capabilities/`;
- [ ] Τις εκδόσεις των plugins
- [x] Ποια παράθυρα (με βάση το label) παίρνουν ποια permissions, και σε ποιες πλατφόρμες
- [ ] Ποια commands γίνονται `async`
- [ ] Την CSP του frontend
> Μια capability ενώνει παράθυρα (`windows`), permissions και προαιρετικά `platforms`. Η CSP ρυθμίζεται στο `tauri.conf.json`.

## Πού πρέπει να ζει το TMDB API key σε ένα Tauri app;
- [ ] Σε `VITE_TMDB_KEY` στο `.env` του Vite
- [ ] Hardcoded στο `api.ts`, αφού το app είναι τοπικό
- [x] Μόνο στη Rust (π.χ. μεταβλητή περιβάλλοντος), και το JS καλεί command που κάνει το request
- [ ] Στο `tauri.conf.json`
> Ό,τι μπαίνει στο frontend bundle ή στο config διαβάζεται από όποιον ανοίξει το app. Η Rust κάνει το request και το key δεν φτάνει στο JS.

## Σε ένα `async` command, ορίσματα όπως `&str` ή `State<'_, T>` δουλεύουν μόνο αν η function επιστρέφει `Result`.
- [x] Σωστό
- [ ] Λάθος
> Είναι γνωστός περιορισμός του Tauri για τα async commands. Αλλιώς χρησιμοποίησε owned τύπους όπως `String`.
