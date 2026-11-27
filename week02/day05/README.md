# Εβδ. 2 – Μέρα 5: Enums, `match`, `Option`, `if let`, `let else` 🎭

Τα enums της Rust είναι πολύ πιο δυνατά από της PHP: κάθε παραλλαγή μπορεί να κουβαλάει **δικά της δεδομένα**. Μαζί με το `match` αντικαθιστούν τα `null`, τα «μαγικά» strings και πολλά `instanceof`. Και το `Option` είναι ο λόγος που η Rust **δεν έχει null**.

**Χρόνος:** Θεωρία 20' · Άσκηση 40'

## Θεωρία (20')

### 1. Απλό enum
```rust
#[derive(Debug, Clone, Copy, PartialEq)]
enum Direction {
    North,
    South,
    East,
    West,
}

let d = Direction::North;
if d == Direction::North {           // το == θέλει το PartialEq στο derive
    println!("{d:?}");               // North
}
```
Μέχρι εδώ μοιάζει με το `enum Direction { case North; ... }` της PHP 8.1.

### 2. Enums με δεδομένα
```rust
enum Shape {
    Circle { radius: f64 },              // πεδία με όνομα
    Rectangle { width: f64, height: f64 },
    Triangle(f64, f64, f64),             // πεδία χωρίς όνομα
    Empty,                               // χωρίς δεδομένα
}

impl Shape {
    fn area(&self) -> f64 {
        match self {
            Shape::Circle { radius } => std::f64::consts::PI * radius * radius,
            Shape::Rectangle { width, height } => width * height,
            Shape::Triangle(a, b, c) => {
                let s = (a + b + c) / 2.0;              // τύπος του Ήρωνα
                (s * (s - a) * (s - b) * (s - c)).sqrt()
            }
            Shape::Empty => 0.0,
        }
    }
}
```
Στην TypeScript το ίδιο είναι ένα discriminated union: `type Shape = { kind: "circle"; radius: number } | ...`. Στη Rust ο compiler ελέγχει ότι δεν ξέχασες καμία περίπτωση.

### 3. `match`: εξαντλητικό
```rust
fn describe(n: i32) -> &'static str {
    match n {
        0 => "μηδέν",
        1 | 2 | 3 => "λίγα",                // πολλές τιμές
        4..=9 => "αρκετά",                  // range
        x if x < 0 => "αρνητικό",           // guard: επιπλέον συνθήκη
        _ => "πολλά",                       // όλα τα υπόλοιπα
    }
}
```
Αν λείπει περίπτωση, **δεν κάνει compile**:
```
error[E0004]: non-exhaustive patterns: `Shape::Empty` not covered
```
✅ **Καλή πρακτική:** σε δικά σου enums απόφυγε το `_`. Έτσι, όταν προσθέσεις νέα παραλλαγή, ο compiler σού δείχνει **κάθε** `match` που πρέπει να ενημερώσεις.

### 4. `Option<T>`: η τιμή που μπορεί να λείπει
```rust
enum Option<T> {    // ήδη ορισμένο στη standard library
    Some(T),
    None,
}
```
| PHP | TypeScript | Rust |
|---|---|---|
| `?string` | `string \| null` | `Option<String>` |
| `null` | `null` / `undefined` | `None` |
| `$x ?? 'default'` | `x ?? "default"` | `x.unwrap_or("default")` |

```rust
let some_number: Option<i32> = Some(5);
let nothing: Option<i32> = None;
// let sum = some_number + 1;   ❌ Option<i32> δεν είναι i32: ΠΡΕΠΕΙ να χειριστείς το None

match some_number {
    Some(n) => println!("έχω {n}"),
    None => println!("τίποτα"),
}
println!("{}", nothing.unwrap_or(0));   // 0
println!("{}", some_number.is_some());  // true
```
Αυτό είναι όλο το κόλπο: το «μπορεί να είναι null» φαίνεται **στον τύπο**, οπότε δεν υπάρχει `Call to a member function on null` ούτε `Cannot read properties of undefined`.

⚠️ Το `.unwrap()` (και το `.expect("...")`) βγάζει την τιμή αλλά κάνει **panic** στο `None`. Κράτα τα για prototypes και για περιπτώσεις που είσαι 100% σίγουρος.

### 5. Option στην πράξη
```rust
let names = ["Άννα", "Βασίλης"];
let first: Option<&&str> = names.first();      // άδειο slice → None
let word = "Γεια".chars().next();             // Option<char>

fn find_index(items: &[&str], target: &str) -> Option<usize> {
    for (i, item) in items.iter().enumerate() {
        if *item == target {
            return Some(i);
        }
    }
    None
}
```

### 6. `if let`: όταν σε νοιάζει μόνο μία περίπτωση
```rust
if let Some(i) = find_index(&names, "Βασίλης") {
    println!("Βρέθηκε στη θέση {i}");
} else {
    println!("Δεν βρέθηκε");
}
```
Συντομία για `match` με ένα σκέλος και `_ => {}`.

### 7. `let else`: «βγάλε την τιμή ή φύγε»
```rust
fn greet_first(names: &[&str]) {
    let Some(first) = names.first() else {
        println!("Κανένα όνομα");
        return;                   // το else ΠΡΕΠΕΙ να βγει: return, break, continue ή panic
    };
    println!("Γεια, {first}!");   // εδώ το first είναι &&str, όχι Option
}
```
Κρατάει τον κώδικα «επίπεδο», σαν τα guard clauses της PHP (`if (!$user) { return; }`). Θα το χρησιμοποιείς συνέχεια με είσοδο χρήστη:
```rust
let Ok(qty) = input.trim().parse::<u32>() else {
    println!("⚠️ Δώσε θετικό ακέραιο");
    continue;                     // μέσα σε loop
};
```

### 8. `while let`
```rust
let mut stack = vec![1, 2, 3];
while let Some(top) = stack.pop() {   // το pop επιστρέφει Option
    println!("{top}");                // 3, 2, 1
}
```

## Άσκηση (40')
1. Από τη ρίζα: `cargo new week02/day05/exercise --name w02d05`.
2. Γράψε το `enum Shape` με τη μέθοδο `area`. Φτιάξε ένα array με ένα σχήμα από κάθε είδος και τύπωσε το εμβαδόν του καθενός με 2 δεκαδικά.
3. Πρόσθεσε νέα παραλλαγή `Square(f64)` και τρέξε `cargo check`. Δες το E0004 και κάλυψε την περίπτωση.
4. Φτιάξε `enum TrafficLight { Red, Yellow, Green }` με `fn duration_secs(&self) -> u32` και `fn next(&self) -> TrafficLight`. Τύπωσε έναν πλήρη κύκλο.
5. Γράψε `fn find_index` της θεωρίας και χρησιμοποίησέ τη με `match`, με `if let` και με `unwrap_or`.
6. Γράψε `fn parse_qty(input: &str) -> Option<u32>` που επιστρέφει `None` για κενό ή μη αριθμό. Χρησιμοποίησε `let else` μέσα της.
7. Φτιάξε `enum Command { Add(String), Remove(u32), List, Quit }` και `fn parse_command(line: &str) -> Option<Command>` που καταλαβαίνει `add γάλα`, `remove 3`, `list`, `quit`. Υπόδειξη: `line.split_once(' ')` επιστρέφει `Option<(&str, &str)>`.
8. Σε `loop`, διάβαζε γραμμές από το τερματικό, κάνε `parse_command` και `match` στο αποτέλεσμα (για `None`: «Άγνωστη εντολή»). Στο `Quit` κάνε `break`.
9. **Bonus:** κράτα ένα `Vec<String>` και κάνε το `Add` να προσθέτει, το `List` να τυπώνει με αρίθμηση και το `Remove(n)` να αφαιρεί με `v.remove(n as usize)`, αφού ελέγξεις ότι `n` είναι μικρότερο από `v.len()`. Είναι η πρόβα για το Σ/Κ.

Τρέξιμο: `cargo run` μέσα στο `week02/day05/exercise`

## Κλείσιμο της μέρας
Τσέκαρε τη μέρα (κουτάκι παρακάτω) και κάνε `git add .`, `git commit -m "Εβδ. 2 – Μέρα 5"`, `git push`.
