# Εβδ. 5 – Μέρα 1: Threads, `move` closures, channels 🧵

Στην PHP κάθε request τρέχει μόνο του και σπάνια σκέφτεσαι threads. Σε μια desktop ή mobile εφαρμογή όμως, ό,τι αργό (δίκτυο, δίσκος, υπολογισμοί) πρέπει να φύγει από το «κύριο» thread, αλλιώς το UI παγώνει. Η Rust σού δίνει πραγματικά threads του λειτουργικού και ο compiler σε προστατεύει από **data races**.

**Χρόνος:** Θεωρία 20' · Άσκηση 40'

## Θεωρία (20')

### 1. Το πρώτο thread: `std::thread::spawn`
```rust
use std::thread;
use std::time::Duration;

fn main() {
    let handle = thread::spawn(|| {
        for i in 1..=3 {
            println!("worker: {i}");
            thread::sleep(Duration::from_millis(100));
        }
    });

    println!("main: περιμένω...");
    handle.join().unwrap(); // περιμένει να τελειώσει το thread
    println!("main: τέλος");
}
```
- Το `spawn` παίρνει ένα closure και επιστρέφει `JoinHandle<T>`.
- Το `join()` μπλοκάρει μέχρι να τελειώσει το thread. Επιστρέφει `Result`: `Err` αν το thread έκανε `panic!`.
- Αν το `main` τελειώσει, το πρόγραμμα κλείνει **και σκοτώνει** όσα threads τρέχουν ακόμα. Γι' αυτό κάνουμε `join`.

### 2. Τιμή επιστροφής από thread
```rust
let handle = thread::spawn(|| (1..=1_000_000u64).sum::<u64>());
let total: u64 = handle.join().unwrap();
println!("{total}");
```
Σαν ένα `Promise` στο TypeScript που το `await`-άρεις με `join()`, μόνο που εδώ υπάρχει πραγματικό δεύτερο thread.

### 3. `move` closures
```rust
let names = vec!["Άννα", "Βασίλης"];
let handle = thread::spawn(move || {
    println!("{names:?}"); // το thread έχει πλέον το names
});
handle.join().unwrap();
// println!("{names:?}"); // ❌ error[E0382]: borrow of moved value
```
Χωρίς `move` ο compiler διαμαρτύρεται: «closure may outlive the current function, but it borrows `names`». Το thread μπορεί να ζήσει περισσότερο από τη function που το ξεκίνησε, άρα δεν επιτρέπεται να **δανειστεί** τοπικές μεταβλητές. Με `move` του δίνεις την **ιδιοκτησία** (ownership).

💡 Αν θες να κρατήσεις και εσύ αντίγραφο: `let names2 = names.clone();` πριν το `spawn`, και `move` το αντίγραφο.

### 4. Channels: «μην μοιράζεσαι μνήμη, στείλε μηνύματα»
```rust
use std::sync::mpsc;
use std::thread;

fn main() {
    let (tx, rx) = mpsc::channel::<String>();

    thread::spawn(move || {
        for word in ["ένα", "δύο", "τρία"] {
            tx.send(word.to_string()).unwrap();
        }
        // εδώ το tx γίνεται drop → το κανάλι κλείνει
    });

    for msg in rx {           // επαναλαμβάνει μέχρι να κλείσει το κανάλι
        println!("πήρα: {msg}");
    }
}
```
`mpsc` = **m**ultiple **p**roducer, **s**ingle **c**onsumer. Πολλοί αποστολείς (`Sender`), ένας παραλήπτης (`Receiver`). Αν σου θυμίζει ουρά εργασιών (queue) σε Laravel, είναι η ίδια ιδέα μέσα στο ίδιο process.

### 5. Πολλοί αποστολείς
```rust
let (tx, rx) = mpsc::channel();
for id in 0..3 {
    let tx = tx.clone();                 // κάθε thread το δικό του Sender
    thread::spawn(move || tx.send(id * 10).unwrap());
}
drop(tx); // ⚠️ αλλιώς το for από κάτω δεν τελειώνει ποτέ
for n in rx {
    println!("{n}");
}
```
⚠️ Το `for n in rx` τελειώνει μόνο όταν γίνουν drop **όλα** τα `Sender`. Ξεχασμένο `tx` στο `main` = πρόγραμμα που κρέμεται.

### 6. Μέθοδοι του `Receiver`
| Μέθοδος | Συμπεριφορά |
|---|---|
| `recv()` | μπλοκάρει μέχρι να έρθει μήνυμα· `Err` αν έκλεισε το κανάλι |
| `try_recv()` | **δεν** μπλοκάρει· `Err(TryRecvError::Empty)` αν δεν υπάρχει τίποτα |
| `recv_timeout(d)` | περιμένει το πολύ `d` |
| `for x in rx` / `rx.iter()` | όλα τα μηνύματα μέχρι να κλείσει |

✅ **Καλή πρακτική:** σε GUI (εβδ. 6) θα χρησιμοποιήσουμε `try_recv()` σε κάθε frame: το UI ρωτάει «ήρθε κάτι;» χωρίς να περιμένει ποτέ.

### 7. Γιατί η Rust εδώ είναι αλλιώτικη
Σε C++ ή Java μπορείς να γράψεις κώδικα όπου δύο threads αλλάζουν το ίδιο `Vec` ταυτόχρονα, και να το μάθεις στην παραγωγή. Στη Rust **δεν κάνει compile**. Οι κανόνες του ownership («ένας ιδιοκτήτης» και «ή πολλά `&` ή ένα `&mut`») ισχύουν και ανάμεσα σε threads. Αύριο βλέπουμε πώς μοιράζεσαι κατάσταση με ασφάλεια.

## Άσκηση (40')
1. Από τη ρίζα του repo: `cargo new week05/day01/exercise --name w05d01`.
2. Γράψε `fn slow_square(n: u64) -> u64` που κάνει `thread::sleep(Duration::from_millis(200))` και επιστρέφει `n * n`.
3. Στο `main` ξεκίνα 5 threads (ένα για κάθε αριθμό 1..=5), μάζεψε τα `JoinHandle` σε `Vec` και κάνε `join` όλα. Τύπωσε το άθροισμα.
4. Μέτρησε τον χρόνο με `std::time::Instant::now()` και `elapsed()`. Σύγκρινε με το να καλείς `slow_square` πέντε φορές στη σειρά (θα δεις ~200ms έναντι ~1s).
5. Ξαναγράψε το βήμα 3 με **channel**: κάθε thread κάνει `tx.send((n, slow_square(n)))`, και το `main` τυπώνει τα αποτελέσματα με τη σειρά που φτάνουν.
6. Βγάλε το `drop(tx)` και δες ότι το πρόγραμμα κρέμεται (`Ctrl+C`). Εξήγησε γιατί σε ένα σχόλιο και ξαναβάλ' το.
7. Δοκίμασε να χρησιμοποιήσεις ένα `Vec` μέσα σε thread **χωρίς** `move`. Διάβασε ολόκληρο το μήνυμα λάθους και διόρθωσέ το.
8. **Bonus:** φτιάξε ένα «progress» thread που στέλνει `0, 10, 20, ... 100` κάθε 100ms, και στο `main` χρησιμοποίησε `try_recv()` μέσα σε `loop` που τυπώνει `.` όταν δεν έχει έρθει τίποτα (με μικρό `sleep`).

Τρέξιμο: `cargo run` μέσα στο `week05/day01/exercise`

## Κλείσιμο της μέρας
Τσέκαρε τη μέρα (κουτάκι παρακάτω) και κάνε `git add .`, `git commit -m "Εβδ. 5 – Μέρα 1"`, `git push`.
