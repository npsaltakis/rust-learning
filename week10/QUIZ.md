# 📝 Κουίζ · Εβδ. 10: Native mobile με UniFFI

## Τι σημαίνει το `extern "C"` σε μια Rust function;
- [ ] Ότι η function είναι γραμμένη σε C
- [x] Ότι χρησιμοποιεί το C ABI, ώστε να μπορούν να την καλέσουν άλλες γλώσσες
- [ ] Ότι τρέχει μόνο σε Linux
- [ ] Ότι δεν μπορεί να πανικοβάλει
> Το C ABI είναι η κοινή «γλώσσα» για κλήσεις ανάμεσα σε γλώσσες: πώς περνάνε τα ορίσματα και πώς λέγονται τα σύμβολα.

## Κάνει compile σε edition 2024;
```rust
#[no_mangle]
pub extern "C" fn add(a: i32, b: i32) -> i32 {
    a + b
}
```
- [ ] Σωστό
- [x] Λάθος
> Στην edition 2024 το `no_mangle` είναι unsafe attribute και γράφεται `#[unsafe(no_mangle)]`, γιατί δύο ίδια ονόματα συμβόλων χαλάνε το link.

## Γιατί φτιάξαμε ξεχωριστό crate `movies-ffi` αντί να βάλουμε τα UniFFI macros στο `movies-core`;
- [ ] Γιατί το UniFFI δεν δουλεύει σε workspaces
- [x] Για να μείνει το core καθαρή Rust βιβλιοθήκη (για Tauri, CLI) και το `movies-ffi` να είναι λεπτός adapter προς Kotlin/Swift
- [ ] Γιατί το `movies-core` δεν μπορεί να γίνει `cdylib`
- [ ] Για να γίνεται πιο γρήγορα το compile στο desktop
> Είναι η ίδια ιδέα με τα API Resources της Laravel: το domain δεν ξέρει για το «έξω», ένα επίπεδο μετάφρασης το εκθέτει.

## Ποιο `crate-type` χρειάζεται για Android και ποιο για iOS;
- [ ] `rlib` και για τα δύο
- [ ] `staticlib` για Android, `cdylib` για iOS
- [x] `cdylib` (`.so`) για Android, `staticlib` (`.a`) για iOS
- [ ] `bin` για Android, `lib` για iOS
> Το Android φορτώνει shared libraries στο runtime. Στο iOS η Rust μπαίνει στο εκτελέσιμο της app την ώρα του link.

## Ένα `#[derive(uniffi::Record)]` περνάει στην Kotlin με τιμή (αντιγράφεται), ενώ ένα `#[derive(uniffi::Object)]` ζει στη Rust και η Kotlin κρατάει αναφορά σε αυτό.
- [x] Σωστό
- [ ] Λάθος
> Τα Records είναι σαν DTOs (`data class`). Τα Objects ζουν πίσω από `Arc` στη Rust, ιδανικά για κάτι με κατάσταση όπως σύνδεση βάσης.

## Κάνει compile ως UniFFI Object;
```rust
#[derive(uniffi::Object)]
pub struct Counter {
    value: u64,
}

#[uniffi::export]
impl Counter {
    pub fn increment(&mut self) {
        self.value += 1;
    }
}
```
- [ ] Σωστό
- [x] Λάθος
> Οι μέθοδοι των Objects παίρνουν `&self`, ποτέ `&mut self`, γιατί το αντικείμενο μοιράζεται πίσω από `Arc` ανάμεσα σε threads. Η λύση είναι interior mutability, π.χ. `AtomicU64` ή `Mutex<u64>`.

## Γιατί το `MoviesApp` κρατάει το `MovieRepository` μέσα σε `Mutex`;
- [ ] Για να είναι πιο γρήγορα τα queries
- [ ] Γιατί το UniFFI απαγορεύει structs χωρίς `Mutex`
- [x] Γιατί τα Objects πρέπει να είναι `Send + Sync` και το `rusqlite::Connection` δεν είναι `Sync`
- [ ] Για να κλείνει αυτόματα η βάση
> Η Kotlin και η Swift μπορεί να καλέσουν το αντικείμενο από πολλά threads. Το `Mutex<T>` είναι `Sync` όταν το `T` είναι `Send`.

## Πώς εμφανίζεται στην Kotlin μια exported Rust μέθοδος `fn search(&self, query: String) -> Result<Vec<FfiMovie>, FfiError>`;
- [ ] `fun search(query: String): Result<List<FfiMovie>>`
- [x] `fun search(query: String): List<FfiMovie>` που πετάει exception σε `Err`
- [ ] `fun search(query: String): List<FfiMovie>?` που επιστρέφει `null` σε `Err`
- [ ] `suspend fun search(query: String): Array<FfiMovie>`
> Το UniFFI μετατρέπει το `Result` σε κανονικό return value συν exception, και το `Vec` σε `List`. `suspend` θα ήταν μόνο για `async fn`.

## Ποιο εργαλείο βάζει τα `.so` στους φακέλους `jniLibs/arm64-v8a/` και `jniLibs/x86_64/`;
- [ ] `uniffi-bindgen`
- [ ] `rustup`
- [ ] `xcodebuild`
- [x] `cargo ndk` με `-t` και `-o`
> Το `cargo-ndk` ρυθμίζει το NDK ανά target και αντιγράφει τα `.so` στη δομή που περιμένει το Android. Το `uniffi-bindgen` παράγει μόνο τα bindings.

## Η Android έκδοση της JNA δηλώνεται στο Gradle με κατάληξη `@aar`, γιατί περιέχει native κομμάτι για κάθε ABI.
- [x] Σωστό
- [ ] Λάθος
> Η σκέτη `jar` της JNA είναι για desktop Java. Ο κώδικας που παράγει το UniFFI για Kotlin καλεί το `.so` μέσω JNA.

## Τι θα συμβεί αν καλέσεις αυτό από το main thread μιας Android app, όταν το δίκτυο είναι αργό;
```kotlin
Button(onClick = { results = core.search("Matrix") }) { Text("Αναζήτηση") }
```
- [ ] Τίποτα, η Rust τρέχει πάντα σε δικό της thread
- [ ] Δεν κάνει compile
- [x] Το UI παγώνει μέχρι να απαντήσει το TMDB και μπορεί να εμφανιστεί ANR
- [ ] Το Android το μεταφέρει αυτόματα σε background thread
> Το `search` κάνει `block_on` και μπλοκάρει το thread που το κάλεσε. Γι' αυτό το καλούμε μέσα σε `withContext(Dispatchers.IO)`.

## Αν αλλάξεις το API της Rust, ξαναχτίσεις το `.so` αλλά ξεχάσεις να ξαναπαράγεις το `movies_ffi.kt`, τι συμβαίνει;
- [ ] Τίποτα, τα bindings ενημερώνονται αυτόματα
- [x] Η app αποτυγχάνει στο ξεκίνημα με σφάλμα ασυμφωνίας API/checksum ανάμεσα σε bindings και βιβλιοθήκη
- [ ] Το Gradle ξαναπαράγει μόνο του τα bindings
- [ ] Δουλεύουν μόνο οι παλιές functions
> Bindings και βιβλιοθήκη πρέπει να βγαίνουν από τον ίδιο κώδικα. Γι' αυτό τα φτιάχνει μαζί το `build-rust.ps1`.

## Τι είναι ένα XCFramework;
- [ ] Ένα Swift package manager plugin
- [ ] Το εκτελέσιμο της iOS app
- [x] Ένας φάκελος με την ίδια βιβλιοθήκη για πολλές πλατφόρμες (συσκευή, simulator) μαζί με τα headers της
- [ ] Ένα αρχείο ρυθμίσεων του Xcode
> Το φτιάχνεις με `xcodebuild -create-xcframework` από τα `.a` κάθε target, και το Xcode διαλέγει μόνο του το σωστό κομμάτι.

## Μπορείς να παράγεις Swift bindings στα Windows, διαβάζοντας με library mode το Android `.so` του ίδιου crate.
- [x] Σωστό
- [ ] Λάθος
> Το library mode διαβάζει μόνο τα metadata του UniFFI από τη βιβλιοθήκη. Για να χτίσεις όμως το XCFramework και την iOS app χρειάζεσαι Mac με Xcode.
