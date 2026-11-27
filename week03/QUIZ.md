# 📝 Κουίζ · Εβδ. 3: Errors, collections, traits, generics

## Κάνει compile;
```rust
fn main() {
    let n: i32 = "42".parse()?;
    println!("{n}");
}
```
- [ ] Σωστό
- [x] Λάθος
> Το `?` επιστρέφει το λάθος από την τρέχουσα function, άρα αυτή πρέπει να επιστρέφει `Result` (ή `Option`). Με `fn main() -> Result<(), Box<dyn std::error::Error>>` και `Ok(())` στο τέλος κάνει compile.

## Τι τυπώνει;
```rust
fn main() {
    let a: i32 = "12".parse().unwrap_or(0);
    let b: i32 = "δώδεκα".parse().unwrap_or(0);
    println!("{}", a + b);
}
```
- [x] `12`
- [ ] `0`
- [ ] Panic
- [ ] Δεν κάνει compile
> Το δεύτερο `parse` αποτυγχάνει και το `unwrap_or` δίνει `0` αντί για panic. Άρα `12 + 0`.

## Τι κάνει το `?` όταν η τιμή είναι `Err(e)`;
- [ ] Κάνει panic με το `e`
- [ ] Συνεχίζει με την προκαθορισμένη τιμή του τύπου
- [x] Επιστρέφει αμέσως `Err` από την τρέχουσα function, μετατρέποντας το `e` με `From` αν χρειάζεται
- [ ] Τυπώνει το λάθος και συνεχίζει
> Είναι σύντομη γραφή για `match` με `return Err(From::from(e))`. Γι' αυτό διαφορετικά λάθη μπορούν να γίνουν `Box<dyn Error>`.

## Το `.expect("μήνυμα")` σε `Err` επιστρέφει το μήνυμα ως `Err`.
- [ ] Σωστό
- [x] Λάθος
> Το `expect` είναι σαν το `unwrap`: σε `Err` κάνει **panic**, απλώς με το δικό σου μήνυμα. Για είσοδο χρήστη και αρχεία θέλεις `Result` και `?`, όχι `expect`.

## Τι τυπώνει;
```rust
use std::collections::HashMap;

fn main() {
    let mut m: HashMap<&str, i32> = HashMap::new();
    for w in ["α", "β", "α", "α"] {
        *m.entry(w).or_insert(0) += 1;
    }
    println!("{}", m["α"]);
}
```
- [ ] `1`
- [ ] `2`
- [x] `3`
- [ ] Δεν κάνει compile
> Το `entry(...).or_insert(0)` δίνει `&mut i32` προς την τιμή (νέα ή υπάρχουσα), και το `+= 1` την αυξάνει. Το `"α"` εμφανίζεται τρεις φορές.

## Ένα `HashMap` τυπώνει τα κλειδιά του πάντα με τη σειρά που μπήκαν.
- [ ] Σωστό
- [x] Λάθος
> Η σειρά είναι αυθαίρετη και αλλάζει από εκτέλεση σε εκτέλεση. Για ταξινόμηση κατά κλειδί υπάρχει το `BTreeMap`. Διαφέρει από τα arrays της PHP, που κρατούν σειρά εισαγωγής.

## Τι τυπώνει;
```rust
use std::collections::HashSet;

fn main() {
    let mut s = HashSet::new();
    s.insert(3);
    s.insert(1);
    let again = s.insert(3);
    println!("{} {}", s.len(), again);
}
```
- [ ] `3 true`
- [ ] `3 false`
- [ ] `2 true`
- [x] `2 false`
> Ένα `HashSet` κρατά μοναδικές τιμές. Το δεύτερο `insert(3)` δεν προσθέτει τίποτα και επιστρέφει `false`.

## Έχεις `src/main.rs` και `src/storage.rs`. Τι χρειάζεται για να χρησιμοποιήσεις το `storage` από το `main.rs`;
- [ ] Τίποτα, το `cargo` τα βρίσκει αυτόματα όπως το autoload του Composer
- [x] `mod storage;` στο `main.rs`, και `pub` στα items του `storage.rs` που θες να φαίνονται
- [ ] `use storage;` στο `main.rs`
- [ ] `include!("storage.rs");`
> Κάθε module δηλώνεται ρητά με `mod` από τον γονιό του. Το `use` μόνο κονταίνει διαδρομές σε κάτι που ήδη υπάρχει. Και όλα είναι ιδιωτικά μέχρι να βάλεις `pub`.

## Για ένα binary (εφαρμογή), το `Cargo.lock` πρέπει να ανεβαίνει στο git.
- [x] Σωστό
- [ ] Λάθος
> Κρατά τις ακριβείς εκδόσεις, ώστε κάθε build (σε άλλο PC ή στο CI) να χρησιμοποιεί τις ίδιες. Όπως το `composer.lock`. Ο φάκελος `target/` δεν ανεβαίνει.

## Ποιο trait χρειάζεται για να τυπωθεί ένας τύπος με `{}`;
- [ ] `Debug`, με `#[derive(Debug)]`
- [x] `Display`, που το γράφεις μόνος σου με `impl fmt::Display`
- [ ] `ToString`, με `#[derive(ToString)]`
- [ ] `Clone`
> Το `{:?}` θέλει `Debug` (derive), το `{}` θέλει `Display`, που δεν γίνεται derive από την std. Υλοποιώντας `Display` παίρνεις δωρεάν και το `.to_string()`.

## Κάνει compile;
```rust
#[derive(Debug, PartialEq)]
struct Item {
    name: String,
    price: f64,
}

fn main() {
    let a = Item { name: "x".into(), price: 1.0 };
    let b = a.clone();
    println!("{}", a == b);
}
```
- [ ] Σωστό
- [x] Λάθος
> Το `Item` δεν έχει `Clone` στο `derive`, άρα δεν έχει μέθοδο `.clone()`. Αν προσθέσεις `Clone` τυπώνει `true`.

## Θες ένα `Vec` που να περιέχει μαζί `Circle` και `Rect`, που υλοποιούν και τα δύο το `trait Shape`. Ποιος τύπος δουλεύει;
- [ ] `Vec<Shape>`
- [ ] `Vec<impl Shape>`
- [x] `Vec<Box<dyn Shape>>`
- [ ] `Vec<T> where T: Shape`
> Τα generics και το `impl Shape` καταλήγουν σε **έναν** συγκεκριμένο τύπο. Για ανάμεικτους τύπους χρειάζεσαι trait objects πίσω από δείκτη: `Box<dyn Shape>`.

## Γιατί δεν κάνει compile;
```rust
fn largest<T>(items: &[T]) -> &T {
    let mut max = &items[0];
    for x in items {
        if x > max {
            max = x;
        }
    }
    max
}
```
- [ ] Γιατί οι generic functions δεν μπορούν να επιστρέψουν reference
- [ ] Γιατί λείπει το `mut` στο `items`
- [x] Γιατί ο `T` δεν έχει bound `PartialOrd`, άρα ο compiler δεν ξέρει ότι συγκρίνεται με `>`
- [ ] Γιατί το `items[0]` κάνει πάντα panic
> Μέσα σε generic function μπορείς να κάνεις με το `T` μόνο ό,τι επιτρέπουν τα bounds του. Με `fn largest<T: PartialOrd>` κάνει compile.
