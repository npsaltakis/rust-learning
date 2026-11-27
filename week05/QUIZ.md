# 📝 Κουίζ · Εβδ. 5: Concurrency, async, δεδομένα

## Κάνει compile;
```rust
let names = vec!["Άννα", "Βασίλης"];
let h = std::thread::spawn(|| println!("{names:?}"));
h.join().unwrap();
```
- [ ] Ναι, γιατί κάνουμε `join` πριν τελειώσει το `main`
- [x] Όχι, το closure δανείζεται το `names` και θέλει `move`
- [ ] Όχι, γιατί το `Vec` δεν είναι `Send`
- [ ] Ναι, αλλά κάνει panic στο runtime
> Το `thread::spawn` ζητάει closure `'static`: ο compiler δεν «βλέπει» το `join`, άρα το thread μπορεί να ζήσει περισσότερο από το `names`. Με `move` το thread παίρνει την ιδιοκτησία.

## Τι συμβαίνει εδώ;
```rust
let (tx, rx) = std::sync::mpsc::channel();
for i in 0..3 {
    let tx = tx.clone();
    std::thread::spawn(move || tx.send(i).unwrap());
}
for n in rx {
    println!("{n}");
}
println!("τέλος");
```
- [ ] Τυπώνει 0, 1, 2 (με κάποια σειρά) και «τέλος»
- [x] Τυπώνει τους τρεις αριθμούς και μετά κρέμεται, χωρίς «τέλος»
- [ ] Δεν κάνει compile
- [ ] Κάνει panic στο `send`
> Το αρχικό `tx` ζει ακόμα στο `main`, άρα το κανάλι δεν κλείνει ποτέ και το `for n in rx` περιμένει για πάντα. Χρειάζεται `drop(tx)` πριν το `for`.

## Το `try_recv()` μπλοκάρει μέχρι να έρθει μήνυμα.
- [ ] Σωστό
- [x] Λάθος
> Επιστρέφει αμέσως: `Ok(τιμή)` ή `Err(TryRecvError::Empty)`. Αυτό που μπλοκάρει είναι το `recv()`. Γι' αυτό σε GUI χρησιμοποιούμε `try_recv()` σε κάθε frame.

## Το `Rc<T>` μπορεί να σταλεί σε άλλο thread αν το βάλεις σε `move` closure.
- [ ] Σωστό
- [x] Λάθος
> Το `Rc` δεν είναι `Send`, γιατί ο μετρητής του δεν είναι ατομικός. Ο compiler δίνει E0277. Για πολλά threads χρησιμοποιείς `Arc`.

## Πώς ελευθερώνεται το lock ενός `Mutex` στη Rust;
- [ ] Με `mutex.unlock()`
- [x] Όταν το `MutexGuard` γίνει drop (π.χ. βγει από scope)
- [ ] Αυτόματα μετά από ένα timeout
- [ ] Όταν τελειώσει το thread
> RAII: το `lock()` επιστρέφει ένα guard και το lock ελευθερώνεται στο drop του. Δεν υπάρχει μέθοδος `unlock`.

## Ποιος τύπος είναι κατάλληλος για έναν μετρητή που αλλάζουν πολλά threads;
- [ ] `Rc<RefCell<i32>>`
- [ ] `Arc<i32>`
- [x] `Arc<Mutex<i32>>`
- [ ] `&mut i32`
> Το `Arc` δίνει πολλούς ιδιοκτήτες ανάμεσα σε threads και το `Mutex` ασφαλή αλλαγή. Το σκέτο `Arc` δίνει μόνο ανάγνωση. (Για απλό μετρητή υπάρχει και το `AtomicI32`.)

## Ο compiler της Rust σε προστατεύει από data races, αλλά όχι από deadlocks.
- [x] Σωστό
- [ ] Λάθος
> Τα data races αποκλείονται από τους κανόνες ownership και τα `Send`/`Sync`. Ένα deadlock (δύο threads που περιμένουν το ένα το άλλο) είναι λογικό λάθος και κάνει κανονικά compile.

## Τι τυπώνει;
```rust
async fn hello() {
    println!("γεια");
}

#[tokio::main]
async fn main() {
    hello();
    println!("τέλος");
}
```
- [ ] `γεια` και μετά `τέλος`
- [x] Μόνο `τέλος` (με warning του compiler)
- [ ] `τέλος` και μετά `γεια`
- [ ] Δεν κάνει compile
> Τα futures στη Rust είναι lazy: χωρίς `.await` (ή `spawn`) δεν τρέχουν ποτέ. Ο compiler προειδοποιεί ότι το future δεν χρησιμοποιήθηκε.

## Δύο κλήσεις των 200ms και 300ms με `tokio::join!(a(), b())` διαρκούν περίπου:
- [ ] 500ms
- [x] 300ms
- [ ] 200ms
- [ ] 100ms
> Το `join!` τρέχει τα futures ταυτόχρονα και περιμένει όλα, σαν `Promise.all`. Ο συνολικός χρόνος είναι όσο το πιο αργό.

## Μέσα σε `async fn` το `std::thread::sleep` είναι εντάξει, αφού έτσι κι αλλιώς κάνουμε `.await` αργότερα.
- [ ] Σωστό
- [x] Λάθος
> Μπλοκάρει ολόκληρο το thread του runtime και καθυστερεί όλα τα άλλα futures. Σε async κώδικα χρησιμοποιείς `tokio::time::sleep(...).await`, και για μπλοκαριστική δουλειά `spawn_blocking`.

## Χωρίς `.error_for_status()`, τι κάνει το `reqwest` όταν ο server απαντά 404;
- [ ] Επιστρέφει `Err` από το `send()`
- [x] Το `send()` πετυχαίνει, και το πρόβλημα φαίνεται αργότερα (π.χ. αποτυχία στο `.json()`)
- [ ] Κάνει panic
- [ ] Ξαναδοκιμάζει αυτόματα
> Για το `reqwest` ένα 404 είναι έγκυρη HTTP απάντηση. Το `error_for_status()` μετατρέπει τα 4xx/5xx σε `Err`.

## Γιατί στο `movies-core` βάζουμε `rusqlite` με `bundled` και `reqwest` με `rustls`;
- [ ] Για να γίνει πιο μικρό το εκτελέσιμο
- [ ] Γιατί είναι τα defaults και δεν γίνεται αλλιώς
- [x] Για να μην εξαρτόμαστε από SQLite και OpenSSL του συστήματος, ώστε να κάνει εύκολα cross-compile σε Android/iOS
- [ ] Για να τρέχουν πιο γρήγορα τα queries
> Και τα δύο γίνονται compile από πηγαίο κώδικα για κάθε target. Έτσι το ίδιο crate χτίζεται για Windows, Android και iOS χωρίς να ψάχνεις native βιβλιοθήκες για κάθε αρχιτεκτονική.
