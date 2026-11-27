# Εβδ. 4 – Μέρα 4: Testing: unit, integration, doc tests 🧪

Στην PHP χρειάζεσαι PHPUnit, στη JS Jest ή Vitest. Στη Rust το testing είναι **ενσωματωμένο** στη γλώσσα και στο `cargo`: γράφεις `#[test]` και τρέχεις `cargo test`. Ο compiler πιάνει πολλά bugs, όχι όμως λάθη λογικής. Γι' αυτά είναι τα tests.

**Χρόνος:** Θεωρία 20' · Άσκηση 40'

## Θεωρία (20')

### 1. Τρία είδη tests
| Είδος | Πού ζει | Τι βλέπει | PHP αντίστοιχο |
|---|---|---|---|
| **Unit** | στο ίδιο αρχείο, `mod tests` | και τα ιδιωτικά | PHPUnit unit test |
| **Integration** | φάκελος `tests/` | μόνο το `pub` API του **library** crate | feature test |
| **Doc test** | μέσα στα σχόλια `///` | το `pub` API | — |

### 2. Unit tests
```rust
// src/lib.rs
pub fn add(a: i32, b: i32) -> i32 {
    a + b
}

fn is_even(n: i32) -> bool {
    n % 2 == 0
}

#[cfg(test)]
mod tests {
    use super::*;               // φέρνει όλα τα items του γονιού, και τα ιδιωτικά

    #[test]
    fn adds_two_numbers() {
        assert_eq!(add(2, 3), 5);
    }

    #[test]
    fn private_functions_are_testable() {
        assert!(is_even(4));
        assert!(!is_even(5), "το 5 δεν είναι άρτιο");   // μήνυμα αν αποτύχει
    }
}
```
- `#[cfg(test)]`: το module γίνεται compile **μόνο** στο `cargo test`, όχι στο κανονικό build.
- Το `use super::*;` φέρνει ό,τι υπάρχει στο αρχείο, και τα ιδιωτικά.

| Macro | Ελέγχει | PHPUnit |
|---|---|---|
| `assert!(cond)` | `cond == true` | `assertTrue` |
| `assert_eq!(a, b)` | `a == b`, δείχνει και τις δύο τιμές | `assertSame` |
| `assert_ne!(a, b)` | `a != b` | `assertNotSame` |
| `matches!(x, Pattern)` | ότι ταιριάζει σε pattern (μέσα σε `assert!`) | — |

Το `assert_eq!` θέλει οι τιμές να έχουν `PartialEq` και `Debug` (για να τις τυπώσει όταν αποτύχει).

### 3. Λάθη, panics και `Result`
```rust
#[test]
#[should_panic(expected = "διαίρεση με το μηδέν")]
fn divide_by_zero_panics() {
    divide(1, 0);
}

#[test]
fn not_found_is_an_error() {
    let r = find_user(99);
    assert!(matches!(r, Err(UserError::NotFound(99))));
}

#[test]
fn parses_config() -> Result<(), Box<dyn std::error::Error>> {
    let n: i32 = "42".parse()?;    // με `?` μέσα στο test
    assert_eq!(n, 42);
    Ok(())
}
```
💡 Για τύπους λάθους χωρίς `PartialEq` (π.χ. που περιέχουν `io::Error`), το `matches!` είναι ο πιο απλός τρόπος να ελέγξεις τη variant.

### 4. Integration tests
Ζουν στο `tests/` δίπλα στο `src/`. Κάθε αρχείο είναι **ξεχωριστό crate** που χρησιμοποιεί τη βιβλιοθήκη σου όπως θα την χρησιμοποιούσε οποιοσδήποτε άλλος:
```
my-crate/
├── Cargo.toml
├── src/
│   ├── lib.rs
│   └── main.rs
└── tests/
    └── api.rs
```
```rust
// tests/api.rs
use my_crate::add;     // το όνομα του crate, με _ αντί για -

#[test]
fn add_from_outside() {
    assert_eq!(add(10, 5), 15);
}
```
⚠️ Τα integration tests βλέπουν μόνο **library** crate (`lib.rs`). Ένα project με μόνο `main.rs` δεν μπορεί να έχει integration tests για τις functions του. Αυτός είναι ο κύριος λόγος που στο Σ/Κ θα σπάσουμε το Task tracker σε `lib.rs` + `main.rs`.

### 5. Doc tests
Τα code blocks μέσα σε `///` **τρέχουν** στο `cargo test`. Έτσι η τεκμηρίωση δεν «σαπίζει»:
````rust
/// Προσθέτει δύο αριθμούς.
///
/// ```
/// let sum = my_crate::add(2, 3);
/// assert_eq!(sum, 5);
/// ```
pub fn add(a: i32, b: i32) -> i32 {
    a + b
}
````
Αν αλλάξεις την υπογραφή της `add` και ξεχάσεις το παράδειγμα, το `cargo test` αποτυγχάνει. Ισχύει μόνο για library crates.

### 6. Τρέξιμο
| Εντολή | Τι κάνει |
|---|---|
| `cargo test` | όλα τα tests (unit, integration, doc) |
| `cargo test add` | μόνο όσα έχουν `add` στο όνομα |
| `cargo test --lib` | μόνο τα unit tests της βιβλιοθήκης |
| `cargo test --test api` | μόνο το `tests/api.rs` |
| `cargo test --doc` | μόνο τα doc tests |
| `cargo test -- --nocapture` | δείχνει και τα `println!` των tests |
| `cargo test -- --ignored` | τρέχει τα `#[ignore]` (π.χ. αργά tests) |

Τα tests τρέχουν **παράλληλα**. Αν δύο tests γράφουν στο ίδιο αρχείο, θα συγκρουστούν. Γι' αυτό κάθε test που αγγίζει αρχεία θέλει τον δικό του προσωρινό φάκελο (στο Σ/Κ με το crate `tempfile`).

✅ **Καλή πρακτική:** δώσε στα tests ονόματα που διαβάζονται σαν πρόταση: `complete_unknown_id_returns_not_found`. Όταν αποτύχει, το όνομα λέει ήδη τι χάλασε.

## Άσκηση (40')
1. `cargo new week04/day04/exercise --lib --name w04d04` (`--lib`: φτιάχνει `src/lib.rs` αντί για `main.rs`).
2. Στο `lib.rs` γράψε `pub struct Cart { items: Vec<(String, u32, f64)> }` (όνομα, ποσότητα, τιμή) με `new`, `add`, `remove(&mut self, name: &str) -> Result<(), CartError>` και `total(&self) -> f64`.
3. Γράψε `#[derive(Debug, PartialEq)] pub enum CartError { NotFound(String), ZeroQuantity }` και κάνε το `add` να επιστρέφει `Err(ZeroQuantity)` για ποσότητα 0.
4. Γράψε τουλάχιστον 5 unit tests: άδειο καλάθι, total με 2 προϊόντα, remove που πετυχαίνει, remove που αποτυγχάνει, ποσότητα 0.
5. Γράψε μια ιδιωτική `fn round2(x: f64) -> f64` και ένα unit test γι' αυτήν.
6. Φτιάξε `tests/cart.rs` με ένα integration test που χρησιμοποιεί `w04d04::Cart`. Δοκίμασε να καλέσεις τη `round2` από εκεί: γιατί δεν γίνεται;
7. Γράψε doc test στο `Cart::total`. Τρέξε `cargo test --doc`.
8. Χάλασε επίτηδες ένα test και διάβασε την έξοδο του `assert_eq!` (`left` / `right`). Δοκίμασε φίλτρο: `cargo test remove`.
9. **Bonus:** ένα test με `#[should_panic]` για μια function που κάνει `panic!` σε αρνητική τιμή, και ένα `#[ignore]` test που τρέχει μόνο με `cargo test -- --ignored`.

Τρέξιμο: `cargo test` μέσα στο `week04/day04/exercise`

## Κλείσιμο της μέρας
Τσέκαρε τη μέρα (κουτάκι παρακάτω) και κάνε `git add .`, `git commit -m "Εβδ. 4 – Μέρα 4"`, `git push`.
