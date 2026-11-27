# Εβδ. 2 – Μέρα 3: Slices: `&str`, `&[T]` 🔪

Ένα slice είναι ένα reference σε **κομμάτι** μιας συλλογής: χωρίς αντιγραφή, χωρίς νέα δέσμευση μνήμης. Μετά από σήμερα θα καταλάβεις επιτέλους τι είναι το `&str` που χρησιμοποιούμε από την πρώτη μέρα, και γιατί οι παράμετροι γράφονται `&str` και όχι `&String`.

**Χρόνος:** Θεωρία 20' · Άσκηση 40'

## Θεωρία (20')

### 1. String slice: «ματιά» σε κομμάτι κειμένου
```rust
let s = String::from("hello world");
let hello = &s[0..5];    // "hello"
let world = &s[6..11];   // "world"
let all = &s[..];        // όλο
let tail = &s[6..];      // από το 6 ως το τέλος
```
```
 s                          HEAP
 ┌──────────┬────┐        ┌─┬─┬─┬─┬─┬─┬─┬─┬─┬─┬─┐
 │ ptr      │ ───┼──────▶ │h│e│l│l│o│ │w│o│r│l│d│
 │ len      │ 11 │        └─┴─┴─┴─┴─┴─┴─┴─┴─┴─┴─┘
 │ capacity │ 11 │                     ▲
 └──────────┴────┘                     │
 world (&str)                          │
 ┌─────┬────┐                          │
 │ ptr │ ───┼──────────────────────────┘
 │ len │ 5  │
 └─────┴────┘
```
Ένα `&str` είναι δύο αριθμοί: **pointer + μήκος**. Το `substr()` της PHP και το `slice()` της JS φτιάχνουν **αντίγραφο**· το slice της Rust όχι.

### 2. ⚠️ Τα όρια είναι σε bytes
```rust
let s = String::from("Γεια");
// let g = &s[0..1];   // 💥 panic: byte index 1 is not a char boundary
let g = &s[0..2];      // "Γ" (2 bytes)
println!("{:?}", s.get(0..1));   // None:  ασφαλής εκδοχή, χωρίς panic
println!("{:?}", s.get(0..2));   // Some("Γ")
```
Με ελληνικά, μην κόβεις με «μαγικούς» αριθμούς. Χρησιμοποίησε `chars()`, `split_whitespace()`, `find()` ή `get()`.

### 3. Το πρόβλημα που λύνουν τα slices
Θέλουμε την πρώτη λέξη ενός κειμένου. Χωρίς slices θα επιστρέφαμε έναν index (`usize`), που **δεν** συνδέεται με το string: αν το string αλλάξει, ο index μένει «μπαγιάτικος». Με slice:
```rust
fn first_word(s: &str) -> &str {
    for (i, b) in s.bytes().enumerate() {
        if b == b' ' {
            return &s[..i];    // το κενό είναι 1 byte, άρα το i είναι πάντα έγκυρο όριο
        }
    }
    s
}

fn main() {
    let mut text = String::from("καλημέρα κόσμε");
    let word = first_word(&text);
    // text.clear();        ❌ E0502: το word «δανείζεται» ακόμα το text
    println!("{word}");     // καλημέρα
    text.clear();           // ✅ τώρα το word δεν χρησιμοποιείται πια
}
```
Ο borrow checker ξέρει ότι το `word` δείχνει μέσα στο `text`, άρα δεν σε αφήνει να το αδειάσεις όσο το `word` ζει.

### 4. Τα literals είναι `&str`
```rust
let hi = "γεια";   // τύπος: &str, για την ακρίβεια &'static str
```
Τα bytes του literal είναι μέσα στο `.exe`. Το `hi` είναι ένα slice που δείχνει εκεί, και ζει όσο όλο το πρόγραμμα (`'static`). Γι' αυτό δεν μπορείς να το αλλάξεις.

### 5. ✅ Παράμετροι: `&str`, όχι `&String`
```rust
fn greet(name: &str) {
    println!("Γεια, {name}!");
}

let owned = String::from("Ελένη");
greet(&owned);            // &String → &str αυτόματα (deref coercion)
greet("Γιώργος");         // literal: ήδη &str
greet(&owned[..4]);       // ...ή κομμάτι: "Ελ" (4 bytes = 2 ελληνικά γράμματα)
```
Μια function με `&str` δέχεται **τα πάντα**· με `&String` δέχεται μόνο `String`. Είναι σαν να γράφεις στην TS `name: string` αντί για `name: MyStringClass`.

### 6. Slices σε arrays και `Vec`: `&[T]`
```rust
fn sum(nums: &[i32]) -> i32 {
    let mut total = 0;
    for n in nums {
        total += *n;       // n: &i32
    }
    total
}

let arr = [1, 2, 3, 4, 5];
let v = vec![10, 20, 30];
println!("{}", sum(&arr));        // 15  ([i32; 5] → &[i32])
println!("{}", sum(&arr[1..3]));  // 5   (2 + 3)
println!("{}", sum(&v));          // 60  (&Vec<i32> → &[i32])
```
Χρήσιμες μέθοδοι: `len()`, `is_empty()`, `contains(&x)`, `first()`, `last()`, `split_at(i)`. Τα `first()`/`last()` επιστρέφουν `Option`, γιατί το slice μπορεί να είναι άδειο (Μέρα 5).

### 7. Mutable slices: `&mut [T]`
```rust
fn double_all(nums: &mut [i32]) {
    for n in nums {
        *n *= 2;
    }
}

let mut scores = [3, 1, 2];
double_all(&mut scores);
scores.sort();                     // το sort δουλεύει πάνω σε &mut [T]
println!("{scores:?}");            // [2, 4, 6]
double_all(&mut scores[..1]);      // μόνο το πρώτο στοιχείο
```

### 8. Owned και borrowed, σε έναν πίνακα
| Owned (κατέχει) | Borrowed (slice) | Πού χρησιμοποιείται το slice |
|---|---|---|
| `String` | `&str` | παράμετροι κειμένου |
| `Vec<T>` | `&[T]` | παράμετροι λίστας |
| `[T; N]` | `&[T]` | ίδιο, ανεξάρτητα από το μέγεθος |

✅ **Καλή πρακτική:** παράμετροι ως slices (`&str`, `&[T]`), επιστροφές και πεδία struct ως owned (`String`, `Vec<T>`).

## Άσκηση (40')
1. Από τη ρίζα: `cargo new week02/day03/exercise --name w02d03`.
2. Γράψε τη `first_word` της θεωρίας και δοκίμασέ τη με `String`, με literal και με κείμενο χωρίς κενό.
3. Αναπαράγαγε το error E0502 με το `text.clear()` και διάβασε πώς ο compiler δείχνει τις τρεις γραμμές (borrow, αλλαγή, χρήση).
4. Γράψε `fn last_word(s: &str) -> &str`. Υπόδειξη: `split_whitespace()` σε `for`, κρατώντας κάθε φορά την τελευταία λέξη σε `let mut last = "";`.
5. Δοκίμασε `&s[0..1]` στο `"Γεια"` και δες το panic. Μετά γράψε το ίδιο με `s.get(0..1)` και `s.get(0..2)`.
6. Γράψε `fn average(nums: &[f64]) -> f64` (για άδειο slice επίστρεψε `0.0`). Κάλεσέ τη με array, με `vec!` και με κομμάτι του array.
7. Γράψε `fn clamp_all(nums: &mut [i32], max: i32)` που κόβει κάθε τιμή πάνω από το `max`. Τύπωσε πριν και μετά με `{:?}`.
8. Άλλαξε την `count_vowels` της χθεσινής άσκησης ώστε να παίρνει `&str` και τρέξε `cargo clippy`: το warning για `&String` πρέπει να έχει φύγει.
9. **Bonus:** γράψε `fn initials(full_name: &str) -> String` που για «Νίκος Παπαδόπουλος» επιστρέφει «Ν.Π.». Χρησιμοποίησε `split_whitespace()`, `chars().next()` και `push`. (Το `next()` επιστρέφει `Option`: προς το παρόν γράψε `if let Some(c) = word.chars().next() { ... }`, θα το εξηγήσουμε στη Μέρα 5.)

Τρέξιμο: `cargo run` μέσα στο `week02/day03/exercise`

## Κλείσιμο της μέρας
Τσέκαρε τη μέρα (κουτάκι παρακάτω) και κάνε `git add .`, `git commit -m "Εβδ. 2 – Μέρα 3"`, `git push`.
