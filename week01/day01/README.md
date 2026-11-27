# Εβδ. 1 – Μέρα 1: Εγκατάσταση, `rustup`, `cargo`, το πρώτο πρόγραμμα 🦀

Η Rust είναι γλώσσα **χωρίς garbage collector** και **χωρίς null**, που σε προστατεύει από ολόκληρες κατηγορίες bugs (use-after-free, data races) **την ώρα του compile**. Βγάζει ένα γρήγορο, αυτόνομο εκτελέσιμο, και τρέχει από microcontrollers μέχρι Windows, Android και iOS. Σήμερα στήνουμε το περιβάλλον και τρέχουμε το πρώτο πρόγραμμα.

**Χρόνος:** Θεωρία 20' · Άσκηση 40'

## Θεωρία (20')

### 1. Τα εργαλεία
| Εργαλείο | Τι κάνει | Αντίστοιχο που ξέρεις |
|---|---|---|
| `rustup` | εγκαθιστά και ενημερώνει τη Rust, προσθέτει targets (π.χ. Android) | `nvm` |
| `rustc` | ο compiler | `tsc` |
| `cargo` | build, run, test, dependencies | `npm` + `composer` |
| crates.io | το registry με τις βιβλιοθήκες (crates) | npmjs / Packagist |

### 2. Εγκατάσταση στα Windows
1. Κατέβασε το **rustup-init.exe** από το [rustup.rs](https://rustup.rs).
2. Αν σου ζητήσει **Visual Studio Build Tools**, άφησέ το να τα εγκαταστήσει (θέλει το *Desktop development with C++*). Η Rust στα Windows χρησιμοποιεί τον linker της Microsoft (target `x86_64-pc-windows-msvc`).
3. Άνοιξε **νέο** τερματικό:
```powershell
rustc --version      # rustc 1.xx.x (...)
cargo --version
rustup update        # ενημέρωση όποτε θες
```
Στο VS Code βάλε το extension **rust-analyzer**: autocomplete, τύποι πάνω από κάθε μεταβλητή, λάθη την ώρα που γράφεις.

### 3. Το πρώτο project
```powershell
cargo new week01/day01/exercise --name w01d01
cd week01/day01/exercise
cargo run
```
```
exercise/
├── Cargo.toml      ← όνομα, έκδοση, edition, dependencies (σαν package.json)
└── src/
    └── main.rs     ← το σημείο εκκίνησης
```
```toml
[package]
name = "w01d01"
version = "0.1.0"
edition = "2024"

[dependencies]
```
Το `edition = "2024"` είναι η τρέχουσα «έκδοση» της γλώσσας (θέλει Rust 1.85+). Οι editions αλλάζουν μικρές λεπτομέρειες χωρίς να σπάνε τον παλιό κώδικα.

💡 Στο repo υπάρχει το `.cargo/config.toml` που βάζει **όλα** τα builds σε έναν κοινό φάκελο `target/` στη ρίζα. Έτσι ένα crate όπως το `tokio` γίνεται compile μία φορά και όχι σε κάθε μέρα.

### 4. `main.rs`
```rust
fn main() {
    println!("Γεια σου, κόσμε!");
}
```
- `fn main()` είναι το σημείο εκκίνησης.
- Το `println!` έχει **θαυμαστικό** γιατί είναι **macro**, όχι function. Τα macros γράφουν κώδικα την ώρα του compile (π.χ. ελέγχουν ότι τα `{}` ταιριάζουν με τα ορίσματα).
- Κάθε εντολή τελειώνει με `;`.

### 5. Formatting με `{}`
```rust
let name = "Νίκος";
let year = 2026;
println!("Γεια, {name}! Είναι {year}.");       // μεταβλητές μέσα στο string
println!("{} + {} = {}", 2, 3, 2 + 3);           // με τη σειρά
println!("{:?}", (1, "δύο"));                    // Debug μορφή: (1, "δύο")
println!("{:.2}", 3.14159);                      // 3.14
println!("[{:>6}]", "ok");                       // [    ok] (στοίχιση δεξιά)
eprintln!("Αυτό πάει στο stderr");
```

### 6. Οι εντολές του `cargo` που θα τρέχεις κάθε μέρα
| Εντολή | Τι κάνει |
|---|---|
| `cargo run` | compile + εκτέλεση (debug) |
| `cargo check` | μόνο έλεγχος, **πολύ** γρηγορότερο από build |
| `cargo build --release` | βελτιστοποιημένο εκτελέσιμο στο `target/release/` |
| `cargo fmt` | μορφοποίηση κώδικα |
| `cargo clippy` | linter με εκατοντάδες συμβουλές |
| `cargo add serde` | προσθήκη dependency (παίρνει την τελευταία έκδοση) |

### 7. Ο compiler είναι ο δάσκαλός σου
Τα μηνύματα λάθους της Rust είναι από τα καλύτερα σε οποιαδήποτε γλώσσα: δείχνουν **πού**, **γιατί** και συχνά **πώς** να το διορθώσεις.
```
error[E0384]: cannot assign twice to immutable variable `x`
  |
2 |     let x = 5;
  |         - first assignment to `x`
3 |     x = 6;
  |     ^^^^^ cannot assign twice to immutable variable
help: consider making this binding mutable: `mut x`
```
✅ **Καλή πρακτική:** διάβαζε **ολόκληρο** το μήνυμα, μαζί με το `help:`. Για εξήγηση με παραδείγματα: `rustc --explain E0384`.

## Άσκηση (40')
1. Εγκατάστησε Rust και rust-analyzer. Τρέξε `rustc --version` και `cargo --version`.
2. Από τη ρίζα του repo: `cargo new week01/day01/exercise --name w01d01`.
3. Στο `main.rs` τύπωσε μια «κάρτα» με το όνομά σου, την πόλη σου και τη χρονιά, στοιχισμένη με `{:<12}` (π.χ. `Όνομα:      Νίκος`).
4. Τύπωσε `(10, 3.5, "Rust")` με `{:?}` και το `22.0 / 7.0` με 4 δεκαδικά.
5. Γράψε `let x = 5;` και μετά `x = 6;`. Τρέξε `cargo check`, διάβασε το λάθος, τρέξε `rustc --explain E0384` και διόρθωσέ το όπως προτείνει.
6. Τρέξε `cargo build --release` και βρες το `.exe` στον φάκελο `target/release/` της ρίζας. Τρέξ' το απευθείας από το τερματικό. Δες το μέγεθός του.
7. Τρέξε `cargo fmt` και `cargo clippy`. Χάλασε επίτηδες τις εσοχές και ξανατρέξε `cargo fmt`.
8. **Bonus:** τρέξε `rustup target list --installed`. Θα δεις μόνο το `x86_64-pc-windows-msvc`. Στην εβδομάδα 9 θα προσθέσουμε τα targets για Android και iOS.

Τρέξιμο: `cargo run` μέσα στο `week01/day01/exercise`

## Κλείσιμο της μέρας
Τσέκαρε τη μέρα (κουτάκι παρακάτω) και κάνε `git add .`, `git commit -m "Εβδ. 1 – Μέρα 1"`, `git push`.
