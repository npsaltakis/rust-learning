# Εβδ. 3 – Μέρα 2: Collections: `Vec`, `HashMap`, `HashSet` 🗃️

Στην PHP ένα `array` κάνει τα πάντα: λίστα, λεξικό, σύνολο. Στη Rust κάθε δουλειά έχει τον δικό της τύπο, με σαφές κόστος και σαφή συμπεριφορά. Σήμερα μαθαίνεις τους τρεις που θα χρησιμοποιείς καθημερινά.

**Χρόνος:** Θεωρία 20' · Άσκηση 40'

## Θεωρία (20')

### 1. Ποιο πότε
| Τύπος | Τι είναι | Στην PHP / JS |
|---|---|---|
| `Vec<T>` | λίστα με σειρά, μεγαλώνει | `[1, 2, 3]` / `Array` |
| `HashMap<K, V>` | κλειδί → τιμή, χωρίς σειρά | `['a' => 1]` / `Map` |
| `HashSet<T>` | μοναδικές τιμές, χωρίς σειρά | `array_unique` / `Set` |
| `BTreeMap<K, V>` | σαν `HashMap`, **ταξινομημένο** κατά κλειδί | `ksort` |

Όλα ζουν στο heap και έχουν **έναν** τύπο στοιχείων: ένα `Vec<i32>` δεν μπορεί να έχει και strings μέσα.

### 2. `Vec<T>`
```rust
let mut v: Vec<i32> = Vec::new();
v.push(10);
v.push(20);
let w = vec![1, 2, 3];               // macro για αρχικές τιμές

let first = w[0];                    // panic αν δεν υπάρχει
let maybe = w.get(10);               // Option<&i32>: None, χωρίς panic
let last = v.pop();                  // Option<i32>: Some(20)

for x in &w { println!("{x}"); }     // διάβασμα (δανεισμός)
for x in &mut v { *x *= 2; }         // αλλαγή στη θέση τους

println!("{} στοιχεία, περιέχει το 2; {}", w.len(), w.contains(&2));
```
Άλλα χρήσιμα: `insert(i, x)`, `remove(i)`, `retain(|x| ...)`, `sort()`, `dedup()`, `extend(...)`, `is_empty()`.

⚠️ Ο borrow checker της εβδ. 2 ισχύει κι εδώ:
```rust
let mut v = vec![1, 2, 3];
let first = &v[0];
v.push(4);              // ❌ δεν κάνει compile: το push μπορεί να μετακινήσει τα δεδομένα
println!("{first}");
```

### 3. `HashMap<K, V>`
```rust
use std::collections::HashMap;

let mut stock: HashMap<String, u32> = HashMap::new();
stock.insert("μήλα".to_string(), 10);
stock.insert("αχλάδια".to_string(), 4);

if let Some(n) = stock.get("μήλα") {        // Option<&u32>
    println!("Μήλα: {n}");
}
stock.remove("αχλάδια");

for (name, qty) in &stock {                  // ΤΥΧΑΙΑ σειρά!
    println!("{name}: {qty}");
}
```
💡 Το `get` δέχεται `&str` ακόμα κι αν τα κλειδιά είναι `String`. Δεν χρειάζεται να φτιάξεις `String` για να ψάξεις.

### 4. Το entry API
Το πιο συνηθισμένο μοτίβο: «αν υπάρχει το κλειδί, άλλαξέ το· αλλιώς βάλε αρχική τιμή».
```rust
let text = "η γάτα και η άλλη γάτα";
let mut counts: HashMap<&str, usize> = HashMap::new();
for word in text.split_whitespace() {
    *counts.entry(word).or_insert(0) += 1;
}
// {"η": 2, "γάτα": 2, "και": 1, "άλλη": 1} (με τυχαία σειρά)
```
Το `entry(k).or_insert(v)` επιστρέφει `&mut V`, γι' αυτό το `*` πριν το `+=`. Στην PHP θα έγραφες `$counts[$w] = ($counts[$w] ?? 0) + 1;`.

Παραλλαγές: `.or_default()` (βάζει `0`, `""`, `Vec::new()`), `.or_insert_with(Vec::new)`. Ομαδοποίηση:
```rust
let mut by_letter: HashMap<char, Vec<&str>> = HashMap::new();
for w in ["άλφα", "άνεμος", "βήτα"] {
    let first = w.chars().next().unwrap();
    by_letter.entry(first).or_default().push(w);
}
```

### 5. `HashSet<T>`
```rust
use std::collections::HashSet;

let mut seen = HashSet::new();
println!("{}", seen.insert("rust"));   // true: μπήκε
println!("{}", seen.insert("rust"));   // false: υπήρχε ήδη
println!("{}", seen.len());            // 1

let a: HashSet<i32> = [1, 2, 3].into_iter().collect();
let b: HashSet<i32> = [2, 3, 4].into_iter().collect();
let common: Vec<_> = a.intersection(&b).collect();   // [2, 3] σε τυχαία σειρά
```
Επίσης: `union`, `difference`, `contains`.

### 6. Σειρά και ταξινόμηση
`HashMap` και `HashSet` **δεν** κρατούν σειρά, και η σειρά αλλάζει από εκτέλεση σε εκτέλεση. Αν θες σταθερή έξοδο:
- `BTreeMap` / `BTreeSet`: πάντα ταξινομημένα κατά κλειδί.
- ή μάζεψε σε `Vec` και ταξινόμησε:
```rust
let mut pairs: Vec<(&str, usize)> = counts.into_iter().collect();
pairs.sort_by(|a, b| b.1.cmp(&a.1));   // φθίνουσα κατά πλήθος
```
Τα `|a, b| ...` είναι **closures** (σαν arrow functions της JS). Τα βλέπουμε αναλυτικά στην εβδ. 4.

✅ **Καλή πρακτική:** όταν η έξοδος πρέπει να είναι σταθερή (tests, αρχεία, UI), μην βασίζεσαι στη σειρά ενός `HashMap`.

## Άσκηση (40')
Ένας μετρητής λέξεων για κείμενο.
1. `cargo new week03/day02/exercise --name w03d02`.
2. Βάλε στο `main` ένα `const TEXT: &str` με 3–4 προτάσεις στα ελληνικά (με επαναλήψεις λέξεων και σημεία στίξης).
3. Γράψε `fn words(text: &str) -> Vec<String>`: `split_whitespace()`, αφαίρεσε στίξη με `trim_matches(|c: char| !c.is_alphanumeric())`, κάνε `to_lowercase()`, πέτα τα κενά.
4. Γράψε `fn count(words: &[String]) -> HashMap<String, usize>` με το entry API.
5. Τύπωσε τις 5 πιο συχνές λέξεις, ταξινομημένες κατά πλήθος (και αλφαβητικά σε ισοπαλία: `b.1.cmp(&a.1).then(a.0.cmp(&b.0))`).
6. Με ένα `HashSet` τύπωσε πόσες **διαφορετικές** λέξεις έχει το κείμενο.
7. Γράψε `fn by_first_letter(words: &[String]) -> BTreeMap<char, Vec<String>>` και τύπωσέ το: πρόσεξε ότι βγαίνει ταξινομημένο.
8. Τρέξε 3 φορές μια εκτύπωση του `HashMap` απευθείας με `{:?}` και δες ότι η σειρά αλλάζει.
9. **Bonus:** δύο κείμενα, και τύπωσε τις κοινές λέξεις τους με `intersection`.

Τρέξιμο: `cargo run` μέσα στο `week03/day02/exercise`

## Κλείσιμο της μέρας
Τσέκαρε τη μέρα (κουτάκι παρακάτω) και κάνε `git add .`, `git commit -m "Εβδ. 3 – Μέρα 2"`, `git push`.
