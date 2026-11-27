# Εβδ. 3 – Μέρα 1: `Result`, ο τελεστής `?`, `panic!` και πότε 🧯

Η Rust δεν έχει exceptions. Ένα λάθος που μπορεί να συμβεί (αρχείο που λείπει, άκυρος αριθμός) είναι **τιμή** που επιστρέφεις, και ο compiler σε αναγκάζει να την κοιτάξεις. Σήμερα μαθαίνεις το `Result`, τον τελεστή `?` που κάνει τον χειρισμό σύντομο, και πότε ένα `panic!` είναι η σωστή απάντηση.

**Χρόνος:** Θεωρία 20' · Άσκηση 40'

## Θεωρία (20')

### 1. Δύο ειδών λάθη
| Είδος | Παράδειγμα | Στη Rust | Στην PHP |
|---|---|---|---|
| **Αναμενόμενο** (recoverable) | αρχείο που λείπει, κακή είσοδος χρήστη | `Result<T, E>` | `throw` + `try/catch` |
| **Bug** (unrecoverable) | index εκτός ορίων, «αδύνατη» κατάσταση | `panic!` | fatal error |

Το `Result` είναι ένα απλό enum, όπως το `Option` της προηγούμενης εβδομάδας:
```rust
enum Result<T, E> {
    Ok(T),    // πέτυχε, με την τιμή
    Err(E),   // απέτυχε, με το λάθος
}
```

### 2. Χειρισμός με `match`
```rust
fn main() {
    let input = "42";
    match input.parse::<i32>() {
        Ok(n) => println!("Αριθμός: {n}"),
        Err(e) => println!("Άκυρο: {e}"),
    }
}
```
Το `parse` επιστρέφει `Result<i32, ParseIntError>`. Αν προσπαθήσεις να χρησιμοποιήσεις το αποτέλεσμα σαν `i32` χωρίς να το «ανοίξεις», δεν κάνει compile. Ξεχασμένο `catch` δεν υπάρχει.

### 3. Δικές σου functions που επιστρέφουν `Result`
```rust
fn parse_age(s: &str) -> Result<u8, String> {
    let age: u8 = match s.trim().parse() {
        Ok(n) => n,
        Err(_) => return Err(format!("«{s}» δεν είναι ηλικία")),
    };
    if age > 130 {
        return Err(format!("{age} χρονών; Μάλλον όχι"));
    }
    Ok(age)
}
```
💡 Το `String` ως τύπος λάθους είναι μια χαρά για αρχή. Στην εβδ. 4 θα φτιάξουμε σωστά error enums με το `thiserror`.

### 4. Ο τελεστής `?`
Το `?` σημαίνει: «αν είναι `Ok`, δώσε μου την τιμή· αν είναι `Err`, κάνε **αμέσως** `return` το λάθος».
```rust
use std::fs;
use std::io;

fn first_line(path: &str) -> Result<String, io::Error> {
    let text = fs::read_to_string(path)?;          // Err → return Err(...)
    let line = text.lines().next().unwrap_or("");
    Ok(line.to_string())
}
```
Χωρίς `?` θα έγραφες `match` σε κάθε βήμα. Με `?` ο κώδικας διαβάζεται σαν «ευτυχισμένο σενάριο», όπως με exceptions, αλλά το λάθος φαίνεται στην **υπογραφή** της function.

⚠️ Το `?` δουλεύει μόνο μέσα σε function που επιστρέφει `Result` (ή `Option` για `Option`). Στο `fn main()` χωρίς τύπο επιστροφής δεν κάνει compile.

### 5. `main` που επιστρέφει `Result` και `Box<dyn Error>`
```rust
use std::error::Error;

fn main() -> Result<(), Box<dyn Error>> {
    let text = std::fs::read_to_string("config.txt")?;  // io::Error
    let port: u16 = text.trim().parse()?;                // ParseIntError
    println!("Port: {port}");
    Ok(())
}
```
Το `Box<dyn Error>` σημαίνει «οποιοδήποτε λάθος». Το `?` μετατρέπει αυτόματα κάθε λάθος σε αυτόν τον τύπο (μέσω του trait `From`). Αν το `main` επιστρέψει `Err`, το πρόγραμμα τυπώνει `Error: ...` και βγαίνει με exit code 1. Το `dyn` και το `Box` θα τα εξηγήσουμε στη Μέρα 5 και στην εβδ. 4.

### 6. Χρήσιμες μέθοδοι
| Μέθοδος | Τι κάνει |
|---|---|
| `.unwrap()` | δίνει την τιμή, αλλιώς **panic** |
| `.expect("μήνυμα")` | σαν `unwrap`, με δικό σου μήνυμα στο panic |
| `.unwrap_or(0)` | δίνει την τιμή, αλλιώς το `0` |
| `.unwrap_or_default()` | αλλιώς η «κενή» τιμή του τύπου (`0`, `""`) |
| `.map_err(\|e\| ...)` | αλλάζει τον τύπο του λάθους |
| `.ok()` | `Result` → `Option` (πετάει το λάθος) |
| `opt.ok_or("μήνυμα")` | `Option` → `Result` |

```rust
let port: u16 = "abc".parse().unwrap_or(8080);                 // 8080
let n: i32 = "7".parse().map_err(|_| "όχι αριθμός")?;          // μέσα σε fn με Result<_, &str>
```

### 7. Πότε `panic!`
```rust
let v = vec![1, 2, 3];
let x = v[10];                        // panic: index out of bounds
panic!("Αυτό δεν έπρεπε να συμβεί");  // ρητό panic
```
- ✅ Σε **tests**, σε πρωτότυπα, και όταν μια κατάσταση είναι πραγματικά αδύνατη (bug στον δικό σου κώδικα).
- ✅ `expect` με μήνυμα που λέει **γιατί** πιστεύεις ότι δεν θα αποτύχει: `.expect("το regex είναι σταθερό και σωστό")`.
- ❌ Ποτέ για είσοδο χρήστη, αρχεία, δίκτυο. Εκεί επιστρέφεις `Result`.

✅ **Καλή πρακτική:** σε βιβλιοθήκες (κώδικας που καλούν άλλοι) σχεδόν ποτέ `unwrap`. Το αν ένα λάθος είναι «μοιραίο» το αποφασίζει αυτός που καλεί, όχι εσύ.

## Άσκηση (40')
1. Από τη ρίζα: `cargo new week03/day01/exercise --name w03d01`.
2. Γράψε `fn parse_age(s: &str) -> Result<u8, String>` όπως στην ενότητα 3. Στο `main` δοκίμασέ το με `"34"`, `"abc"`, `"200"` και τύπωσε το αποτέλεσμα με `match`.
3. Γράψε `fn sum_line(line: &str) -> Result<i32, std::num::ParseIntError>` που παίρνει `"3 4 10"`, κάνει `split_whitespace()`, `parse` κάθε κομμάτι με `?` και επιστρέφει το άθροισμα.
4. Φτιάξε `numbers.txt` δίπλα στο `Cargo.toml` με μερικές γραμμές αριθμών. Γράψε `fn sum_file(path: &str) -> Result<i32, Box<dyn std::error::Error>>` που διαβάζει το αρχείο (`fs::read_to_string`) και αθροίζει όλες τις γραμμές με τη `sum_line`.
5. Άλλαξε το `main` σε `fn main() -> Result<(), Box<dyn std::error::Error>>` και κάλεσε `sum_file("numbers.txt")?`.
6. Σβήσε το αρχείο και τρέξε ξανά: δες το `Error: ...` και το exit code (`$LASTEXITCODE` στο PowerShell).
7. Βάλε στο αρχείο μια γραμμή `5 πέντε`. Τι λάθος βγαίνει τώρα; Πρόσθεσε `.map_err(|e| format!("γραμμή {}: {e}", i + 1))` ώστε το μήνυμα να λέει ποια γραμμή φταίει (θα χρειαστείς `.lines().enumerate()`).
8. Γράψε `fn first_even(v: &[i32]) -> Option<i32>` και μέσα σε μια άλλη function που επιστρέφει `Option` χρησιμοποίησε `first_even(&v)?`: το `?` δουλεύει και με `Option`.
9. **Bonus:** γράψε `let x: i32 = "abc".parse().unwrap();` και τρέξε με `$env:RUST_BACKTRACE=1; cargo run`. Διάβασε το backtrace και μετά κάνε το `expect` με καλό μήνυμα.

Τρέξιμο: `cargo run` μέσα στο `week03/day01/exercise`

## Κλείσιμο της μέρας
Τσέκαρε τη μέρα (κουτάκι παρακάτω) και κάνε `git add .`, `git commit -m "Εβδ. 3 – Μέρα 1"`, `git push`.
