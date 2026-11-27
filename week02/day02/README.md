# Εβδ. 2 – Μέρα 2: References και borrowing: `&` και `&mut` 🔗

Χθες είδαμε ότι αν δώσεις ένα `String` σε μια function, το χάνεις. Σήμερα μαθαίνουμε να το **δανείζουμε**: η function το χρησιμοποιεί και ο owner το κρατάει. Οι κανόνες του δανεισμού είναι αυτό που ελέγχει ο περίφημος **borrow checker**.

**Χρόνος:** Θεωρία 20' · Άσκηση 40'

## Θεωρία (20')

### 1. Reference: `&` = «δανείζω για διάβασμα»
```rust
fn calc_len(s: &String) -> usize {   // παίρνει reference, ΟΧΙ ownership
    s.len()
}                                    // το s βγαίνει από scope, αλλά δεν είναι owner: τίποτα δεν γίνεται drop

fn main() {
    let text = String::from("rust");
    let n = calc_len(&text);         // &text: φτιάχνει reference
    println!("{text}: {n}");         // ✅ το text είναι ακόμα δικό μας
}
```
```
   r (&String)            text (String)                HEAP
   ┌─────┬─────┐        ┌──────────┬─────┐        ┌───┬───┬───┬───┐
   │ ptr │  ───┼──────▶ │ ptr      │  ───┼──────▶ │ r │ u │ s │ t │
   └─────┴─────┘        │ len      │  4  │        └───┴───┴───┴───┘
                        │ capacity │  4  │
                        └──────────┴─────┘
```
Ένα reference είναι ένας pointer που ο compiler **εγγυάται** ότι δείχνει πάντα σε έγκυρη τιμή. Δεν υπάρχει null reference.

### 2. Shared references δεν αλλάζουν την τιμή
```rust
fn add_bang(s: &String) {
    s.push('!');   // ❌ error[E0596]: cannot borrow `*s` as mutable, as it is behind a `&` reference
}
```

### 3. `&mut`: «δανείζω για αλλαγή»
```rust
fn add_bang(s: &mut String) {
    s.push('!');
}

fn increment(n: &mut i32) {
    *n += 1;           // `*` = «η τιμή στην οποία δείχνει» (dereference)
}

fn main() {
    let mut s = String::from("γεια");   // και η μεταβλητή πρέπει να είναι `mut`
    add_bang(&mut s);
    let mut count = 0;
    increment(&mut count);
    println!("{s} {count}");            // γεια! 1
}
```
💡 Στις μεθόδους (`s.push(...)`, `s.len()`) ο compiler βάζει μόνος του το `*` (auto-deref). Στους τελεστές (`*n += 1`) το γράφεις εσύ.

Σαν το `function add(&$arr)` της PHP: η function αλλάζει την τιμή του καλούντος. Η διαφορά: στη Rust το `&mut` φαίνεται **και στην κλήση**, όχι μόνο στην υπογραφή.

### 4. Ο μεγάλος κανόνας
Κάθε στιγμή, για μια τιμή μπορείς να έχεις **ή**:
- **οσαδήποτε** `&` (πολλοί αναγνώστες), **ή**
- **ακριβώς ένα** `&mut` (ένας γραφέας),

ποτέ και τα δύο μαζί.
```rust
let mut s = String::from("a");
let r1 = &mut s;
let r2 = &mut s;          // ❌ E0499: cannot borrow `s` as mutable more than once at a time
println!("{r1} {r2}");
```
```rust
let mut s = String::from("a");
let r1 = &s;
let r2 = &mut s;          // ❌ E0502: cannot borrow `s` as mutable because it is also borrowed as immutable
println!("{r1} {r2}");
```
Σαν ένα read-write lock, αλλά ελεγμένο στο compile και χωρίς κόστος.

### 5. Ο δανεισμός τελειώνει στην τελευταία χρήση
```rust
let mut s = String::from("γεια");
let r1 = &s;
let r2 = &s;
println!("{r1} {r2}");    // τελευταία χρήση των r1, r2
let r3 = &mut s;          // ✅ OK: κανένας αναγνώστης δεν «ζει» πια
r3.push('!');
println!("{s}");
```
Ο compiler δεν κοιτάει το `}` αλλά πού χρησιμοποιείται **τελευταία φορά** κάθε reference (non-lexical lifetimes).

### 6. Γιατί τόση αυστηρότητα; Ένα bug που η PHP/JS σου επιτρέπει
```rust
let mut v = vec![10, 20, 30];
let first = &v[0];        // reference μέσα στο buffer του Vec
v.push(40);               // ❌ E0502: το push μπορεί να μεταφέρει το buffer αλλού (realloc)
println!("{first}");      // ...και το first θα έδειχνε σε ελευθερωμένη μνήμη
```
```
 πριν το push:   v ──▶ [10|20|30]        first ──▶ 10
 μετά (realloc): v ──▶ [10|20|30|40]     first ──▶ ░░ (παλιό buffer, ελευθερωμένο)
```
Στη JS το αντίστοιχο είναι το «αλλάζω array ενώ το διατρέχω». Στη C είναι security bug. Στη Rust δεν κάνει compile.

### 7. Κανένα dangling reference
```rust
fn dangle() -> &String {          // ❌ E0106: missing lifetime specifier
    let s = String::from("γεια");
    &s                            // το s πεθαίνει εδώ, το reference θα έδειχνε στο κενό
}

fn no_dangle() -> String {        // ✅ δώσε την ιδιοκτησία
    String::from("γεια")
}
```
Τα lifetimes (τι σημαίνει το «specifier») θα τα δούμε στην εβδ. 4.

### 8. Ποιο να διαλέξω;
| Η function θέλει να... | Παράμετρος | Κλήση |
|---|---|---|
| διαβάσει | `&T` | `f(&x)` |
| αλλάξει | `&mut T` | `f(&mut x)` |
| κρατήσει / καταναλώσει | `T` | `f(x)` (move) |

✅ **Καλή πρακτική:** ξεκίνα με `&`. Ανέβα σε `&mut` ή σε ownership μόνο όταν χρειάζεται.

## Άσκηση (40')
1. Από τη ρίζα: `cargo new week02/day02/exercise --name w02d02`.
2. Ξαναγράψε το `calc_len` της χθεσινής άσκησης ώστε να παίρνει `&String` και να επιστρέφει μόνο `usize`. Βεβαιώσου ότι το string χρησιμοποιείται κανονικά μετά.
3. Γράψε `fn count_vowels(s: &String) -> usize` που μετράει τα ελληνικά φωνήεντα (α, ε, η, ι, ο, υ, ω) με `for c in s.chars()` και `match`. (Αν τρέξεις `cargo clippy`, θα σου προτείνει `&str` αντί για `&String`: αυτό είναι το αυριανό μάθημα.)
4. Γράψε `fn add_signature(s: &mut String, name: &String)` που προσθέτει `\n-- name` στο τέλος. Κάλεσέ την και τύπωσε το αποτέλεσμα.
5. Γράψε `fn double(n: &mut i32)` και `fn reset(n: &mut i32)`. Κάλεσέ τες με τη σειρά πάνω στην ίδια μεταβλητή.
6. Αναπαράγαγε τα errors E0499 και E0502 της θεωρίας. Μετά μετακίνησε τα `println!` ώστε να κάνουν compile **χωρίς** `clone()`.
7. Γράψε το παράδειγμα με `vec!` και `v.push(40)` της ενότητας 6, δες το error και διόρθωσέ το αντιγράφοντας την τιμή: `let first = v[0];` (το `i32` είναι `Copy`).
8. Γράψε τη `dangle()` και διάβασε το `help:` του compiler. Μετά γράψε τη σωστή εκδοχή.
9. **Bonus:** γράψε `fn swap_values(a: &mut i32, b: &mut i32)` με προσωρινή μεταβλητή. Δοκίμασε `swap_values(&mut x, &mut x);`. Γιατί αποτυγχάνει; (Μετά δες και το έτοιμο `std::mem::swap`.)

Τρέξιμο: `cargo run` μέσα στο `week02/day02/exercise`

## Κλείσιμο της μέρας
Τσέκαρε τη μέρα (κουτάκι παρακάτω) και κάνε `git add .`, `git commit -m "Εβδ. 2 – Μέρα 2"`, `git push`.
