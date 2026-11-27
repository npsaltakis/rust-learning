# Εβδ. 4 – Μέρα 1: Lifetimes χωρίς φόβο ⏳

Τα lifetimes έχουν τη φήμη του πιο δύσκολου κομματιού της Rust. Στην πράξη είναι απλά: είναι **ετικέτες** που λένε στον compiler «αυτή η reference ζει όσο εκείνη». Τις περισσότερες φορές ο compiler τις βάζει μόνος του. Σήμερα μαθαίνεις πότε δεν μπορεί, και τι να γράψεις τότε.

**Χρόνος:** Θεωρία 20' · Άσκηση 40'

## Θεωρία (20')

### 1. Το πρόβλημα: dangling references
```rust
fn main() {
    let r;
    {
        let s = String::from("γεια");
        r = &s;
    }                        // εδώ το `s` καταστρέφεται
    println!("{r}");         // ❌ error[E0597]: `s` does not live long enough
}
```
Σε C αυτό θα διάβαζε σκουπίδια από τη μνήμη. Στην PHP/JS δεν υπάρχει το πρόβλημα γιατί ο garbage collector κρατά το `s` ζωντανό όσο κάποιος το δείχνει. Η Rust δεν έχει GC, οπότε ο **borrow checker** ελέγχει την ώρα του compile ότι καμία reference δεν ζει περισσότερο από αυτό που δείχνει.

Κάθε reference έχει ένα **lifetime**: το κομμάτι του κώδικα όπου είναι έγκυρη. Συνήθως ο compiler το υπολογίζει μόνος του.

### 2. Πότε χρειάζεται να γράψεις lifetime
```rust
fn longest(a: &str, b: &str) -> &str {      // ❌ missing lifetime specifier
    if a.len() > b.len() { a } else { b }
}
```
Ο compiler βλέπει μια reference στην έξοδο και ρωτά: «από ποια είσοδο προέρχεται; από το `a` ή από το `b`;». Δεν κοιτάζει το σώμα της function για να το μαντέψει. Του το λες εσύ:
```rust
fn longest<'a>(a: &'a str, b: &'a str) -> &'a str {
    if a.len() > b.len() { a } else { b }
}
```
Διαβάζεται: «υπάρχει ένα διάστημα `'a` όπου ζουν **και** τα δύο ορίσματα· το αποτέλεσμα ζει μέσα σε αυτό». Το `'a` δεν αλλάζει πόσο ζει κάτι. Απλώς **περιγράφει** μια σχέση, για να μπορεί ο compiler να ελέγξει τον κώδικα που καλεί τη function.
```rust
let s1 = String::from("μακρύ κείμενο");
let result;
{
    let s2 = String::from("μικρό");
    result = longest(&s1, &s2);
}
println!("{result}");    // ❌ το s2 πέθανε, και το result ίσως δείχνει σε αυτό
```

### 3. Οι κανόνες elision: γιατί συνήθως δεν γράφεις τίποτα
Ο compiler συμπληρώνει μόνος του lifetimes με τρεις κανόνες:
1. Κάθε reference-όρισμα παίρνει δικό του lifetime.
2. Αν υπάρχει **ακριβώς ένα** reference-όρισμα, η έξοδος παίρνει το lifetime του.
3. Αν υπάρχει `&self` ή `&mut self`, η έξοδος παίρνει το lifetime του `self`.
```rust
fn first_word(s: &str) -> &str { ... }          // κανόνας 2: ΟΚ χωρίς 'a
impl Task {
    fn title(&self) -> &str { &self.title }     // κανόνας 3: ΟΚ χωρίς 'a
}
```
Γράφεις lifetimes μόνο όταν οι κανόνες δεν φτάνουν, όπως στο `longest` με δύο ορίσματα.

### 4. Structs που κρατούν references
```rust
struct Excerpt<'a> {
    text: &'a str,
}

impl<'a> Excerpt<'a> {
    fn first_sentence(&self) -> &'a str {
        self.text.split('.').next().unwrap_or("")
    }
}

let book = String::from("Ήταν μια φορά. Και μια άλλη.");
let ex = Excerpt { text: &book };
println!("{}", ex.first_sentence());   // Ήταν μια φορά
```
Το `<'a>` λέει: «ένα `Excerpt` δεν μπορεί να ζήσει περισσότερο από το κείμενο που δείχνει». Αν το `book` καταστραφεί πριν από το `ex`, δεν κάνει compile.

### 5. `'static`
Το `'static` σημαίνει «ζει για όλη τη διάρκεια του προγράμματος». Κάθε string literal είναι `&'static str`, γιατί είναι γραμμένο μέσα στο εκτελέσιμο:
```rust
const APP_NAME: &str = "Task tracker";         // &'static str
fn greeting() -> &'static str { "Γεια!" }
```
⚠️ Αν ο compiler προτείνει `'static` για να «σωπάσει» ένα λάθος, σχεδόν πάντα η σωστή λύση είναι άλλη (συνήθως owned τύπος).

### 6. Η πρακτική λύση: owned τύποι
Τα περισσότερα lifetime προβλήματα σε εφαρμογές λύνονται αν το struct **κατέχει** τα δεδομένα του:
| Αντί για | Γράψε | Κόστος |
|---|---|---|
| `struct Task<'a> { title: &'a str }` | `struct Task { title: String }` | μία αντιγραφή |
| `fn get(&self) -> &'a str` | `fn get(&self) -> String` | μία αντιγραφή |

✅ **Καλή πρακτική:** σε structs εφαρμογής (μοντέλα, DTOs, state) χρησιμοποίησε `String`, `Vec<T>` κ.λπ. Κράτα references για functions που απλώς διαβάζουν, και για structs με μικρή ζωή, όπως ένας parser πάνω σε ένα κείμενο. Η αντιγραφή ενός μικρού string κοστίζει ελάχιστα· η ώρα σου όχι.

💡 Το μήνυμα λάθους του compiler συνήθως δείχνει **ακριβώς** πού ζει και πού πεθαίνει κάθε τιμή. Διάβαζέ το σαν διάγραμμα.

## Άσκηση (40')
1. `cargo new week04/day01/exercise --name w04d01`.
2. Γράψε το παράδειγμα της ενότητας 1, δες το λάθος `E0597` και τρέξε `rustc --explain E0597`. Διόρθωσέ το μεταφέροντας το `println!` μέσα στο block.
3. Γράψε τη `longest` χωρίς lifetimes, διάβασε το λάθος, και πρόσθεσε το `'a` όπως προτείνει ο compiler.
4. Γράψε το παράδειγμα με το `s2` στο εσωτερικό block και δες γιατί απορρίπτεται. Μετά φτιάξε μια παραλλαγή όπου το `result` χρησιμοποιείται **μέσα** στο block: τώρα κάνει compile.
5. Γράψε `fn first_word(s: &str) -> &str` χωρίς lifetimes και εξήγησε σε σχόλιο ποιος κανόνας elision εφαρμόζεται.
6. Γράψε `struct Excerpt<'a>` με `first_sentence` και `word_count(&self) -> usize`. Δοκίμασε να επιστρέψεις ένα `Excerpt` από μια function που φτιάχνει το `String` τοπικά. Γιατί δεν γίνεται;
7. Γράψε `struct Parser<'a> { input: &'a str, pos: usize }` με `fn next_word(&mut self) -> Option<&'a str>` που επιστρέφει τις λέξεις μία-μία (ψάξε το επόμενο κενό με `self.input[self.pos..].find(' ')`).
8. Ξαναγράψε το `Excerpt` ως `struct OwnedExcerpt { text: String }`. Τι άλλαξε στη χρήση;
9. **Bonus:** γράψε `fn longest_with<'a, 'b>(a: &'a str, b: &'b str) -> &'a str` που επιστρέφει πάντα το `a`. Γιατί εδώ χρειάζονται δύο διαφορετικά lifetimes για να περάσει το παράδειγμα του βήματος 4;

Τρέξιμο: `cargo run` μέσα στο `week04/day01/exercise`

## Κλείσιμο της μέρας
Τσέκαρε τη μέρα (κουτάκι παρακάτω) και κάνε `git add .`, `git commit -m "Εβδ. 4 – Μέρα 1"`, `git push`.
