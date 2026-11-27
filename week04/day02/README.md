# Εβδ. 4 – Μέρα 2: Closures και iterators 🔁

Αν ξέρεις τα `map`, `filter`, `reduce` της JavaScript ή τα `array_map` / `array_filter` της PHP, ξέρεις ήδη το μισό μάθημα. Οι iterators της Rust είναι **lazy** και γίνονται compile σε κώδικα τόσο γρήγορο όσο ένα χειροποίητο `for`. Θα τους γράφεις παντού από εδώ και πέρα.

**Χρόνος:** Θεωρία 20' · Άσκηση 40'

## Θεωρία (20')

### 1. Closures
```rust
let add = |a: i32, b: i32| a + b;          // σαν (a, b) => a + b
let square = |x| x * x;                    // οι τύποι συνήθως συμπεραίνονται
let greet = |name: &str| {
    let msg = format!("Γεια, {name}");
    msg                                     // πολλές γραμμές: με { }
};
println!("{} {} {}", add(2, 3), square(4), greet("Νίκο"));
```
Ένα closure «πιάνει» (capture) μεταβλητές από το περιβάλλον του, όπως στη JS. Στην PHP θα έγραφες `function ($x) use ($rate)` ή `fn($x) => $x * $rate`.
```rust
let rate = 0.24;
let with_vat = |price: f64| price * (1.0 + rate);   // δανείζεται το `rate`
println!("{:.2}", with_vat(100.0));                  // 124.00
```

### 2. `Fn`, `FnMut`, `FnOnce` και `move`
Ο compiler διαλέγει πώς θα πιάσει κάθε μεταβλητή, με τον πιο «ελαφρύ» τρόπο που αρκεί:
| Trait | Τι κάνει στο περιβάλλον | Πόσες φορές καλείται |
|---|---|---|
| `Fn` | μόνο διαβάζει (`&`) | όσες θες |
| `FnMut` | αλλάζει (`&mut`) | όσες θες, αλλά χρειάζεται `mut` |
| `FnOnce` | καταναλώνει (move) | μία φορά |
```rust
let mut count = 0;
let mut inc = || count += 1;      // FnMut: αλλάζει το count
inc();
inc();
println!("{count}");              // 2

let name = String::from("Rust");
let consume = move || name;       // move: το closure κατέχει πλέον το `name`
let n = consume();                // FnOnce: δίνει το name έξω
```
Το `move` αναγκάζει το closure να **κατέχει** ό,τι πιάνει. Θα το χρειαστείς στην εβδ. 5 με threads, όπου το closure πρέπει να ζει περισσότερο από τη function που το έφτιαξε.

Functions που δέχονται closures:
```rust
fn apply<F: Fn(i32) -> i32>(f: F, x: i32) -> i32 { f(x) }
fn make_adder(n: i32) -> impl Fn(i32) -> i32 { move |x| x + n }
```

### 3. Iterators: `iter`, `iter_mut`, `into_iter`
| Μέθοδος | Δίνει | Η συλλογή μετά |
|---|---|---|
| `v.iter()` | `&T` | ίδια |
| `v.iter_mut()` | `&mut T` | αλλαγμένη |
| `v.into_iter()` | `T` (owned) | δεν υπάρχει πια (move) |

Το `for x in &v` είναι ίδιο με `for x in v.iter()`. Το `for x in v` είναι `into_iter()` και καταναλώνει το `v`.

### 4. Adapters (lazy) και consumers
```rust
let nums = vec![1, 2, 3, 4, 5, 6];

let even_squares: Vec<i32> = nums
    .iter()
    .filter(|&&x| x % 2 == 0)     // 2, 4, 6
    .map(|&x| x * x)              // 4, 16, 36
    .collect();

let total: i32 = nums.iter().sum();                    // 21
let big = nums.iter().filter(|&&x| x > 3).count();     // 3
let first_big = nums.iter().find(|&&x| x > 3);         // Some(&4)
let any_neg = nums.iter().any(|&x| x < 0);             // false
let product = nums.iter().fold(1, |acc, &x| acc * x);  // 720
```
**Adapters** (`map`, `filter`, `enumerate`, `zip`, `take`, `skip`, `rev`, `chain`) φτιάχνουν νέο iterator και **δεν κάνουν τίποτα** μέχρι να τον καταναλώσεις. **Consumers** (`collect`, `sum`, `count`, `fold`, `find`, `any`, `all`, `max`, `min`, `for`) τον τρέχουν.
```rust
nums.iter().map(|x| println!("{x}"));   // ⚠️ warning: unused `Map` that must be used. Δεν τυπώνει τίποτα!
```
| JavaScript | Rust |
|---|---|
| `arr.map(f)` | `v.iter().map(f).collect::<Vec<_>>()` |
| `arr.filter(f)` | `.filter(f)` |
| `arr.reduce(f, init)` | `.fold(init, f)` |
| `arr.find(f)` | `.find(f)` (δίνει `Option`) |
| `arr.some(f)` / `arr.every(f)` | `.any(f)` / `.all(f)` |
| `arr.forEach((x, i) => …)` | `for (i, x) in v.iter().enumerate()` |

💡 Γιατί `|&&x|` στο `filter`; Το `iter()` δίνει `&i32` και το `filter` περνά **reference** στο στοιχείο, άρα `&&i32`. Το pattern `&&x` τα «ξεπακετάρει». Αν σε μπερδεύει, γράψε `|x| **x % 2 == 0` ή `.filter(|x| *x % 2 == 0)` και άσε τον compiler να σε καθοδηγήσει.

### 5. `collect` σε διάφορους τύπους
```rust
use std::collections::HashMap;

let words = ["α", "β", "γ"];
let v: Vec<String> = words.iter().map(|w| w.to_uppercase()).collect();
let joined = v.join(", ");                                         // "Α, Β, Γ"
let index: HashMap<&str, usize> = words.iter().enumerate().map(|(i, w)| (*w, i)).collect();
let parsed: Result<Vec<i32>, _> = ["1", "2", "x"].iter().map(|s| s.parse::<i32>()).collect();
// parsed = Err(...): σταματά στο πρώτο λάθος
```
Το τελευταίο είναι πολύ χρήσιμο: ένα iterator από `Result` γίνεται `collect` σε `Result<Vec<_>, _>`.

### 6. Δικός σου iterator
```rust
struct Countdown(u32);

impl Iterator for Countdown {
    type Item = u32;
    fn next(&mut self) -> Option<u32> {
        if self.0 == 0 {
            None
        } else {
            self.0 -= 1;
            Some(self.0 + 1)
        }
    }
}

let v: Vec<u32> = Countdown(3).collect();   // [3, 2, 1]
```
Γράφεις **μόνο** το `next`, και παίρνεις δωρεάν όλα τα `map`, `filter`, `sum`... (default methods του trait `Iterator`).

✅ **Καλή πρακτική:** προτίμησε iterators από `for` με δείκτες (`v[i]`). Είναι εξίσου γρήγοροι (συχνά γρηγορότεροι, χωρίς bounds checks) και δεν πέφτουν σε «off by one».

## Άσκηση (40')
1. `cargo new week04/day02/exercise --name w04d02`.
2. Φτιάξε `#[derive(Debug, Clone)] struct Product { name: String, price: f64, qty: u32 }` και ένα `Vec` με 6 προϊόντα.
3. Με iterators (χωρίς `for`): τα ονόματα των προϊόντων με `qty == 0` σε `Vec<String>`.
4. Η συνολική αξία της αποθήκης (`price * qty`) με `map` + `sum`.
5. Το ακριβότερο προϊόν: `max_by(|a, b| a.price.total_cmp(&b.price))`. (Γιατί όχι `max()`; Το `f64` δεν είναι `Ord` λόγω του `NaN`.)
6. Τύπωσε αριθμημένη λίστα `1. Μήλα — 2.50 €` με `enumerate`.
7. Γράψε `fn apply_discount(products: &mut [Product], pct: f64)` με `iter_mut`.
8. Γράψε `fn make_filter(min: f64) -> impl Fn(&Product) -> bool` και χρησιμοποίησέ τη σε `filter`.
9. Υλοποίησε `Iterator` για `struct Fibonacci { a: u64, b: u64 }` και τύπωσε τους 10 πρώτους με `.take(10)`.
10. **Bonus:** μετάτρεψε `["3", "7", "x", "10"]` σε `Result<Vec<i32>, _>` με `collect` και τύπωσε το λάθος. Μετά κράτα μόνο τα έγκυρα με `filter_map(|s| s.parse().ok())`.

Τρέξιμο: `cargo run` μέσα στο `week04/day02/exercise`

## Κλείσιμο της μέρας
Τσέκαρε τη μέρα (κουτάκι παρακάτω) και κάνε `git add .`, `git commit -m "Εβδ. 4 – Μέρα 2"`, `git push`.
