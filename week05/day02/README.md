# Εβδ. 5 – Μέρα 2: Κοινή κατάσταση: `Arc<Mutex<T>>`, `Send` / `Sync` 🔒

Τα channels λύνουν πολλά, αλλά κάποιες φορές θέλεις πραγματικά **κοινά δεδομένα**: έναν μετρητή, ένα cache, τη λίστα με τις εργασίες που βλέπει το UI. Σήμερα βλέπουμε το πιο συνηθισμένο μοτίβο της Rust γι' αυτό, και πώς ο compiler ξέρει τι επιτρέπεται να περάσει από thread σε thread.

**Χρόνος:** Θεωρία 20' · Άσκηση 40'

## Θεωρία (20')

### 1. Το πρόβλημα
```rust
let mut count = 0;
let h = std::thread::spawn(|| count += 1); // ❌ δεν κάνει compile
```
Δύο threads που γράφουν στο ίδιο `count` = data race. Η Rust το σταματάει: ή ένα `&mut`, ή πολλά `&`, ποτέ και τα δύο. Χρειαζόμαστε (α) **πολλούς ιδιοκτήτες** και (β) **αλλαγή με ασφάλεια**.

### 2. `Arc<T>`: πολλοί ιδιοκτήτες ανάμεσα σε threads
Θυμάσαι το `Rc<T>` (εβδ. 4): reference counting για ένα thread. Το `Arc<T>` (**A**tomic **R**eference **C**ounted) κάνει το ίδιο με ατομικές πράξεις, άρα δουλεύει και ανάμεσα σε threads.
```rust
use std::sync::Arc;
let config = Arc::new(String::from("dark"));
let c2 = Arc::clone(&config); // φθηνό: αυξάνει μόνο τον μετρητή
std::thread::spawn(move || println!("{c2}")).join().unwrap();
println!("{config}");
```
Το `Arc` δίνει **μόνο ανάγνωση** (`&T`). Για αλλαγή χρειάζεται κάτι ακόμα.

### 3. `Mutex<T>`: ένας κάθε φορά
```rust
use std::sync::{Arc, Mutex};
use std::thread;

fn main() {
    let counter = Arc::new(Mutex::new(0));
    let mut handles = Vec::new();

    for _ in 0..10 {
        let counter = Arc::clone(&counter);
        handles.push(thread::spawn(move || {
            let mut n = counter.lock().unwrap(); // MutexGuard<i32>
            *n += 1;
        }));                                      // εδώ το guard γίνεται drop → unlock
    }
    for h in handles {
        h.join().unwrap();
    }
    println!("{}", *counter.lock().unwrap()); // 10
}
```
- Το `lock()` επιστρέφει `LockResult<MutexGuard<T>>`. Το guard συμπεριφέρεται σαν `&mut T`.
- Δεν υπάρχει `unlock()`: το lock απελευθερώνεται όταν το guard βγει από scope (RAII).
- Το `lock()` γυρνάει `Err` μόνο αν κάποιο άλλο thread έκανε `panic!` κρατώντας το lock («poisoned»). Γι' αυτό το `unwrap()` εδώ είναι αποδεκτό.

💡 Η μεγάλη διαφορά από άλλες γλώσσες: τα δεδομένα είναι **μέσα** στο `Mutex`. Δεν γίνεται να τα αγγίξεις χωρίς lock, γιατί δεν έχεις άλλο τρόπο να τα φτάσεις.

### 4. Κράτα το lock όσο λιγότερο γίνεται
```rust
// ⚠️ κακό: το lock κρατιέται όσο κοιμάται το thread
let mut list = shared.lock().unwrap();
list.push(fetch_slow());

// ✅ καλό: η αργή δουλειά γίνεται πρώτα, το lock για λίγα μικροδευτερόλεπτα
let item = fetch_slow();
shared.lock().unwrap().push(item);
```
⚠️ **Deadlock:** αν ένα thread κρατάει το lock A και περιμένει το B, και ένα άλλο το ανάποδο, κολλάνε για πάντα. Ο compiler **δεν** σε προστατεύει από αυτό. Κανόνας: ένα lock τη φορά, για λίγο.

### 5. `RwLock` και atomics
| Τύπος | Πότε |
|---|---|
| `Mutex<T>` | γενική περίπτωση, ένας κάθε φορά |
| `RwLock<T>` | πολλοί αναγνώστες (`read()`) ή ένας γραφέας (`write()`), όταν οι αναγνώσεις είναι πολύ περισσότερες |
| `AtomicUsize`, `AtomicBool` | απλός μετρητής ή σημαία, χωρίς lock |

```rust
use std::sync::atomic::{AtomicUsize, Ordering};
static HITS: AtomicUsize = AtomicUsize::new(0);
HITS.fetch_add(1, Ordering::Relaxed);
```

### 6. `Send` και `Sync`: πώς το ξέρει ο compiler
Δύο **marker traits**, χωρίς μεθόδους, που ο compiler υλοποιεί αυτόματα:
- `T: Send` → μια τιμή `T` μπορεί να **μεταφερθεί** σε άλλο thread.
- `T: Sync` → μια `&T` μπορεί να **μοιραστεί** ανάμεσα σε threads.

Το `thread::spawn` ζητάει `F: Send + 'static`. Το `Rc` **δεν** είναι `Send` (ο μετρητής του δεν είναι ατομικός):
```rust
let data = std::rc::Rc::new(5);
std::thread::spawn(move || println!("{data}"));
// ❌ error[E0277]: `Rc<i32>` cannot be sent between threads safely
```
| Τύπος | `Send` | `Sync` |
|---|---|---|
| `i32`, `String`, `Vec<T>` (αν `T: Send`) | ✅ | ✅ |
| `Rc<T>` | ❌ | ❌ |
| `RefCell<T>` | ✅ | ❌ |
| `Arc<T>` (αν `T: Send + Sync`) | ✅ | ✅ |
| `Mutex<T>` (αν `T: Send`) | ✅ | ✅ |

✅ **Καλή πρακτική:** single-thread → `Rc<RefCell<T>>`. Πολλά threads → `Arc<Mutex<T>>`. Ίδια ιδέα, άλλο «κόστος».

### 7. Scoped threads: δανεισμός χωρίς `Arc`
Αν τα threads τελειώνουν πριν επιστρέψει η function, το `thread::scope` σού επιτρέπει να δανειστείς τοπικές μεταβλητές:
```rust
let numbers = vec![1, 2, 3, 4];
let (left, right) = numbers.split_at(2);
std::thread::scope(|s| {
    s.spawn(|| println!("{:?}", left));
    s.spawn(|| println!("{:?}", right));
}); // εδώ γίνεται αυτόματα join σε όλα
```

## Άσκηση (40')
1. `cargo new week05/day02/exercise --name w05d02`.
2. Φτιάξε `struct Bank { balance: i64 }` και τύλιξέ το σε `Arc<Mutex<Bank>>`.
3. Ξεκίνα 8 threads· το καθένα κάνει 1000 φορές κατάθεση 1 (κράτα το lock μόνο για την πρόσθεση). Στο τέλος το υπόλοιπο πρέπει να είναι 8000.
4. Ξαναγράψε τον μετρητή με `AtomicI64` (`fetch_add`) αντί για `Mutex` και σύγκρινε με `Instant` ποιο είναι πιο γρήγορο.
5. Δοκίμασε να βάλεις `Rc<RefCell<Bank>>` αντί για `Arc<Mutex<Bank>>`. Διάβασε το error E0277 και γράψε σε σχόλιο ποιο trait λείπει.
6. Φτιάξε `Arc<RwLock<Vec<String>>>` με ένα thread «γραφέα» που προσθέτει 5 ονόματα και 3 threads «αναγνώστες» που τυπώνουν το `len()`.
7. Με `thread::scope` μοίρασε ένα `Vec<u64>` 1..=100 σε 4 κομμάτια (`chunks(25)`), υπολόγισε το άθροισμα κάθε κομματιού σε δικό του thread και πρόσθεσέ τα (πρέπει να βγει 5050).
8. **Bonus:** γράψε επίτηδες ένα deadlock με δύο `Mutex` που κλειδώνονται με αντίθετη σειρά σε δύο threads. Δες το να κρέμεται και διόρθωσέ το κλειδώνοντας πάντα με την ίδια σειρά.

Τρέξιμο: `cargo run` μέσα στο `week05/day02/exercise`

## Κλείσιμο της μέρας
Τσέκαρε τη μέρα (κουτάκι παρακάτω) και κάνε `git add .`, `git commit -m "Εβδ. 5 – Μέρα 2"`, `git push`.
