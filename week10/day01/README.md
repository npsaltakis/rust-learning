# Εβδ. 10 – Μέρα 1: Η ιδέα: UI native, λογική σε Rust. FFI και UniFFI 🌉

Την εβδομάδα 9 βάλαμε ολόκληρη την app (με UI σε WebView) στο κινητό. Υπάρχει και ο άλλος δρόμος, που ακολουθούν εταιρείες όπως η Mozilla και η 1Password: **UI 100% native** (Jetpack Compose, SwiftUI) και **η λογική μία φορά, σε Rust**. Σήμερα καταλαβαίνουμε τη γέφυρα ανάμεσά τους: το FFI.

**Χρόνος:** Θεωρία 20' · Άσκηση 40'

## Θεωρία (20')

### 1. Τρεις αρχιτεκτονικές για κινητό
| | Tauri (εβδ. 9) | Native UI + Rust core (εβδ. 10) | Dioxus (εβδ. 11) |
|---|---|---|---|
| UI | HTML/CSS/React σε WebView | Kotlin/Compose και Swift/SwiftUI | Rust (`rsx!`) |
| Λογική | Rust | Rust | Rust |
| Look & feel | «web» | 100% native | «web»/custom |
| Κόστος | ένα UI | **δύο** UIs | ένα UI |
| Πότε | εσωτερικές apps, MVP | apps όπου μετράει η εμπειρία, ομάδες με mobile devs | all-in Rust ομάδες |

Η ιδέα θυμίζει backend: το `movies-core` είναι το «API», οι apps Android/iOS είναι «clients». Μόνο που δεν μιλάνε με HTTP, αλλά με **κλήσεις συναρτήσεων μέσα στην ίδια διεργασία**.

### 2. Τι είναι το FFI
**FFI** (Foreign Function Interface) = μια γλώσσα καλεί συναρτήσεις μιας άλλης. Η κοινή «γλώσσα» όλων είναι το **C ABI**: πώς περνάνε ορίσματα, ποιος καθαρίζει τη μνήμη, πώς λέγονται τα σύμβολα. Η Rust μπορεί να βγάλει συναρτήσεις με C ABI:
```rust
// Cargo.toml: [lib] crate-type = ["cdylib"]
#[unsafe(no_mangle)]
pub extern "C" fn add(a: i32, b: i32) -> i32 {
    a + b
}
```
- `extern "C"`: χρησιμοποίησε το C ABI.
- `#[unsafe(no_mangle)]`: κράτα το όνομα `add` όπως είναι (χωρίς «mangling»). Στην edition 2024 είναι **unsafe attribute**: αν δύο βιβλιοθήκες εξάγουν το ίδιο όνομα, χαλάει το link.
- `cdylib`: βγάλε shared library (`.dll` στα Windows, `.so` σε Android/Linux, `.dylib` σε macOS).

PHP αναλογία: το `FFI::cdef(...)` της PHP 7.4+ φορτώνει ακριβώς τέτοιες βιβλιοθήκες.

### 3. Το δύσκολο κομμάτι: strings, structs, errors
Με αριθμούς είναι εύκολο. Με ένα `String` όμως:
```rust
use std::ffi::{CStr, CString, c_char};

#[unsafe(no_mangle)]
pub extern "C" fn greet(name: *const c_char) -> *mut c_char {
    let name = unsafe { CStr::from_ptr(name) }.to_string_lossy();
    CString::new(format!("Γεια, {name}!")).unwrap().into_raw()
}

// Η μνήμη ανήκει στη Rust: ο καλών ΠΡΕΠΕΙ να την επιστρέψει εδώ.
#[unsafe(no_mangle)]
pub extern "C" fn greet_free(s: *mut c_char) {
    if !s.is_null() {
        unsafe { drop(CString::from_raw(s)) };
    }
}
```
Raw pointers, `unsafe`, χειροκίνητη απελευθέρωση, και από την άλλη πλευρά JNI σε Kotlin και C headers σε Swift. Για ένα `Vec<Movie>` ή ένα `Result<_, MoviesError>` γίνεται εφιάλτης. Ένα λάθος = crash ή memory leak.

### 4. UniFFI: γράφεις Rust, παίρνεις Kotlin και Swift
Το **UniFFI** της Mozilla (το χρησιμοποιεί ο Firefox για Android και iOS) κάνει τη «βρώμικη» δουλειά:
1. Σημειώνεις τη Rust με macros: `#[uniffi::export]`, `#[derive(uniffi::Record)]`...
2. Το UniFFI παράγει τον κώδικα C ABI (scaffolding) στο compile.
3. Το εργαλείο `uniffi-bindgen` διαβάζει τη βιβλιοθήκη και **παράγει** Kotlin (και Swift, Python...) με ωραίους τύπους: `data class Movie`, `suspend fun`, exceptions.
```
movies-core (Rust)  →  movies-ffi (Rust + #[uniffi::export])
                              │ cargo build / cargo ndk
                              ▼
               libmovies_ffi.so / libmovies_ffi.a
                              │ uniffi-bindgen generate
                    ┌─────────┴─────────┐
                    ▼                   ▼
              movies_ffi.kt       movies_ffi.swift
              (Android, JNA)      (iOS)
```

### 5. Γιατί ξεχωριστό crate `movies-ffi`
Δεν βάζουμε το UniFFI μέσα στο `movies-core`:
- το `movies-core` μένει καθαρή Rust βιβλιοθήκη, που τη χρησιμοποιούν και το Tauri και το CLI,
- το `movies-ffi` είναι ένα λεπτό **adapter** («facade»): μετατρέπει τους τύπους του core σε τύπους φιλικούς για FFI,
- αλλάζεις το εσωτερικό του core χωρίς να σπάσεις τις apps.

Αντίστοιχο σε Laravel: το domain δεν ξέρει τίποτα για HTTP. Τα API Resources το «μεταφράζουν» προς τα έξω.

### 6. Το `crate-type` του `movies-ffi`
```toml
[lib]
crate-type = ["cdylib", "staticlib", "lib"]
```
| Τύπος | Αρχείο | Για |
|---|---|---|
| `cdylib` | `libmovies_ffi.so` | Android (φορτώνεται runtime) και για το `uniffi-bindgen --library` |
| `staticlib` | `libmovies_ffi.a` | iOS (μπαίνει μέσα στο εκτελέσιμο) |
| `lib` | `.rlib` | για Rust tests και για το binary `uniffi-bindgen` του ίδιου crate |

## Άσκηση (40')
1. Από τη ρίζα: `cargo new --lib week10/day01/exercise --name w10d01`. Στο `Cargo.toml` πρόσθεσε `[lib]` με `crate-type = ["cdylib", "lib"]`.
2. Γράψε το `add` και το ζεύγος `greet`/`greet_free` της θεωρίας στο `src/lib.rs`.
3. Γράψε ένα `#[test]` που καλεί `add(2, 3)` και ένα που καλεί `greet` με `CString::new("Νίκος")`, διαβάζει το αποτέλεσμα με `CStr::from_ptr` και μετά καλεί `greet_free`. Τρέξε `cargo test`.
4. Τρέξε `cargo build` και βρες το `w10d01.dll` στο `target/debug/` της ρίζας.
5. Σχολίασε την κλήση του `greet_free` στο test. Κάνει compile; Τι πρόβλημα θα είχες αν το καλούσες 1.000.000 φορές; Γράψε την απάντηση σε σχόλιο.
6. Τώρα το πραγματικό crate: `cargo new --lib projects/movies/movies-ffi --name movies-ffi` και έλεγξε ότι μπήκε στα `members` του `projects/movies/Cargo.toml` (οι νέες εκδόσεις του cargo το προσθέτουν μόνες τους· αλλιώς πρόσθεσέ το εσύ).
7. Στο `projects/movies/movies-ffi`: `cargo add uniffi --features cli` και `cargo add movies-core --path ../movies-core`. Βάλε το `[lib]` της ενότητας 6.
8. Στο `src/lib.rs` γράψε:
```rust
uniffi::setup_scaffolding!();

#[uniffi::export]
pub fn ffi_version() -> String {
    env!("CARGO_PKG_VERSION").to_string()
}
```
και τρέξε `cargo build -p movies-ffi` από το `projects/movies`.
9. **Bonus:** στο exercise φόρτωσε το `.dll` από PHP με `FFI::cdef("int add(int a, int b);", "path/to/w10d01.dll")` και κάλεσε `add(2, 3)` (θέλει `ffi.enable=true` στο `php.ini` του WAMP).

Τρέξιμο: `cargo test` μέσα στο `week10/day01/exercise`

## Κλείσιμο της μέρας
Τσέκαρε τη μέρα (κουτάκι παρακάτω) και κάνε `git add .`, `git commit -m "Εβδ. 10 – Μέρα 1"`, `git push`.
