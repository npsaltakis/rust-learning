# Εβδ. 4 – Μέρα 3: Smart pointers: `Box`, `Rc`, `RefCell`, `Arc` 📦

Ο κανόνας «ένας owner, και είτε πολλοί αναγνώστες είτε ένας που γράφει» καλύπτει το 90% του κώδικα. Για το υπόλοιπο 10% (αναδρομικές δομές, δεδομένα με πολλούς ιδιοκτήτες, κατάσταση που αλλάζει μέσα από κοινή reference) υπάρχουν οι smart pointers. Θα τους συναντήσεις σε GUI (egui, Tauri state) και στο async.

**Χρόνος:** Θεωρία 20' · Άσκηση 40'

## Θεωρία (20')

### 1. Η εικόνα με μια ματιά
| Τύπος | Τι λύνει | Κόστος | Threads |
|---|---|---|---|
| `Box<T>` | τιμή στο heap, ένας owner | μία δέσμευση | ✅ |
| `Rc<T>` | **πολλοί owners** (μόνο ανάγνωση) | μετρητής references | ❌ |
| `RefCell<T>` | αλλαγή μέσα από `&` (έλεγχος στο **runtime**) | μετρητής δανεισμών | ❌ |
| `Arc<T>` | σαν `Rc`, για πολλά threads | ατομικός μετρητής | ✅ |
| `Mutex<T>` | σαν `RefCell`, για πολλά threads | κλείδωμα | ✅ (εβδ. 5) |

Στην PHP και τη JS **κάθε** object είναι ουσιαστικά `Rc<RefCell<T>>`: κοινόχρηστο και μεταβλητό από παντού. Η Rust σε βάζει να το ζητήσεις ρητά, μόνο εκεί που το χρειάζεσαι.

### 2. `Box<T>`
```rust
let b = Box::new(5);         // το 5 ζει στο heap
println!("{}", *b + 1);      // 6: το Box συμπεριφέρεται σαν reference
```
Πότε το χρειάζεσαι:
- **Αναδρομικοί τύποι**, που αλλιώς θα είχαν άπειρο μέγεθος:
```rust
enum Expr {
    Num(f64),
    Add(Box<Expr>, Box<Expr>),
    Mul(Box<Expr>, Box<Expr>),
}

fn eval(e: &Expr) -> f64 {
    match e {
        Expr::Num(n) => *n,
        Expr::Add(a, b) => eval(a) + eval(b),
        Expr::Mul(a, b) => eval(a) * eval(b),
    }
}

// (2 + 3) * 4
let e = Expr::Mul(
    Box::new(Expr::Add(Box::new(Expr::Num(2.0)), Box::new(Expr::Num(3.0)))),
    Box::new(Expr::Num(4.0)),
);
println!("{}", eval(&e));    // 20
```
- **Trait objects**: `Box<dyn Shape>`, `Box<dyn Error>` (εβδ. 3).
- Μεγάλα δεδομένα που θες να μετακινείς φθηνά (μετακινείται μόνο ο δείκτης).

### 3. `Rc<T>`: πολλοί ιδιοκτήτες
```rust
use std::rc::Rc;

let config = Rc::new(String::from("dark"));
let a = Rc::clone(&config);      // ΔΕΝ αντιγράφει το String, αυξάνει τον μετρητή
let b = Rc::clone(&config);
println!("{}", Rc::strong_count(&config));   // 3
drop(a);
println!("{}", Rc::strong_count(&config));   // 2
```
Η τιμή καταστρέφεται όταν φύγει ο **τελευταίος** owner. Το `Rc` δίνει μόνο `&T`: δεν μπορείς να αλλάξεις το περιεχόμενο.

✅ **Καλή πρακτική:** γράφε `Rc::clone(&x)` αντί για `x.clone()`. Λειτουργούν ίδια, αλλά έτσι φαίνεται ότι είναι φθηνό clone δείκτη και όχι βαθιά αντιγραφή.

### 4. `RefCell<T>`: interior mutability
```rust
use std::cell::RefCell;

let log = RefCell::new(Vec::new());
log.borrow_mut().push("ξεκίνησε");        // &mut μέσα από &
log.borrow_mut().push("τελείωσε");
println!("{:?}", log.borrow());           // ["ξεκίνησε", "τελείωσε"]
```
Οι κανόνες του borrow checker ισχύουν **ακόμα**, αλλά ελέγχονται στο runtime. Αν τους παραβιάσεις, έχεις panic:
```rust
let cell = RefCell::new(5);
let r1 = cell.borrow_mut();
let r2 = cell.borrow_mut();   // 💥 panic: already borrowed
```
⚠️ Κράτα τα `borrow()` / `borrow_mut()` όσο πιο σύντομα γίνεται, ιδανικά μέσα σε μία έκφραση.

### 5. `Rc<RefCell<T>>`: κοινή, μεταβλητή κατάσταση
```rust
use std::cell::RefCell;
use std::rc::Rc;

#[derive(Debug)]
struct Account { balance: i64 }

let shared = Rc::new(RefCell::new(Account { balance: 100 }));
let wallet = Rc::clone(&shared);
let bank = Rc::clone(&shared);

wallet.borrow_mut().balance -= 30;
bank.borrow_mut().balance += 5;
println!("{}", shared.borrow().balance);    // 75
```
Το κλασικό μοτίβο για γράφους, UI δέντρα και callbacks σε single-thread κώδικα.

💡 Δύο `Rc` που δείχνουν το ένα το άλλο δεν φτάνουν ποτέ μετρητή 0, άρα έχεις διαρροή μνήμης. Για «πίσω» συνδέσεις (παιδί → γονιός) χρησιμοποιείς `std::rc::Weak` (`Rc::downgrade`), που δεν μετράει ως owner.

### 6. `Arc<T>`: το ίδιο, για threads
```rust
use std::sync::Arc;
use std::thread;

let data = Arc::new(vec![1, 2, 3]);
let d = Arc::clone(&data);
let handle = thread::spawn(move || d.iter().sum::<i32>());
println!("{}", handle.join().unwrap());     // 6
```
Το `Rc` δεν κάνει compile με `thread::spawn`: ο compiler το απορρίπτει γιατί ο μετρητής του δεν είναι ασφαλής για threads (δεν είναι `Send`). Για αλλαγές από πολλά threads: `Arc<Mutex<T>>`. Αυτά αναλυτικά στην εβδ. 5.

✅ **Καλή πρακτική:** ξεκίνα πάντα **χωρίς** smart pointers. Αν ο borrow checker σε στριμώχνει, δοκίμασε πρώτα αλλαγή δομής (π.χ. αποθήκευση ids σε `Vec` αντί για references). Το `Rc<RefCell<T>>` είναι εργαλείο, όχι default.

## Άσκηση (40')
1. `cargo new week04/day03/exercise --name w04d03`.
2. Γράψε το `enum Expr` με `Num`, `Add`, `Sub`, `Mul`, `Div` και τη `fn eval(e: &Expr) -> Result<f64, String>` (λάθος για διαίρεση με 0). Υπολόγισε το `(10 - 4) / (1 + 2)`.
3. Υλοποίησε `Display` για το `Expr` ώστε να τυπώνει `((10 - 4) / (1 + 2))`.
4. Φτιάξε `Rc<String>` και τρία clones. Τύπωσε το `strong_count` μετά από κάθε `drop` (και μετά από ένα inner block `{ }`).
5. Γράψε `struct Logger { lines: RefCell<Vec<String>> }` με `fn log(&self, msg: &str)`: πρόσεξε ότι παίρνει `&self` και όχι `&mut self`.
6. Μοιράσου ένα `Rc<Logger>` ανάμεσα σε δύο structs `Service { logger: Rc<Logger> }`. Γράψε από τα δύο και τύπωσε όλες τις γραμμές στο τέλος.
7. Προκάλεσε επίτηδες το panic «already borrowed» με δύο `borrow_mut()`. Διόρθωσέ το περιορίζοντας το πρώτο σε ένα block.
8. Δοκίμασε να στείλεις ένα `Rc` σε `thread::spawn(move || ...)`. Διάβασε το λάθος (`cannot be sent between threads safely`) και άλλαξέ το σε `Arc`.
9. **Bonus:** μια λίστα `Rc<RefCell<Account>>` και μια function `transfer(from, to, amount)` που αρνείται αν δεν φτάνει το υπόλοιπο. Τι γίνεται αν καλέσεις `transfer(&a, &a, 10)`; (Υπόδειξη: δύο `borrow_mut()` στο ίδιο `RefCell`.)

Τρέξιμο: `cargo run` μέσα στο `week04/day03/exercise`

## Κλείσιμο της μέρας
Τσέκαρε τη μέρα (κουτάκι παρακάτω) και κάνε `git add .`, `git commit -m "Εβδ. 4 – Μέρα 3"`, `git push`.
