# Εβδ. 2 – Μέρα 4: Structs, `impl`, methods, associated functions 🏗️

Η Rust δεν έχει κλάσεις. Έχει **structs** για τα δεδομένα και **`impl`** blocks για τη συμπεριφορά. Αν έχεις γράψει `final class` με constructor promotion στην PHP, θα νιώσεις σαν στο σπίτι σου, μόνο χωρίς κληρονομικότητα.

**Χρόνος:** Θεωρία 20' · Άσκηση 40'

## Θεωρία (20')

### 1. Ορισμός και δημιουργία
```rust
#[derive(Debug)]
struct User {
    name: String,
    email: String,
    active: bool,
    logins: u64,
}

fn main() {
    let mut user = User {
        name: String::from("Ελένη"),
        email: String::from("eleni@example.com"),
        active: true,
        logins: 1,
    };
    user.logins += 1;
    println!("{} <{}>: {} συνδέσεις", user.name, user.email, user.logins);
}
```
- Όλα τα πεδία **πρέπει** να πάρουν τιμή· δεν υπάρχει `null` ούτε default από μόνο του.
- Το `mut` αφορά **όλο** το instance· δεν γίνεται να είναι «mut» μόνο ένα πεδίο.
- Ονόματα: struct σε `PascalCase`, πεδία σε `snake_case`.

⚠️ Το `println!("{user.name}")` **δεν** δουλεύει: μέσα στα `{}` μπαίνει μόνο σκέτο όνομα μεταβλητής. Γράφεις `println!("{}", user.name)`.

### 2. Συντομεύσεις
```rust
fn build_user(name: String, email: String) -> User {
    User { name, email, active: true, logins: 0 }   // field init shorthand
}

let u2 = User {
    email: String::from("other@example.com"),
    ..user                                          // struct update: τα υπόλοιπα από το user
};
// println!("{}", user.name);   ❌ το user.name ΜΕΤΑΚΙΝΗΘΗΚΕ στο u2 (String, όχι Copy)
println!("{}", user.active);    // ✅ το bool είναι Copy
```
Το `..user` μοιάζει με το spread `{ ...user }` της JS, αλλά ακολουθεί το ownership: τα πεδία με heap γίνονται **move**.

### 3. Tuple structs και unit structs
```rust
struct Point(i32, i32);         // πεδία χωρίς όνομα
struct Meters(f64);             // «newtype»: ένας τύπος-περιτύλιγμα
struct Marker;                  // χωρίς πεδία (χρήσιμο με traits, εβδ. 3)

let p = Point(3, 4);
let d = Meters(42.0);
println!("{} {} {}", p.0, p.1, d.0);
```
💡 Το newtype σε προστατεύει από μπερδέματα: μια function `fn run(distance: Meters)` δεν δέχεται κατά λάθος δευτερόλεπτα ως `f64`.

### 4. `#[derive(Debug)]` και `dbg!`
```rust
let r = Rectangle { width: 30, height: 50 };
println!("{r:?}");      // Rectangle { width: 30, height: 50 }
println!("{r:#?}");     // σε πολλές γραμμές, σαν το print_r της PHP
dbg!(&r);               // στο stderr, με αρχείο και γραμμή: το var_dump της Rust
```
Χωρίς το `#[derive(Debug)]` το `{:?}` δεν κάνει compile. Το `derive` γράφει τον κώδικα για σένα (θα δούμε πώς στην εβδ. 3, στα traits).

### 5. `impl`: methods
```rust
#[derive(Debug)]
struct Rectangle {
    width: u32,
    height: u32,
}

impl Rectangle {
    fn area(&self) -> u32 {                     // διαβάζει
        self.width * self.height
    }

    fn can_hold(&self, other: &Rectangle) -> bool {
        self.width > other.width && self.height > other.height
    }

    fn scale(&mut self, factor: u32) {          // αλλάζει
        self.width *= factor;
        self.height *= factor;
    }

    fn into_tuple(self) -> (u32, u32) {         // καταναλώνει
        (self.width, self.height)
    }
}
```
Το `self` είναι το `$this` της PHP, αλλά δηλώνεις **ρητά** πώς το παίρνεις:

| Πρώτη παράμετρος | Σημαίνει | Μετά την κλήση |
|---|---|---|
| `&self` | δανείζομαι για διάβασμα | το instance μένει ίδιο |
| `&mut self` | δανείζομαι για αλλαγή | το instance άλλαξε (πρέπει να είναι `let mut`) |
| `self` | παίρνω την ιδιοκτησία | το instance δεν υπάρχει πια |

```rust
let mut r = Rectangle { width: 10, height: 5 };
println!("{}", r.area());        // ο compiler βάζει μόνος του το & (auto-ref)
r.scale(2);                      // ...και το &mut
let (w, h) = r.into_tuple();     // move: το r δεν χρησιμοποιείται μετά
println!("{w}x{h}");
```

### 6. Associated functions: χωρίς `self`
```rust
impl Rectangle {
    fn new(width: u32, height: u32) -> Self {   // Self = Rectangle
        Self { width, height }
    }

    fn square(size: u32) -> Self {
        Self { width: size, height: size }
    }
}

let r = Rectangle::new(30, 50);   // καλείται με ::, σαν static method
let sq = Rectangle::square(10);
```
Η Rust **δεν** έχει constructors. Το `new` είναι απλώς σύμβαση ονομασίας. Το `String::from(...)` που ήδη χρησιμοποιείς είναι επίσης associated function.

### 7. Σύγκριση με PHP
```php
final class Rectangle {
    public function __construct(public int $width, public int $height) {}
    public static function square(int $size): self { return new self($size, $size); }
    public function area(): int { return $this->width * $this->height; }
}
```
| PHP | Rust |
|---|---|
| `class` (δεδομένα + μέθοδοι μαζί) | `struct` + ένα ή περισσότερα `impl` |
| `new Rectangle(30, 50)` | `Rectangle::new(30, 50)` |
| `Rectangle::square(10)` | `Rectangle::square(10)` |
| `$r->area()` | `r.area()` |
| `extends` | δεν υπάρχει· traits και σύνθεση (εβδ. 3) |
| `private` / `public` | `pub` σε modules (εβδ. 3)· μέσα στο ίδιο αρχείο όλα είναι ορατά |

## Άσκηση (40')
1. Από τη ρίζα: `cargo new week02/day04/exercise --name w02d04`.
2. Γράψε το `Rectangle` με `new`, `square`, `area`, `perimeter`, `can_hold`, `scale`. Τύπωσε με `{:#?}` και δοκίμασε το `dbg!`.
3. Κάλεσε το `into_tuple` και μετά δοκίμασε να χρησιμοποιήσεις ξανά το rectangle. Διάβασε το error (E0382).
4. Φτιάξε `struct BankAccount { owner: String, balance_cents: i64 }` με `fn new(owner: &str) -> Self` (μηδενικό υπόλοιπο), `fn deposit(&mut self, cents: i64)` και `fn withdraw(&mut self, cents: i64) -> bool` που αρνείται (επιστρέφει `false`) αν δεν φτάνει το υπόλοιπο.
5. Πρόσθεσε `fn display(&self) -> String` που επιστρέφει π.χ. `Ελένη: 12.50 €`. Υπόδειξη: `format!("{}.{:02} €", c / 100, c % 100)`.
6. Φτιάξε `struct Celsius(f64);` με `fn to_fahrenheit(&self) -> f64` και μια function `fn warn_if_hot(t: Celsius)`. Δοκίμασε να της δώσεις σκέτο `f64` και δες το error.
7. Με το `User` της θεωρίας δοκίμασε το struct update syntax και δες ποια πεδία του αρχικού μπορείς ακόμα να χρησιμοποιήσεις.
8. **Bonus:** φτιάξε `struct Counter { count: u32 }` με `fn tick(&mut self) -> u32` που αυξάνει και επιστρέφει τη νέα τιμή, και `fn reset(self) -> Counter` που επιστρέφει νέο counter από το 0. Γιατί το `reset` παίρνει `self` και όχι `&mut self`; Πότε θα προτιμούσες το καθένα;

Τρέξιμο: `cargo run` μέσα στο `week02/day04/exercise`

## Κλείσιμο της μέρας
Τσέκαρε τη μέρα (κουτάκι παρακάτω) και κάνε `git add .`, `git commit -m "Εβδ. 2 – Μέρα 4"`, `git push`.
