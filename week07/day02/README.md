# Εβδ. 7 – Μέρα 2: Commands: κλήση Rust από το frontend 📞

Τα **commands** είναι το «API» του app σου: functions της Rust που το React καλεί σαν να ήταν `fetch`, μόνο που δεν υπάρχει server ούτε HTTP. Σήμερα μαθαίνεις να τα ορίζεις, να περνάς ορίσματα, να επιστρέφεις δεδομένα και errors.

**Χρόνος:** Θεωρία 20' · Άσκηση 40'

## Θεωρία (20')

### 1. Ορισμός και καταχώριση
```rust
// src-tauri/src/lib.rs
#[tauri::command]
fn add(a: i32, b: i32) -> i32 {
    a + b
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![greet, add]) // ΟΛΑ σε ΕΝΑ generate_handler!
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
```
⚠️ Αν καλέσεις `.invoke_handler(...)` δύο φορές, το δεύτερο **αντικαθιστά** το πρώτο. Βάλε όλα τα commands σε ένα `generate_handler!`.

⚠️ Commands μέσα στο `lib.rs` **δεν** πρέπει να είναι `pub`. Αν τα βάλεις σε module (π.χ. `commands.rs`), εκεί γίνονται `pub` και τα γράφεις `generate_handler![commands::add]`. Το όνομα στο JS μένει σκέτο `add`, άρα πρέπει να είναι μοναδικό.

### 2. Κλήση από React
```tsx
import { invoke } from "@tauri-apps/api/core";

const sum = await invoke<number>("add", { a: 2, b: 3 }); // 5
```
- Το `invoke` επιστρέφει **Promise**, πάντα. Ακόμη κι αν το command είναι sync στη Rust.
- Το generic `<number>` είναι μόνο για το TypeScript: **δεν** ελέγχεται στο runtime.

### 3. Ονόματα ορισμάτων: camelCase ↔ snake_case
```rust
#[tauri::command]
fn rate_movie(movie_id: i64, stars: u8) -> String {
    format!("Η ταινία {movie_id} πήρε {stars} αστέρια")
}
```
```ts
await invoke("rate_movie", { movieId: 42, stars: 5 });   // ✅ camelCase στο JS
await invoke("rate_movie", { movie_id: 42, stars: 5 });  // ❌ "missing required key movieId"
```
Το όνομα του **command** μένει όπως στη Rust (`rate_movie`). Τα **ορίσματα** γίνονται camelCase. Αν θες snake_case και στο JS: `#[tauri::command(rename_all = "snake_case")]`.

### 4. Structs: `serde` και στις δύο κατευθύνσεις
Ό,τι επιστρέφεις πρέπει να είναι `Serialize`. Ό,τι δέχεσαι πρέπει να είναι `Deserialize`. Το Tauri τα μετατρέπει σε/από JSON.
```rust
use serde::{Deserialize, Serialize};

#[derive(Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]          // ίδια ονόματα πεδίων με το TS
struct Note {
    id: u32,
    title: String,
    created_at: String,
}

#[tauri::command]
fn echo_note(note: Note) -> Note {
    Note { title: note.title.to_uppercase(), ..note }
}
```
```ts
type Note = { id: number; title: string; createdAt: string };
const n = await invoke<Note>("echo_note", { note: { id: 1, title: "γεια", createdAt: "2026-11-27" } });
```
💡 Το `rename_all = "camelCase"` του **serde** αφορά τα **πεδία** του struct. Το `rename_all` του **tauri::command** αφορά τα **ορίσματα** της function. Δύο διαφορετικά πράγματα.

### 5. Errors: `Result<T, E>` όπου το `E: Serialize`
`Ok` → το Promise κάνει resolve. `Err` → κάνει **reject** και πας στο `catch`.
```rust
#[tauri::command]
fn divide(a: f64, b: f64) -> Result<f64, String> {
    if b == 0.0 {
        return Err("Διαίρεση με το μηδέν".into());
    }
    Ok(a / b)
}
```
```ts
try {
  await invoke<number>("divide", { a: 1, b: 0 });
} catch (e) {
  console.error(e); // "Διαίρεση με το μηδέν"
}
```
⚠️ Το `std::io::Error` και τα περισσότερα error types **δεν** είναι `Serialize`. Για αρχή, `.map_err(|e| e.to_string())`. Αύριο φτιάχνουμε κανονικό error type με `thiserror`.

### 6. Sync ή `async`;
| | `fn` | `async fn` |
|---|---|---|
| Πού τρέχει | στο **main thread** (κολλάει το UI αν αργεί) | σε async runtime, χωρίς να μπλοκάρει |
| Για | γρήγορους υπολογισμούς | δίκτυο, αρχεία, DB, ό,τι αργεί |
```rust
#[tauri::command]
async fn slow_hello(name: String) -> String {       // String, όχι &str
    tokio::time::sleep(std::time::Duration::from_secs(2)).await;
    format!("Γεια σου, {name}, μετά από 2 δευτερόλεπτα")
}
```
⚠️ Σε `async` command, ορίσματα με δανεισμό (`&str`, `State<'_, T>`) δεν γίνονται compile αν η function δεν επιστρέφει `Result`. Λύσεις: owned τύποι (`String`), ή επιστροφή `Result<T, E>`.

💡 Για το `tokio::time::sleep` χρειάζεσαι `cargo add tokio --features time` μέσα στο `src-tauri`. Το Tauri τρέχει ήδη Tokio από κάτω.

### 7. Ειδικά ορίσματα που «γεμίζει» το Tauri
Μπορείς να ζητήσεις στην υπογραφή `app: tauri::AppHandle` ή `window: tauri::WebviewWindow`. Δεν τα περνάς από το JS, τα βάζει το Tauri.
```rust
#[tauri::command]
fn whoami(window: tauri::WebviewWindow) -> String {
    format!("Με κάλεσε το παράθυρο '{}'", window.label())
}
```

## Άσκηση (40')
Στο `week07/tauri-lab`:
1. Φτιάξε `src-tauri/src/commands.rs` και δήλωσέ το με `mod commands;` στο `lib.rs`. Μετακίνησε εκεί το `greet` (ως `pub fn`).
2. Γράψε `add(a: i32, b: i32) -> i32` και `divide(a: f64, b: f64) -> Result<f64, String>`. Καταχώρισέ τα στο ίδιο `generate_handler!`.
3. Στο React φτιάξε μια μικρή αριθμομηχανή: δύο `<input type="number">`, κουμπιά «+» και «÷», και το αποτέλεσμα ή το error σε κόκκινο.
4. Γράψε `word_stats(text: String) -> WordStats` με struct `{ words: usize, chars: usize, longest_word: String }` (`Serialize` + `#[serde(rename_all = "camelCase")]`). Δείξε τα στατιστικά ζωντανά καθώς γράφεις σε ένα `<textarea>`.
5. Γράψε `rate_movie(movie_id: i64, stars: u8) -> Result<String, String>` που επιστρέφει `Err` αν `stars > 5`. Κάλεσέ το **πρώτα** με `movie_id` στο JS, διάβασε το error στην console, και μετά διόρθωσε σε `movieId`.
6. Γράψε `async fn slow_hello(name: String)` με καθυστέρηση 2". Δείξε «Φόρτωση…» στο React όσο περιμένεις. Βεβαιώσου ότι το παράθυρο μένει responsive (μπορείς να το μετακινήσεις).
7. Κάνε το `slow_hello` **sync** με `std::thread::sleep` και ξανατρέξε. Τι παθαίνει το UI; Γύρνα το σε `async`.
8. **Bonus:** φτιάξε `src/api.ts` με typed wrappers (`export const add = (a: number, b: number) => invoke<number>("add", { a, b })`), ώστε τα components να μη γράφουν ποτέ string ονόματα commands.

Τρέξιμο: `npm run tauri dev` μέσα στο `week07/tauri-lab`

## Κλείσιμο της μέρας
Τσέκαρε τη μέρα (κουτάκι παρακάτω) και κάνε `git add .`, `git commit -m "Εβδ. 7 – Μέρα 2"`, `git push`.
