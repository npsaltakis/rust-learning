# 📝 Κουίζ · Εβδ. 2: Ownership & borrowing

## Κάνει compile;
```rust
let s1 = String::from("rust");
let s2 = s1;
println!("{s1}");
```
- [ ] Σωστό
- [x] Λάθος
> Το `let s2 = s1;` μεταφέρει την ιδιοκτησία (move) και το `s1` δεν είναι πια έγκυρο (E0382). Λύσεις: `s1.clone()` ή χρήση του `s2`.

## Κάνει compile;
```rust
let a = 5;
let b = a;
println!("{a} {b}");
```
- [x] Σωστό
- [ ] Λάθος
> Το `i32` είναι `Copy`: η ανάθεση αντιγράφει την τιμή αντί να τη μετακινήσει, οπότε και τα δύο μένουν έγκυρα.

## Ποιος από αυτούς τους τύπους ΔΕΝ είναι `Copy`;
- [ ] `(i32, f64)`
- [ ] `char`
- [x] `String`
- [ ] `[u8; 4]`
> Το `String` έχει δεδομένα στο heap· αν αντιγραφόταν σιωπηλά, θα είχαμε δύο owners για το ίδιο buffer. Tuples και arrays είναι `Copy` μόνο αν όλα τα στοιχεία τους είναι.

## Πότε ελευθερώνεται η μνήμη ενός `String` στη Rust;
- [ ] Όταν περάσει ο garbage collector
- [ ] Όταν το reference count γίνει μηδέν, στο runtime
- [x] Όταν ο owner του βγει από το scope, σε σημείο που ξέρει ο compiler
- [ ] Μόνο όταν καλέσεις ρητά `free()`
> Στο τέλος του scope ο compiler εισάγει αυτόματα το `drop`. Δεν υπάρχει GC και ο χρόνος καθαρισμού είναι ντετερμινιστικός.

## Κάνει compile;
```rust
let mut s = String::from("a");
let r1 = &s;
let r2 = &mut s;
println!("{r1} {r2}");
```
- [ ] Σωστό
- [x] Λάθος
> Το `r1` (shared) ζει ακόμα όταν φτιάχνεται το `r2` (mutable), γιατί χρησιμοποιείται στο `println!`. Πολλά `&` ή ένα `&mut`, ποτέ μαζί (E0502).

## Κάνει compile;
```rust
let mut s = String::from("γεια");
let r1 = &s;
println!("{r1}");
let r2 = &mut s;
r2.push('!');
```
- [x] Σωστό
- [ ] Λάθος
> Ο δανεισμός του `r1` τελειώνει στην τελευταία χρήση του, πριν φτιαχτεί το `r2` (non-lexical lifetimes).

## Γιατί δεν κάνει compile η `fn dangle() -> &String { let s = String::from("x"); &s }`;
- [ ] Γιατί λείπει το `return`
- [x] Γιατί το `s` καταστρέφεται στο τέλος της function και το reference θα έδειχνε σε ελευθερωμένη μνήμη
- [ ] Γιατί τα references δεν επιστρέφονται ποτέ από functions
- [ ] Γιατί το `String` δεν είναι `Copy`
> Ο compiler αρνείται dangling references (E0106). Η λύση είναι να επιστρέψεις το ίδιο το `String`, δηλαδή την ιδιοκτησία.

## Ποια υπογραφή δέχεται και `String` και string literal χωρίς καμία αλλαγή στον καλούντα πέρα από ένα `&`;
- [ ] `fn greet(name: String)`
- [ ] `fn greet(name: &String)`
- [x] `fn greet(name: &str)`
- [ ] `fn greet(name: &mut String)`
> Το `&String` μετατρέπεται αυτόματα σε `&str` (deref coercion), και τα literals είναι ήδη `&str`. Γι' αυτό οι παράμετροι κειμένου γράφονται `&str`.

## Τι κάνει το `&s[0..1]` όταν `let s = String::from("Γεια");`;
- [ ] Επιστρέφει `"Γ"`
- [ ] Επιστρέφει `""`
- [x] Panic στο runtime, γιατί το byte 1 είναι στη μέση του «Γ»
- [ ] Δεν κάνει compile
> Τα όρια των slices είναι σε bytes και το «Γ» πιάνει 2. Για ασφαλή εκδοχή χωρίς panic υπάρχει το `s.get(0..1)`, που επιστρέφει `None`.

## Ένα `&str` είναι αντίγραφο του κειμένου στο heap.
- [ ] Σωστό
- [x] Λάθος
> Είναι μόνο pointer + μήκος που δείχνει σε κείμενο κάποιου άλλου (ή μέσα στο εκτελέσιμο, για literals). Δεν δεσμεύεται νέα μνήμη.

## Ποια μέθοδος «καταναλώνει» το instance, ώστε να μην μπορείς να το χρησιμοποιήσεις μετά την κλήση;
- [ ] `fn area(&self) -> u32`
- [ ] `fn scale(&mut self, f: u32)`
- [x] `fn into_tuple(self) -> (u32, u32)`
- [ ] `fn new(w: u32, h: u32) -> Self`
> Το `self` χωρίς `&` παίρνει την ιδιοκτησία. Το `new` δεν έχει καθόλου `self`: είναι associated function και καλείται με `Rectangle::new(...)`.

## Κάνει compile;
```rust
enum Light { Red, Yellow, Green }

fn stop(l: Light) -> bool {
    match l {
        Light::Red => true,
        Light::Yellow => true,
    }
}
```
- [ ] Σωστό
- [x] Λάθος
> Το `match` πρέπει να είναι εξαντλητικό: λείπει το `Light::Green` (E0004). Ο compiler σού λέει ακριβώς ποια περίπτωση ξέχασες.

## Τι τυπώνει;
```rust
let names = ["Άννα", "Βασίλης"];
match names.get(5) {
    Some(n) => println!("{n}"),
    None => println!("κανείς"),
}
```
- [ ] `Άννα`
- [ ] Panic: index out of bounds
- [x] `κανείς`
- [ ] Δεν κάνει compile
> Το `get` επιστρέφει `Option` αντί να κάνει panic όπως το `names[5]`. Εκτός ορίων δίνει `None`.

## Κάνει compile;
```rust
let x: Option<i32> = Some(5);
let y = x + 1;
```
- [ ] Σωστό
- [x] Λάθος
> Το `Option<i32>` δεν είναι `i32`. Πρέπει πρώτα να χειριστείς το `None`, π.χ. με `match`, `if let` ή `x.unwrap_or(0) + 1`. Αυτό αντικαθιστά τα null errors.
