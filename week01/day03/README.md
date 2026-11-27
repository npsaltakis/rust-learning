# Εβδ. 1 – Μέρα 3: Functions, expressions vs statements, σχόλια 🧩

Οι functions της Rust μοιάζουν με της PHP με strict types, με μία μεγάλη διαφορά: **σχεδόν τα πάντα είναι expression** και επιστρέφουν τιμή. Αυτό εξηγεί γιατί πολλές functions δεν έχουν `return` και γιατί ένα `;` μπορεί να σπάσει το compile.

**Χρόνος:** Θεωρία 20' · Άσκηση 40'

## Θεωρία (20')

### 1. Η σύνταξη
```rust
fn main() {
    greet("Μαρία");
    let total = add(2, 3);
    println!("{total}");
}

fn greet(name: &str) {
    println!("Γεια σου, {name}!");
}

fn add(a: i32, b: i32) -> i32 {
    a + b
}
```
- Ονόματα σε `snake_case` (ο compiler βγάζει warning αλλιώς).
- Οι παράμετροι **πρέπει** να έχουν τύπο. Ο τύπος επιστροφής μπαίνει μετά το `->`.
- Η σειρά δεν παίζει ρόλο: η `add` μπορεί να είναι κάτω από τη `main`.

| PHP | TypeScript | Rust |
|---|---|---|
| `function add(int $a, int $b): int` | `function add(a: number, b: number): number` | `fn add(a: i32, b: i32) -> i32` |
| `: void` | `: void` | (τίποτα) ή `-> ()` |

### 2. Statements και expressions
- **Statement**: κάνει κάτι, **δεν** επιστρέφει τιμή. Π.χ. `let x = 5;`.
- **Expression**: υπολογίζεται σε τιμή. Π.χ. `5`, `a + b`, μια κλήση function, ένα block `{ }`, ένα `if`.

```rust
// let y = (let x = 5);   ❌ το `let` είναι statement, δεν έχει τιμή

let y = {
    let x = 3;
    x + 1          // χωρίς `;`: αυτή είναι η τιμή του block
};
println!("{y}");   // 4
```
Στην PHP το `$a = $b = 5;` δουλεύει γιατί η ανάθεση είναι expression. Στη Rust δεν είναι.

### 3. Η τελευταία expression είναι η τιμή επιστροφής
```rust
fn square(n: i32) -> i32 {
    n * n           // επιστρέφεται
}
```
Αν βάλεις `;` στο τέλος, η γραμμή γίνεται statement και η function επιστρέφει `()` (unit, «τίποτα»):
```
error[E0308]: mismatched types
  |
1 | fn square(n: i32) -> i32 {
  |    ------            ^^^ expected `i32`, found `()`
2 |     n * n;
  |          - help: remove this semicolon to return this value
```
✅ **Καλή πρακτική:** η τελευταία γραμμή χωρίς `;` είναι το ιδιωματικό στυλ. Το `return` κράτα το για **πρόωρη** έξοδο.

### 4. Πρόωρο `return`
```rust
fn safe_divide(a: f64, b: f64) -> f64 {
    if b == 0.0 {
        return 0.0;    // έξοδος νωρίς
    }
    a / b              // η «κανονική» τιμή
}
```
(Το `0.0` για διαίρεση με μηδέν είναι απλοϊκό· την εβδ. 3 θα επιστρέφουμε `Result`.)

### 5. Το unit type `()`
Function χωρίς `->` επιστρέφει `()`, ένα «κενό» tuple. Είναι το `void`, αλλά είναι κανονική τιμή:
```rust
fn log(msg: &str) {
    println!("[log] {msg}");
}
let nothing = log("γεια");   // nothing: ()
```

### 6. Τι ΔΕΝ έχει η Rust (και τι κάνεις αντί γι' αυτό)
| Από PHP/TS | Στη Rust |
|---|---|
| default τιμές (`$x = 10`) | δεύτερη function (`new` / `with_capacity`) ή `Option` (εβδ. 2) |
| named arguments | struct με πεδία (εβδ. 2) |
| overloading (ίδιο όνομα, άλλα ορίσματα) | διαφορετικά ονόματα: `from_str`, `from_bytes` |
| πολλές τιμές επιστροφής | tuple: `-> (i32, i32)` (Μέρα 5) |

```rust
fn min_max(a: i32, b: i32) -> (i32, i32) {
    if a < b { (a, b) } else { (b, a) }
}
let (lo, hi) = min_max(8, 3);   // lo = 3, hi = 8
```

### 7. Σχόλια
```rust
// Σχόλιο μίας γραμμής
/* Σχόλιο πολλών γραμμών (σπάνιο στην πράξη) */

/// Doc comment: τεκμηρίωση για το στοιχείο ΑΠΟ ΚΑΤΩ. Γράφεται σε Markdown.
///
/// Επιστρέφει το διπλάσιο του `n`, π.χ. `double(4)` δίνει `8`.
fn double(n: i32) -> i32 {
    n * 2
}
```
- `///` γίνεται HTML με `cargo doc --open`, σαν PHPDoc / JSDoc, αλλά **χωρίς** `@param int`: οι τύποι είναι ήδη στην υπογραφή.
- `//!` γράφεται στην αρχή αρχείου και περιγράφει ολόκληρο το crate ή module.
- Σε library crate, τα code blocks μέσα σε doc comments γίνονται **tests** (doc tests, εβδ. 4).

💡 Το rust-analyzer δείχνει το doc comment όταν περνάς το ποντίκι πάνω από μια κλήση.

### 8. Μεταβλητές που δεν χρησιμοποιείς
```rust
fn handler(_request: i32) { }   // το `_` μπροστά σβήνει το warning «unused variable»
```

## Άσκηση (40')
1. Από τη ρίζα: `cargo new week01/day03/exercise --name w01d03`.
2. Γράψε `fn celsius_to_fahrenheit(c: f64) -> f64` (τύπος: `c * 9.0 / 5.0 + 32.0`) και τύπωσε τα 0, 37 και 100 °C με 1 δεκαδικό.
3. Γράψε `fn is_even(n: i32) -> bool` **χωρίς** `return` και **χωρίς** `if` (σκέψου: τι τύπο έχει το `n % 2 == 0`;).
4. Γράψε `fn circle_area(r: f64) -> f64` με το `std::f64::consts::PI`.
5. Γράψε `fn max_of_three(a: i32, b: i32, c: i32) -> i32` που καλεί μια βοηθητική `fn max_of_two(a: i32, b: i32) -> i32`.
6. Βάλε επίτηδες `;` στο τέλος της `circle_area`. Τρέξε `cargo check` και διάβασε το `help:`. Διόρθωσέ το.
7. Γράψε `let grade = { let score = 87; score / 10 };` και τύπωσε το `grade`. Τι τύπο έχει; (Πέρνα το ποντίκι πάνω του στο VS Code.)
8. Γράψε `fn min_max(a: i32, b: i32) -> (i32, i32)` και κάνε destructuring στο αποτέλεσμα.
9. **Bonus:** βάλε `///` σε όλες τις functions και τρέξε `cargo doc --open`. (Σε binary crate τα private items τεκμηριώνονται συνήθως από μόνα τους· αν δεν τα δεις, τρέξε `cargo doc --document-private-items --open`.)

Τρέξιμο: `cargo run` μέσα στο `week01/day03/exercise`

## Κλείσιμο της μέρας
Τσέκαρε τη μέρα (κουτάκι παρακάτω) και κάνε `git add .`, `git commit -m "Εβδ. 1 – Μέρα 3"`, `git push`.
