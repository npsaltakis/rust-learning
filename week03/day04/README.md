# Εβδ. 3 – Μέρα 4: Traits: ορισμός, default methods, `derive`, `Display` 🧩

Τα traits είναι ο τρόπος της Rust να λέει «αυτός ο τύπος **μπορεί να κάνει** κάτι». Μοιάζουν πολύ με τα `interface` της PHP και της TypeScript, αλλά υπάρχει μια μεγάλη διαφορά: δεν υπάρχει κληρονομικότητα κλάσεων. Ό,τι στην PHP θα έκανες με `extends`, στη Rust το κάνεις με traits και σύνθεση.

**Χρόνος:** Θεωρία 20' · Άσκηση 40'

## Θεωρία (20')

### 1. Ορισμός και υλοποίηση
```rust
trait Shape {
    fn area(&self) -> f64;           // υποχρεωτική: χωρίς σώμα
    fn name(&self) -> String;
}

struct Circle { r: f64 }
struct Rect { w: f64, h: f64 }

impl Shape for Circle {
    fn area(&self) -> f64 { std::f64::consts::PI * self.r * self.r }
    fn name(&self) -> String { "κύκλος".to_string() }
}

impl Shape for Rect {
    fn area(&self) -> f64 { self.w * self.h }
    fn name(&self) -> String { "ορθογώνιο".to_string() }
}
```
| PHP | Rust |
|---|---|
| `interface Shape { public function area(): float; }` | `trait Shape { fn area(&self) -> f64; }` |
| `class Circle implements Shape { ... }` | `struct Circle { ... }` + `impl Shape for Circle { ... }` |

Διαφορά: τα δεδομένα (`struct`) και οι υλοποιήσεις (`impl`) είναι **χωριστά**. Μπορείς να προσθέσεις ένα trait σε έναν τύπο αργότερα, σε άλλο αρχείο, χωρίς να αγγίξεις τον ορισμό του.

### 2. Default methods
```rust
trait Shape {
    fn area(&self) -> f64;
    fn name(&self) -> String;

    fn describe(&self) -> String {               // έχει σώμα: προαιρετική
        format!("{} με εμβαδόν {:.2}", self.name(), self.area())
    }
}
```
Όποιος υλοποιεί το `Shape` παίρνει το `describe` δωρεάν, και μπορεί να το αντικαταστήσει αν θέλει. Σαν abstract class με μια έτοιμη μέθοδο, χωρίς την κληρονομικότητα.

### 3. Για να καλέσεις μέθοδο trait, το trait πρέπει να είναι «σε scope»
```rust
use std::io::Write;   // χωρίς αυτό, το .write_all() δεν «υπάρχει»

let mut out = std::io::stdout();
out.write_all(b"hi\n").unwrap();
```
Αν δεις `no method named ... found` ενώ είσαι σίγουρος ότι η μέθοδος υπάρχει, συνήθως λείπει ένα `use` για το trait. Ο compiler το προτείνει στο `help:`.

### 4. `#[derive]`: traits που γράφει ο compiler
```rust
#[derive(Debug, Clone, PartialEq, Default)]
struct Point {
    x: i32,
    y: i32,
}

let a = Point { x: 1, y: 2 };
let b = a.clone();
println!("{a:?}");              // Point { x: 1, y: 2 }
println!("{}", a == b);         // true
let zero = Point::default();    // Point { x: 0, y: 0 }
```
| Trait | Τι σου δίνει |
|---|---|
| `Debug` | `{:?}` και `{:#?}` (όμορφη εκτύπωση) |
| `Clone` / `Copy` | `.clone()` / αντιγραφή αντί για move (εβδ. 2) |
| `PartialEq` / `Eq` | `==` και `!=` |
| `PartialOrd` / `Ord` | `<`, `>`, `.sort()` |
| `Hash` | να μπει ως κλειδί σε `HashMap` / `HashSet` (θέλει και `Eq`) |
| `Default` | `Type::default()` με «κενές» τιμές |

Το `derive` δουλεύει μόνο αν **όλα** τα πεδία υλοποιούν ήδη το trait. Στο Σ/Κ θα δεις και τα `Serialize` / `Deserialize` του `serde`: κι αυτά είναι derive, από εξωτερικό crate.

### 5. `Display`: πώς τυπώνεται ένας τύπος με `{}`
Το `Debug` είναι για προγραμματιστές. Το `Display` είναι για χρήστες, και **δεν** γίνεται derive: το γράφεις εσύ.
```rust
use std::fmt;

struct Money {
    cents: i64,
}

impl fmt::Display for Money {
    fn fmt(&self, f: &mut fmt::Formatter) -> fmt::Result {
        write!(f, "{},{:02} €", self.cents / 100, self.cents % 100)
    }
}

let price = Money { cents: 1250 };
println!("Τιμή: {price}");          // Τιμή: 12,50 €
let s = price.to_string();          // δωρεάν, επειδή υλοποιείς Display
```
Σαν το `__toString()` της PHP. Και μάλιστα κάθε τύπος με `Display` παίρνει αυτόματα `.to_string()`.

### 6. Traits της standard library που αξίζει να ξέρεις
| Trait | Τι σημαίνει | Παράδειγμα |
|---|---|---|
| `From<T>` / `Into<T>` | μετατροπή | `String::from("x")`, `let s: String = "x".into();` |
| `Iterator` | κάτι που δίνει τιμές μία-μία | εβδ. 4 |
| `Error` | τύπος λάθους (θέλει `Debug` + `Display`) | εβδ. 4 |
| `Drop` | κώδικας όταν η τιμή «πεθαίνει» | σαν `__destruct` |

Αν υλοποιήσεις `From<A> for B`, παίρνεις δωρεάν το `Into<B> for A`. Έτσι δουλεύει και το `?` της Μέρας 1: καλεί `From` για να μετατρέψει το λάθος.

### 7. Ο κανόνας orphan
Μπορείς να γράψεις `impl Trait for Type` μόνο αν **είτε** το trait **είτε** ο τύπος είναι δικά σου. `impl Display for Vec<i32>` δεν γίνεται (και τα δύο είναι της std). Η λύση είναι ένας δικός σου τύπος-περιτύλιγμα: `struct Numbers(Vec<i32>);` (newtype).

✅ **Καλή πρακτική:** βάζε `#[derive(Debug)]` σχεδόν σε κάθε struct και enum. Κοστίζει ελάχιστα και σε σώζει στο debugging (`dbg!(&x)`).

## Άσκηση (40')
1. `cargo new week03/day04/exercise --name w03d04`.
2. Γράψε το `trait Shape` με `area`, `name` και default `describe`, και υλοποίησέ το για `Circle`, `Rect` και `Triangle { base, height }`.
3. Στο `Triangle` αντικατέστησε το `describe` με δικό σου μήνυμα.
4. Βάλε `#[derive(Debug, Clone, PartialEq)]` στα shapes. Τύπωσε ένα με `{:?}` και ένα με `{:#?}`. Σύγκρινε δύο κύκλους με `==`.
5. Γράψε `struct Money { cents: i64 }` με `impl Display` που τυπώνει `12,50 €`. Τι γίνεται με αρνητικά ποσά; Διόρθωσέ το (π.χ. `-3,05 €` και όχι `-3,-5 €`).
6. Υλοποίησε `impl From<f64> for Money` (στρογγύλεψε με `(x * 100.0).round() as i64`) και γράψε `let m: Money = 9.99.into();`.
7. Γράψε `#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash, PartialOrd, Ord)] enum Priority { Low, Normal, High }`. Βάλε μερικά σε ένα `Vec`, κάνε `sort()` και τύπωσε. Τι σειρά ακολουθεί;
8. Υλοποίησε `Display` για το `Priority` με ελληνικά ονόματα (χαμηλή, κανονική, υψηλή).
9. **Bonus:** γράψε `struct Numbers(Vec<i32>);` με `impl Display` που τυπώνει `1 · 2 · 3`.

Τρέξιμο: `cargo run` μέσα στο `week03/day04/exercise`

## Κλείσιμο της μέρας
Τσέκαρε τη μέρα (κουτάκι παρακάτω) και κάνε `git add .`, `git commit -m "Εβδ. 3 – Μέρα 4"`, `git push`.
