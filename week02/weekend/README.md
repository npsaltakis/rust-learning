# Εβδ. 2 – Σαββατοκύριακο: Αποθήκη προϊόντων (inventory) στο τερματικό 📦

Ένα μικρό σύστημα αποθήκης με μενού: προσθέτεις, βλέπεις, ψάχνεις και αφαιρείς προϊόντα, και βλέπεις τη συνολική αξία. Εδώ τα structs, τα enums, το `Option` και ο borrow checker δουλεύουν **μαζί** για πρώτη φορά.

**Χρόνος:** 1 ώρα.

## Τι φτιάχνεις
```
=== Αποθήκη ===
1) Προσθήκη   2) Λίστα   3) Αναζήτηση   4) Αφαίρεση   5) Συνολική αξία   0) Έξοδος
Επιλογή: 2
 ID  Όνομα                Κατηγορία        Τιμή   Ποσ.
  1  Ποντίκι USB          Ηλεκτρονικά     12.90     15
  2  Καφές 250g           Τρόφιμα          4.50     40
  3  The Rust Book        Βιβλία          39.00      3

Επιλογή: 3
ID: 7
⚠️ Δεν υπάρχει προϊόν με ID 7.
```

## Στήσιμο
```powershell
cargo new week02/weekend/exercise --name w02weekend
cd week02/weekend/exercise
```

## `Vec` σε ένα λεπτό
Το `Vec<T>` είναι λίστα που μεγαλώνει (αναλυτικά στην εβδ. 3). Σήμερα χρειάζεσαι μόνο αυτά:
```rust
let mut v: Vec<u32> = Vec::new();
v.push(10);                          // προσθήκη στο τέλος
println!("{} {}", v.len(), v.is_empty());
for x in &v { println!("{x}"); }     // διάβασμα (borrow, το v μένει δικό σου)
let removed = v.remove(0);           // αφαιρεί και επιστρέφει το στοιχείο στη θέση 0
```

## Βήματα

### 1. Τα δεδομένα
```rust
#[derive(Debug, Clone, Copy, PartialEq)]
enum Category {
    Electronics,
    Food,
    Books,
    Other,
}

impl Category {
    fn label(&self) -> &str {
        match self {
            Category::Electronics => "Ηλεκτρονικά",
            Category::Food => "Τρόφιμα",
            Category::Books => "Βιβλία",
            Category::Other => "Λοιπά",
        }
    }

    fn from_choice(input: &str) -> Option<Category> {
        match input {
            "1" => Some(Category::Electronics),
            "2" => Some(Category::Food),
            "3" => Some(Category::Books),
            "4" => Some(Category::Other),
            _ => None,
        }
    }
}

#[derive(Debug)]
struct Product {
    id: u32,
    name: String,
    category: Category,
    price: f64,
    quantity: u32,
}

impl Product {
    fn value(&self) -> f64 {
        self.price * self.quantity as f64   // το `as` δένει πιο δυνατά από το `*`
    }
}
```
⚠️ Για αληθινά χρήματα θα κρατούσες ακέραια λεπτά (`u64`), όπως είπαμε στην εβδ. 1. Εδώ το `f64` κρατάει το παράδειγμα απλό.

### 2. Η αποθήκη
```rust
struct Inventory {
    products: Vec<Product>,
    next_id: u32,
}

impl Inventory {
    fn new() -> Self {
        Self { products: Vec::new(), next_id: 1 }
    }

    fn add(&mut self, name: String, category: Category, price: f64, quantity: u32) -> u32 {
        let id = self.next_id;
        self.products.push(Product { id, name, category, price, quantity });
        self.next_id += 1;
        id
    }

    fn find(&self, id: u32) -> Option<&Product> {
        for p in &self.products {
            if p.id == id {
                return Some(p);
            }
        }
        None
    }
}
```
Το `find` επιστρέφει `Option<&Product>`: ένα **δανεικό** προϊόν που ζει όσο ζει και το `Inventory`. Αν δοκιμάσεις να κάνεις `inventory.add(...)` όσο κρατάς αυτό το reference, ο borrow checker θα σε σταματήσει (θυμήσου το `v.push` της Μέρας 2).

Γράψε μόνος σου:
- `fn remove(&mut self, id: u32) -> Option<Product>`: βρες τη θέση με `for (i, p) in self.products.iter().enumerate()`, κράτα τη σε `let mut index = None;`, και μετά `let Some(i) = index else { return None; };` και `Some(self.products.remove(i))`.
- `fn total_value(&self) -> f64`: άθροισμα των `value()`.
- `fn list(&self)`: τυπώνει τον πίνακα· για άδεια αποθήκη τυπώνει «Η αποθήκη είναι άδεια».

Για τον πίνακα: `println!("{:>3}  {:<20} {:<12} {:>8.2} {:>6}", p.id, p.name, p.category.label(), p.price, p.quantity);`. Το πλάτος (`{:<20}`) μετράει χαρακτήρες, όχι bytes, οπότε τα ελληνικά στοιχίζονται σωστά.

### 3. Είσοδος
Πάρε το `read_input(prompt: &str) -> String` από το Σ/Κ της εβδ. 1. Για αριθμούς, αυτή τη φορά επέστρεψε `Option`, ώστε ο καλών να αποφασίζει τι θα κάνει:
```rust
fn read_u32(prompt: &str) -> Option<u32> {
    let input = read_input(prompt);
    match input.parse::<u32>() {
        Ok(n) => Some(n),
        Err(_) => None,
    }
}
```
Γράψε αντίστοιχα το `read_f64`.

### 4. Το μενού
```rust
fn main() {
    let mut inventory = Inventory::new();
    inventory.add(String::from("Ποντίκι USB"), Category::Electronics, 12.90, 15);
    inventory.add(String::from("Καφές 250g"), Category::Food, 4.50, 40);

    loop {
        println!("\n1) Προσθήκη   2) Λίστα   3) Αναζήτηση   4) Αφαίρεση   5) Συνολική αξία   0) Έξοδος");
        match read_input("Επιλογή: ").as_str() {
            "2" => inventory.list(),
            "3" => {
                let Some(id) = read_u32("ID: ") else {
                    println!("⚠️ Το ID είναι θετικός ακέραιος.");
                    continue;
                };
                match inventory.find(id) {
                    Some(p) => println!("{} ({}): {:.2} €", p.name, p.category.label(), p.value()),
                    None => println!("⚠️ Δεν υπάρχει προϊόν με ID {id}."),
                }
            }
            "0" => break,
            _ => println!("⚠️ Άγνωστη επιλογή."),
        }
    }
}
```
Συμπλήρωσε τα `"1"` (ρωτάει όνομα, κατηγορία 1–4, τιμή, ποσότητα· άκυρη τιμή → μήνυμα και `continue`), `"4"` και `"5"`.

## Κριτήρια επιτυχίας
- [ ] `struct Product`, `enum Category` και `struct Inventory` με τις μεθόδους σε `impl`
- [ ] Η λίστα δείχνει στοιχισμένο πίνακα, με ελληνικά ονόματα κατηγοριών
- [ ] Το `find` επιστρέφει `Option<&Product>` και το `remove` επιστρέφει `Option<Product>`
- [ ] Μετά την αφαίρεση τυπώνεται «Αφαιρέθηκε: <όνομα>» (χρησιμοποιείς το `Product` που επέστρεψε το `remove`)
- [ ] Γράμματα αντί για αριθμό, άγνωστη κατηγορία, ανύπαρκτο ID → φιλικό μήνυμα, **κανένα** panic
- [ ] Πουθενά `.unwrap()` ή `.clone()` χωρίς λόγο
- [ ] `cargo clippy` χωρίς warnings. Αν σου προτείνει `.ok()` αντί για το `match` στο `read_u32` ή `iter().find(...)` αντί για το `for` στο `find`, είναι συντομεύσεις των εβδ. 3–4: δοκίμασέ τες, ο compiler θα σε βοηθήσει

## Bonus
- Επιλογή «Αλλαγή ποσότητας»: `fn find_mut(&mut self, id: u32) -> Option<&mut Product>` (ίδιο με το `find`, με `&mut self.products`) και `p.quantity = ...`.
- Συνολική αξία **ανά κατηγορία**: μια function `fn value_of(&self, category: Category) -> f64` και ένα `for` πάνω σε array με τις 4 κατηγορίες.
- Αναζήτηση με κομμάτι ονόματος (χωρίς διάκριση πεζών/κεφαλαίων): `p.name.to_lowercase().contains(&query.to_lowercase())`, τυπώνοντας όλα τα αποτελέσματα.
- Προειδοποίηση «⚠️ χαμηλό απόθεμα» στη λίστα για ποσότητα κάτω από 5.

💡 Την εβδ. 4 θα γράψεις το `find` σε μία γραμμή με iterators (`self.products.iter().find(|p| p.id == id)`). Το να το έχεις γράψει πρώτα με το χέρι σε βοηθάει να καταλάβεις τι κάνει.

## Κλείσιμο της εβδομάδας
Τσέκαρε το Σ/Κ και κάνε `git add .`, `git commit -m "Εβδ. 2 – Σ/Κ"`, `git push`. Μετά λύσε το 📝 κουίζ της εβδομάδας: αν περάσεις τις ερωτήσεις για ownership και borrowing, είσαι έτοιμος για την εβδ. 3.
