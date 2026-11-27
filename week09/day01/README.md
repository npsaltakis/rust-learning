# Εβδ. 9 – Μέρα 1: Πώς τρέχει η Rust σε κινητό: targets, NDK, Xcode, cross-compilation 📱

Μέχρι τώρα κάθε `cargo build` έβγαζε `.exe` για το δικό σου PC. Ένα κινητό όμως έχει άλλον επεξεργαστή (ARM) και άλλο λειτουργικό. Σήμερα καταλαβαίνουμε **πώς** η ίδια Rust γίνεται `.so` για Android και `.a` για iOS, για να μη μας τρομάξει τίποτα από τα αυριανά βήματα.

**Χρόνος:** Θεωρία 20' · Άσκηση 40'

## Θεωρία (20')

### 1. Target triple: «για ποιον χτίζω;»
Κάθε build έχει ένα **target triple**: `αρχιτεκτονική-κατασκευαστής-σύστημα(-περιβάλλον)`.
```powershell
rustc -vV          # η γραμμή "host:" δείχνει το δικό σου: x86_64-pc-windows-msvc
rustup target list --installed
```
| Target triple | Πού τρέχει | Android ABI |
|---|---|---|
| `x86_64-pc-windows-msvc` | το PC σου | – |
| `aarch64-linux-android` | σχεδόν όλα τα σημερινά κινητά Android | `arm64-v8a` |
| `armv7-linux-androideabi` | παλιά 32-bit κινητά | `armeabi-v7a` |
| `x86_64-linux-android` | emulator σε PC Intel/AMD | `x86_64` |
| `i686-linux-android` | παλιοί 32-bit emulators | `x86` |
| `aarch64-apple-ios` | iPhone / iPad (συσκευή) | – |
| `aarch64-apple-ios-sim` | iOS simulator σε Mac με Apple Silicon | – |
| `x86_64-apple-ios` | iOS simulator σε Mac με Intel | – |

💡 Το Android λέει το ίδιο πράγμα με άλλο όνομα: **ABI**. Θα το δεις στους φακέλους `jniLibs/arm64-v8a/` την εβδομάδα 10.

### 2. Cross-compilation
**Cross-compilation** = χτίζεις στο μηχάνημα Α (host) κώδικα που θα τρέξει στο Β (target). Η Rust το κάνει εύκολα, γιατί ο compiler (LLVM) ξέρει ήδη όλες τις αρχιτεκτονικές. Χρειάζεσαι δύο πράγματα:
1. Την **standard library** για το target: `rustup target add <triple>`.
2. Έναν **linker** (και C compiler, αν κάποιο crate έχει κώδικα C) για το target: αυτό δίνει το **NDK** (Android) ή το **Xcode** (iOS).
```powershell
rustup target add aarch64-linux-android armv7-linux-androideabi i686-linux-android x86_64-linux-android
cargo build --target aarch64-linux-android   # θα αποτύχει στο link χωρίς NDK: αναμενόμενο!
```
Αποτέλεσμα στο `target/aarch64-linux-android/debug/`, ξεχωριστά από το `target/debug/` του PC.

### 3. Το Android NDK και οι linkers
Το **NDK** (Native Development Kit) έχει τον `clang` της Google με έτοιμους «wrappers» ανά target και ανά ελάχιστη έκδοση Android (API level):
```
%LOCALAPPDATA%\Android\Sdk\ndk\<έκδοση>\toolchains\llvm\prebuilt\windows-x86_64\bin\
    aarch64-linux-android24-clang.cmd     ← "Android 7.0+ σε ARM64"
    x86_64-linux-android24-clang.cmd
```
Χειροκίνητα θα έλεγες στο cargo ποιον linker να χρησιμοποιήσει:
```toml
# .cargo/config.toml (ΜΟΝΟ για κατανόηση, δεν χρειάζεται να το γράψεις)
[target.aarch64-linux-android]
linker = "C:/Users/.../ndk/<έκδοση>/toolchains/llvm/prebuilt/windows-x86_64/bin/aarch64-linux-android24-clang.cmd"
```
✅ **Καλή πρακτική:** μην το κάνεις με το χέρι. Το **Tauri CLI** (αυτή την εβδομάδα) και το **`cargo-ndk`** (εβδομάδα 10) βρίσκουν το NDK από τις μεταβλητές περιβάλλοντος και ρυθμίζουν linker, `CC`, `AR` για σένα.

### 4. iOS: Xcode και μόνο σε Mac
Για iOS ο linker, τα SDK και η υπογραφή (code signing) υπάρχουν **μόνο** μέσα στο Xcode, που τρέχει **μόνο σε macOS**. Από Windows δεν γίνεται build για iPhone. Επιλογές αν δεν έχεις Mac:
- διαβάζεις τα μαθήματα iOS για να ξέρεις τη ροή (θα σου χρειαστεί όταν βρεθεί Mac),
- αργότερα χρησιμοποιείς **macOS runner** στο GitHub Actions (το βλέπουμε στην εβδ. 12),
- ή απλώς κάνεις την εναλλακτική άσκηση Android που δίνει κάθε μάθημα iOS.

### 5. Γιατί στην εβδ. 5 επιμέναμε σε `rustls` και `bundled`
| Επιλογή | Τι θα γινόταν αλλιώς |
|---|---|
| `rusqlite` με feature `bundled` | Η SQLite γίνεται compile από C μαζί με το crate. Χωρίς αυτό, ο linker ψάχνει `libsqlite3` του συστήματος, που δεν υπάρχει για Android στο PC σου. |
| `reqwest` με `rustls` | TLS γραμμένο σε Rust. Το `native-tls` θα ήθελε OpenSSL για Android: χρόνια ταλαιπωρία με cross-compile. |

⚠️ Με το `reqwest` 0.13 το `rustls` χρησιμοποιεί ως προεπιλογή crypto provider το `aws-lc-rs`, που έχει κώδικα C. Αν το build για Android σκάσει σε `aws-lc-sys`, εγκατάστησε **CMake** (υπάρχει στο Android Studio → SDK Manager → SDK Tools) ή άλλαξε provider σε `ring` σύμφωνα με τα [docs του reqwest](https://docs.rs/reqwest). Θέλεις `reqwest` 0.13.1 ή νεότερο, που διόρθωσε το build σε Android.

### 6. Πώς «φορτώνεται» η Rust στην app
| Πλατφόρμα | Τι βγάζει η Rust | `crate-type` | Ποιος το φορτώνει |
|---|---|---|---|
| Android | `libapp_lib.so` (shared library) | `cdylib` | η Java/Kotlin με `System.loadLibrary` |
| iOS | `libapp_lib.a` (static library) | `staticlib` | ο linker του Xcode, μέσα στο εκτελέσιμο |
| Desktop | `.exe` που καλεί τη lib | `rlib` | το `main.rs` |

Γι' αυτό το `src-tauri/Cargo.toml` του Tauri έχει ήδη:
```toml
[lib]
name = "app_lib"
crate-type = ["staticlib", "cdylib", "rlib"]
```
Και το `lib.rs` έχει το `run()` με ένα attribute που λέει «αυτό είναι το σημείο εκκίνησης σε κινητό»:
```rust
#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
```
Το `cfg_attr(mobile, ...)` σημαίνει «βάλε το attribute **μόνο** όταν χτίζω για κινητό». Στο desktop το `main.rs` απλώς καλεί `app_lib::run()`.

## Άσκηση (40')
1. Τρέξε `rustc -vV` και σημείωσε το `host:`. Τρέξε `rustup target list --installed`.
2. Πρόσθεσε τα 4 Android targets με την εντολή της ενότητας 2. Ξανατρέξε `rustup target list --installed`.
3. Από τη ρίζα: `cargo new week09/day01/exercise --name w09d01`. Στο `main.rs` τύπωσε `std::env::consts::OS` και `std::env::consts::ARCH`.
4. Πρόσθεσε μια function `fn platform() -> &'static str` που με `#[cfg(target_os = "android")]`, `#[cfg(target_os = "ios")]` και `#[cfg(not(any(target_os = "android", target_os = "ios")))]` (τρεις εκδοχές της ίδιας function) επιστρέφει `"Android"`, `"iOS"` ή `"Desktop"`. Τύπωσέ την.
5. Τρέξε `cargo build --target aarch64-linux-android`. Διάβασε το λάθος: σε ποιο βήμα αποτυγχάνει (compile ή link);
6. Τρέξε `cargo check --target aarch64-linux-android`. Περνάει; Εξήγησε στο `README.md` του exercise γιατί το `check` δεν χρειάζεται linker.
7. Άνοιξε το `projects/movies/movies-desktop/src-tauri/Cargo.toml` και `src/lib.rs` και βρες το `[lib]` και το `mobile_entry_point`.
8. **Bonus:** τρέξε `cargo tree -i cc` μέσα στο `projects/movies` για να δεις ποια crates έχουν κώδικα C (θα δεις το `libsqlite3-sys`). Αυτά είναι που χρειάζονται τον C compiler του NDK.

Τρέξιμο: `cargo run` μέσα στο `week09/day01/exercise`

## Κλείσιμο της μέρας
Τσέκαρε τη μέρα (κουτάκι παρακάτω) και κάνε `git add .`, `git commit -m "Εβδ. 9 – Μέρα 1"`, `git push`.
