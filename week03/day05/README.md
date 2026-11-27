# Εβδ. 3 – Μέρα 5: Generics και trait bounds, `impl Trait`, `dyn Trait` 🧬

Θες μια function που δουλεύει για **κάθε** τύπο που «ξέρει» να κάνει κάτι. Η Rust σου δίνει δύο δρόμους: generics (ο compiler φτιάχνει ειδική έκδοση για κάθε τύπο, μηδενικό κόστος) και `dyn Trait` (μία έκδοση, επιλογή την ώρα της εκτέλεσης). Σήμερα μαθαίνεις και τους δύο και πότε διαλέγεις τον καθένα.

**Χρόνος:** Θεωρία 20' · Άσκηση 40'

## Θεωρία (20')

### 1. Generics σε functions
```rust
fn largest<T: PartialOrd + Copy>(items: &[T]) -> T {
    let mut max = items[0];
    for &x in items {
        if x > max {
            max = x;
        }
    }
    max
}

println!("{}", largest(&[3, 9, 2]));        // 9
println!("{}", largest(&[1.5, 0.2]));       // 1.5
println!("{}", largest(&['α', 'ω', 'μ']));  // ω
```
Το `<T: PartialOrd + Copy>` λέει: «για κάθε τύπο `T` που συγκρίνεται και αντιγράφεται». Αυτό είναι **trait bound**. Χωρίς το `PartialOrd` το `x > max` δεν κάνει compile: ο compiler δεν ξέρει ότι ένα τυχαίο `T` συγκρίνεται.

Σαν τα generics της TypeScript (`function f<T extends Comparable>(x: T)`), με τη διαφορά ότι στη Rust ο έλεγχος είναι αυστηρός και ο κώδικας γίνεται compile ξεχωριστά για κάθε τύπο.

### 2. `where` για πολλά bounds
```rust
use std::fmt::Display;

fn show_all<T>(items: &[T]) -> String
where
    T: Display + Clone,
{
    let mut out = String::new();
    for x in items {
        out.push_str(&format!("[{x}] "));
    }
    out
}
```
Ίδιο νόημα με το `<T: Display + Clone>`, πιο ευανάγνωστο όταν τα bounds μεγαλώνουν.

### 3. Generics σε structs και `impl`
```rust
#[derive(Debug)]
struct Stack<T> {
    items: Vec<T>,
}

impl<T> Stack<T> {
    fn new() -> Self { Stack { items: Vec::new() } }
    fn push(&mut self, x: T) { self.items.push(x); }
    fn pop(&mut self) -> Option<T> { self.items.pop() }
    fn peek(&self) -> Option<&T> { self.items.last() }
}

let mut s: Stack<&str> = Stack::new();
s.push("α");
s.push("β");
println!("{:?}", s.pop());   // Some("β")
```
Τα `Vec<T>`, `Option<T>`, `Result<T, E>`, `HashMap<K, V>` είναι όλα generics. Τα χρησιμοποιείς από την πρώτη μέρα.

### 4. `impl Trait`: η σύντομη γραφή
```rust
fn print_area(shape: &impl Shape) {           // = fn print_area<S: Shape>(shape: &S)
    println!("{:.2}", shape.area());
}

fn make_shape() -> impl Shape {               // «επιστρέφω κάτι που είναι Shape»
    Circle { r: 1.0 }
}
```
- Σε **όρισμα**: απλή γραφή για generic.
- Σε **επιστροφή**: κρύβεις τον ακριβή τύπο. Πολύ χρήσιμο για iterators και closures (εβδ. 4), που έχουν τύπους χωρίς όνομα.

⚠️ Με `-> impl Shape` επιστρέφεις **έναν** συγκεκριμένο τύπο. Αυτό δεν κάνει compile:
```rust
fn pick(round: bool) -> impl Shape {
    if round { Circle { r: 1.0 } } else { Rect { w: 1.0, h: 2.0 } }   // ❌ διαφορετικοί τύποι
}
```

### 5. `dyn Trait`: διαφορετικοί τύποι μαζί
Θες ένα `Vec` με κύκλους **και** ορθογώνια; Τα generics δεν βοηθούν: ένα `Vec<T>` έχει έναν τύπο. Χρειάζεσαι **trait object**:
```rust
let shapes: Vec<Box<dyn Shape>> = vec![
    Box::new(Circle { r: 1.0 }),
    Box::new(Rect { w: 2.0, h: 3.0 }),
];

let mut total = 0.0;
for s in &shapes {
    println!("{}", s.describe());
    total += s.area();
}

fn pick(round: bool) -> Box<dyn Shape> {          // τώρα κάνει compile
    if round { Box::new(Circle { r: 1.0 }) } else { Box::new(Rect { w: 1.0, h: 2.0 }) }
}
```
Το `dyn Shape` έχει άγνωστο μέγεθος (κύκλος και ορθογώνιο πιάνουν διαφορετική μνήμη), γι' αυτό ζει πίσω από δείκτη: `Box<dyn Shape>` ή `&dyn Shape`. Η κλήση μεθόδου γίνεται μέσω πίνακα δεικτών (vtable), όπως οι κλήσεις σε interface στην PHP ή τη Java.

Τώρα καταλαβαίνεις και το `Box<dyn Error>` της Μέρας 1: «οποιοσδήποτε τύπος λάθους, σε κουτί».

### 6. Generics ή `dyn`;
| | Generics / `impl Trait` | `dyn Trait` |
|---|---|---|
| Πότε αποφασίζεται ο τύπος | compile time | runtime |
| Ταχύτητα | μέγιστη (inline) | μια έμμεση κλήση |
| Μέγεθος binary | μεγαλύτερο (μία έκδοση ανά τύπο) | μικρότερο |
| Ανάμεικτοι τύποι σε μία λίστα | ❌ | ✅ |
| Plugins, handlers που προστίθενται δυναμικά | δύσκολο | ✅ |

✅ **Καλή πρακτική:** ξεκίνα με generics / `impl Trait`. Πήγαινε σε `dyn` όταν χρειάζεσαι ανάμεικτη συλλογή ή όταν τα generics «μολύνουν» κάθε υπογραφή του κώδικα.

💡 Δεν γίνεται κάθε trait `dyn`. Π.χ. ένα trait με generic method ή με μέθοδο που επιστρέφει `Self` δεν είναι «dyn compatible». Αν το συναντήσεις, ο compiler σου λέει ακριβώς ποια μέθοδος φταίει.

## Άσκηση (40')
1. `cargo new week03/day05/exercise --name w03d05`. Αντέγραψε το `trait Shape` και τα shapes από χθες.
2. Γράψε τη `largest<T: PartialOrd + Copy>` και δοκίμασέ τη με `i32`, `f64`, `char`. Δοκίμασε να βγάλεις το `Copy` και διάβασε το λάθος.
3. Γράψε τη `Stack<T>` με `new`, `push`, `pop`, `peek`, `len`, `is_empty`. Χρησιμοποίησέ τη με `i32` και με `String`.
4. Γράψε `fn total_area(shapes: &[Box<dyn Shape>]) -> f64` και φτιάξε ένα `Vec<Box<dyn Shape>>` με τρία διαφορετικά shapes.
5. Γράψε `fn print_area(shape: &impl Shape)` και κάλεσέ τη με έναν κύκλο. Μετά δοκίμασε να της δώσεις ένα στοιχείο του `Vec<Box<dyn Shape>>`: δεν κάνει compile, γιατί το `impl Shape` θέλει τύπο με γνωστό μέγεθος (`Sized`). Γράψε `fn print_area_dyn(shape: &dyn Shape)`: αυτή δέχεται και τον κύκλο (`&c`) και το στοιχείο της λίστας (`s`, το `&Box<dyn Shape>` γίνεται αυτόματα `&dyn Shape`).
6. Γράψε `fn biggest(shapes: &[Box<dyn Shape>]) -> Option<&dyn Shape>` που βρίσκει το μεγαλύτερο εμβαδόν με ένα `for` (`Some(s.as_ref())` για να πάρεις `&dyn Shape` από το `Box`).
7. Γράψε `fn make_unit_circle() -> impl Shape` και τύπωσε το `describe()` του.
8. **Bonus:** γράψε `struct Pair<T> { a: T, b: T }` με `impl<T: PartialOrd + std::fmt::Display> Pair<T> { fn show_max(&self) }`. Η μέθοδος υπάρχει μόνο για τύπους που ικανοποιούν τα bounds: δοκίμασε να την καλέσεις σε `Pair<Vec<i32>>`.

Τρέξιμο: `cargo run` μέσα στο `week03/day05/exercise`

## Κλείσιμο της μέρας
Τσέκαρε τη μέρα (κουτάκι παρακάτω) και κάνε `git add .`, `git commit -m "Εβδ. 3 – Μέρα 5"`, `git push`.
