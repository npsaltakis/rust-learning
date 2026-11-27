# Εβδ. 5 – Μέρα 3: `async` / `await` και `tokio` ⚡

Αν έχεις γράψει `async function` και `await fetch(...)` στο TypeScript, ξέρεις ήδη την ιδέα. Η Rust έχει την ίδια σύνταξη, με μια μεγάλη διαφορά: **δεν έχει ενσωματωμένο runtime**. Το διαλέγεις εσύ, και σχεδόν πάντα είναι το `tokio`. Αύριο θα το χρειαστούμε για HTTP, και το Tauri (εβδ. 7) τρέχει πάνω σε αυτό.

**Χρόνος:** Θεωρία 20' · Άσκηση 40'

## Θεωρία (20')

### 1. Threads ή async;
| | Threads (`std::thread`) | Async (`tokio`) |
|---|---|---|
| Κατάλληλο για | υπολογισμούς (CPU) | αναμονή (δίκτυο, αρχεία, timers) |
| Κόστος ανά εργασία | ένα thread του OS (MB stack) | ένα μικρό `Future` (bytes) |
| 10.000 ταυτόχρονες αιτήσεις | δύσκολο | εύκολο |
| Αντίστοιχο που ξέρεις | `pcntl_fork`, workers | το event loop του Node |

### 2. Τι είναι ένα `Future`
```rust
async fn hello() -> String {
    "γεια".to_string()
}
```
Το `async fn` **δεν τρέχει** όταν το καλείς. Επιστρέφει ένα `Future<Output = String>`, μια «συνταγή» που κάποιος πρέπει να εκτελέσει. Αυτός ο «κάποιος» είναι ο **executor** (runtime).

🆕 Διαφορά από το JS: ένα `Promise` ξεκινάει αμέσως. Ένα Rust `Future` είναι **lazy**: αν δεν κάνεις `.await` (ή `spawn`), δεν τρέχει ποτέ. Ο compiler σού δίνει warning `unused implementer of Future that must be used`.

### 3. Στήσιμο του `tokio`
```powershell
cargo add tokio --features full
```
```rust
use std::time::Duration;

#[tokio::main]
async fn main() {
    println!("ξεκινάω");
    tokio::time::sleep(Duration::from_millis(500)).await;
    println!("μετά από μισό δευτερόλεπτο");
}
```
Το `#[tokio::main]` είναι macro που μετατρέπει το `async fn main` σε κανονικό `fn main` που φτιάχνει ένα runtime και τρέχει μέσα του το future σου. Το feature `full` ενεργοποιεί τα πάντα (timers, I/O, macros, multi-thread runtime). Σε βιβλιοθήκες προτιμάμε μόνο όσα features χρειαζόμαστε.

⚠️ Μέσα σε `async` κώδικα **μη** χρησιμοποιείς `std::thread::sleep`: μπλοκάρει ολόκληρο το thread του runtime. Χρησιμοποίησε `tokio::time::sleep(...).await`.

### 4. Σειριακά ή ταυτόχρονα: `join!`
```rust
async fn fetch(name: &str, ms: u64) -> String {
    tokio::time::sleep(Duration::from_millis(ms)).await;
    format!("{name} έτοιμο")
}

#[tokio::main]
async fn main() {
    // σειριακά: ~300ms
    let a = fetch("A", 100).await;
    let b = fetch("B", 200).await;

    // ταυτόχρονα: ~200ms, σαν Promise.all
    let (c, d) = tokio::join!(fetch("C", 100), fetch("D", 200));
    println!("{a} {b} {c} {d}");
}
```

### 5. `tokio::spawn`: εργασίες στο παρασκήνιο
```rust
let handle = tokio::spawn(async {
    fetch("E", 100).await
});
// ... άλλη δουλειά εδώ ...
let result: String = handle.await.unwrap(); // JoinHandle<String>
```
Το `tokio::spawn` είναι το async αντίστοιχο του `thread::spawn`: ζητάει future που είναι `Send + 'static`, άρα συχνά χρειάζεται `async move { ... }`. Το `.await` στο handle δίνει `Result` (`Err` αν η εργασία έκανε panic ή ακυρώθηκε).

### 6. `select!`: όποιο τελειώσει πρώτο
```rust
tokio::select! {
    r = fetch("αργό", 5_000) => println!("{r}"),
    _ = tokio::time::sleep(Duration::from_secs(1)) => println!("timeout!"),
}
```
Σαν `Promise.race`. Το future που «χάνει» γίνεται drop, δηλαδή ακυρώνεται. Για απλό timeout υπάρχει και έτοιμο: `tokio::time::timeout(dur, fut).await` που δίνει `Result`.

### 7. Async και errors
Το `?` δουλεύει κανονικά μέσα σε `async fn`, και το `main` μπορεί να επιστρέφει `Result`:
```rust
#[tokio::main]
async fn main() -> Result<(), Box<dyn std::error::Error>> {
    let text = tokio::fs::read_to_string("Cargo.toml").await?;
    println!("{} γραμμές", text.lines().count());
    Ok(())
}
```

### 8. Βαρύς υπολογισμός μέσα σε async
Αν πρέπει να τρέξεις κάτι που «τρώει» CPU ή μπλοκάρει (π.χ. SQLite), βάλ' το σε `tokio::task::spawn_blocking(|| ...)`. Τρέχει σε ξεχωριστή «δεξαμενή» threads και δεν καθυστερεί τα υπόλοιπα futures.

✅ **Καλή πρακτική:** async για I/O, threads για CPU. Μην τα κάνεις όλα async «επειδή είναι μοντέρνο»: στο Σ/Κ η βάση θα μείνει **sync** και μόνο το HTTP θα είναι async.

## Άσκηση (40')
1. `cargo new week05/day03/exercise --name w05d03` και `cargo add tokio --features full`.
2. Γράψε `async fn download(name: &str, ms: u64) -> usize` που κάνει `sleep` για `ms` και επιστρέφει `name.len()`.
3. Κάλεσέ τη 3 φορές σειριακά (100, 200, 300ms) και μέτρησε με `Instant` (~600ms).
4. Κάν' το ίδιο με `tokio::join!` (~300ms).
5. Ξεκίνα 10 εργασίες με `tokio::spawn` σε `for`, μάζεψε τα `JoinHandle` σε `Vec`, κάνε `.await` το καθένα και άθροισε τα αποτελέσματα.
6. Με `tokio::select!` βάλε «αγώνα» ανάμεσα σε ένα `download` 2 δευτερολέπτων και ένα `sleep` 1 δευτερολέπτου. Τύπωσε ποιο κέρδισε.
7. Γράψε το ίδιο με `tokio::time::timeout` και χειρίσου το `Err(_)` με μήνυμα «άργησε».
8. Κάλεσε `download("x", 100);` **χωρίς** `.await`. Διάβασε το warning και εξήγησε σε σχόλιο γιατί δεν τυπώθηκε τίποτα.
9. **Bonus:** κάνε το `main` να επιστρέφει `Result<(), Box<dyn std::error::Error>>`, διάβασε το `Cargo.toml` με `tokio::fs::read_to_string` και τύπωσε πόσες dependencies έχει (γραμμές μετά το `[dependencies]`).

Τρέξιμο: `cargo run` μέσα στο `week05/day03/exercise`

## Κλείσιμο της μέρας
Τσέκαρε τη μέρα (κουτάκι παρακάτω) και κάνε `git add .`, `git commit -m "Εβδ. 5 – Μέρα 3"`, `git push`.
