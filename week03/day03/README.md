# Εβδ. 3 – Μέρα 3: Modules, crates, `pub`, `use`, `Cargo.toml` και crates.io 📦

Μέχρι τώρα όλα ήταν σε ένα `main.rs`. Ένα πραγματικό project θέλει αρχεία, φακέλους, ορατότητα και βιβλιοθήκες τρίτων. Σήμερα μαθαίνεις το σύστημα modules της Rust (το αντίστοιχο των namespaces + autoload) και πώς δουλεύει το `cargo` με το crates.io (το αντίστοιχο του Composer).

**Χρόνος:** Θεωρία 20' · Άσκηση 40'

## Θεωρία (20')

### 1. Λεξιλόγιο
| Όρος | Τι είναι | Αντίστοιχο |
|---|---|---|
| **package** | ένας φάκελος με `Cargo.toml` | ένα project με `composer.json` |
| **crate** | μία μονάδα compile: **binary** (`main.rs`) ή **library** (`lib.rs`) | — |
| **module** | namespace μέσα σε ένα crate | `namespace App\Storage` |
| **path** | διαδρομή προς ένα item: `crate::storage::save` | `\App\Storage\save` |

Ένα package μπορεί να έχει **ένα** library crate και όσα binary crates θέλει. Στην εβδ. 4 το Task tracker θα γίνει `lib.rs` + `main.rs`.

### 2. Modules μέσα στο ίδιο αρχείο
```rust
mod geometry {
    pub fn area(w: f64, h: f64) -> f64 {
        w * h
    }

    fn secret() {}   // ιδιωτικό: ορατό μόνο μέσα στο `geometry`
}

fn main() {
    println!("{}", geometry::area(2.0, 3.0));
    // geometry::secret();   ❌ error: function `secret` is private
}
```
Στη Rust **όλα είναι ιδιωτικά** μέχρι να βάλεις `pub`. Ανάποδα από την PHP, όπου οι μέθοδοι είναι `public` αν δεν πεις τίποτα.

### 3. Modules σε αρχεία
Το `mod geometry;` (με `;`) λέει στον compiler «το περιεχόμενο είναι σε αρχείο». Δεν υπάρχει autoload: **κάθε** module δηλώνεται με `mod` από τον γονιό του.
```
src/
├── main.rs            ← mod geometry;
├── geometry.rs        ← pub mod shapes;  + ό,τι άλλο
└── geometry/
    └── shapes.rs
```
```rust
// src/main.rs
mod geometry;

use geometry::shapes::Rect;

fn main() {
    let r = Rect { w: 2.0, h: 3.0 };
    println!("{}", r.area());
}
```
```rust
// src/geometry/shapes.rs
pub struct Rect {
    pub w: f64,      // και τα πεδία θέλουν το δικό τους `pub`
    pub h: f64,
}

impl Rect {
    pub fn area(&self) -> f64 {
        self.w * self.h
    }
}
```
💡 Υπάρχει και το παλιότερο στυλ `geometry/mod.rs` αντί για `geometry.rs`. Δουλεύει ακόμα, αλλά προτίμησε το νέο: δεν έχεις δέκα αρχεία που λέγονται `mod.rs` ανοιχτά στον editor.

### 4. `use`, `crate::`, `super::`, `pub(crate)`
```rust
use std::collections::HashMap;          // από τη standard library
use std::io::{self, Write};             // πολλά μαζί (το `self` φέρνει το `io`)
use crate::geometry::shapes::Rect;      // απόλυτη διαδρομή από τη ρίζα του crate
use super::helpers;                     // από τον γονιό module (σαν `../`)
use chrono::Local;                      // από εξωτερικό crate (dependency)
use crate::geometry::shapes::Rect as R; // ψευδώνυμο

pub(crate) fn internal() {}             // ορατό σε όλο το crate, όχι σε άλλα crates
```
| Ορατότητα | Ποιος το βλέπει |
|---|---|
| (τίποτα) | το ίδιο module και τα παιδιά του |
| `pub(crate)` | όλο το crate |
| `pub` | όλοι, και άλλα crates |

Το `pub use` κάνει re-export: «βγάλε αυτό το item και από εδώ». Έτσι μια βιβλιοθήκη δίνει απλό API (`mylib::Rect`) ενώ εσωτερικά έχει βαθιά δομή.

### 5. `Cargo.toml`
```toml
[package]
name = "w03d03"
version = "0.1.0"
edition = "2024"

[dependencies]
chrono = "..."      # η έκδοση που έβαλε το cargo add

[dev-dependencies]  # μόνο για tests/examples (σαν require-dev)
```
Μια έκδοση όπως `"1.2.3"` σημαίνει `^1.2.3`: οποιαδήποτε συμβατή νεότερη (≥ 1.2.3 και < 2.0.0). Για crates `0.x` η συμβατότητα σταματά στο δεύτερο ψηφίο: `"0.4.1"` σημαίνει < 0.5.0. Οι ακριβείς εκδόσεις γράφονται στο **`Cargo.lock`**.
- ✅ Για εφαρμογές (binaries) το `Cargo.lock` ανεβαίνει στο git, όπως το `composer.lock`.
- Ο φάκελος `target/` **δεν** ανεβαίνει (είναι σαν το `vendor/` + τα builds).

### 6. Εντολές του `cargo` για dependencies
| Εντολή | Τι κάνει | Composer |
|---|---|---|
| `cargo add chrono` | προσθέτει την τελευταία έκδοση | `composer require` |
| `cargo add serde --features derive` | με features | — |
| `cargo add --dev tempfile` | μόνο για tests | `require --dev` |
| `cargo remove chrono` | αφαίρεση | `composer remove` |
| `cargo update` | νεότερες συμβατές εκδόσεις στο `.lock` | `composer update` |
| `cargo tree` | δέντρο dependencies | `composer depends` |

Τα **features** είναι προαιρετικά κομμάτια ενός crate που ενεργοποιείς μόνο αν τα θες, για να μη γίνεται compile ό,τι δεν χρειάζεσαι. Θα τα δεις συνέχεια: `serde` με `derive`, `rusqlite` με `bundled`.

### 7. crates.io και docs.rs
- [crates.io](https://crates.io): αναζήτηση crates. Κοίτα downloads, πότε βγήκε η τελευταία έκδοση, άδεια.
- [docs.rs](https://docs.rs): η τεκμηρίωση **κάθε** crate, παραγμένη αυτόματα από τον κώδικα. Π.χ. `docs.rs/chrono`.
- [lib.rs](https://lib.rs): εναλλακτική αναζήτηση με κατηγορίες.

✅ **Καλή πρακτική:** πριν προσθέσεις dependency, ρώτα αν το κάνει ήδη η standard library. Κάθε crate είναι κώδικας που θα κάνει compile και που εμπιστεύεσαι.

## Άσκηση (40')
1. `cargo new week03/day03/exercise --name w03d03`.
2. Φτιάξε `src/geometry.rs` με `pub mod shapes;` και `src/geometry/shapes.rs` με `pub struct Rect` και `pub struct Circle { pub r: f64 }`, το καθένα με `pub fn area(&self) -> f64`.
3. Στο `main.rs`: `mod geometry;`, `use` και τύπωσε τα εμβαδά ενός ορθογωνίου και ενός κύκλου (`std::f64::consts::PI`).
4. Πρόσθεσε στο `shapes.rs` μια ιδιωτική `fn check(x: f64) -> bool` και κάλεσέ την από το `main`. Διάβασε το λάθος. Κάν' τη `pub(crate)` και ξαναδοκίμασε.
5. Στο `geometry.rs` γράψε `pub use shapes::{Circle, Rect};`. Τώρα στο `main` γράψε `use geometry::{Circle, Rect};`.
6. Φτιάξε `src/report.rs` με `pub fn header()` που τυπώνει τίτλο και ημερομηνία. Τρέξε `cargo add chrono` και χρησιμοποίησε `chrono::Local::now().format("%d/%m/%Y %H:%M")`.
7. Άνοιξε το `Cargo.toml` και το `Cargo.lock`. Βρες την έκδοση του `chrono` στο καθένα. Τρέξε `cargo tree` και δες τι άλλο τράβηξε.
8. Τρέξε `cargo doc --open` και βρες τα δικά σου modules και το `chrono` στη σελίδα που άνοιξε.
9. **Bonus:** μέσα στο `shapes.rs` φτιάξε `mod tests_helpers` (ιδιωτικό) που καλεί κάτι από τον γονιό του με `super::`.

Τρέξιμο: `cargo run` μέσα στο `week03/day03/exercise`

## Κλείσιμο της μέρας
Τσέκαρε τη μέρα (κουτάκι παρακάτω) και κάνε `git add .`, `git commit -m "Εβδ. 3 – Μέρα 3"`, `git push`.
