# Εβδ. 10 – Μέρα 2: UniFFI: proc macros, records, enums, errors, objects 🧩

Σήμερα γράφουμε το πραγματικό API του `movies-ffi`: τι βλέπει η Kotlin και η Swift από το `movies-core`. Πέντε macros αρκούν για όλα, και ο κώδικας μένει κανονική, ασφαλής Rust, χωρίς ούτε ένα `unsafe`.

**Χρόνος:** Θεωρία 20' · Άσκηση 40'

## Θεωρία (20')

### 1. Setup: `setup_scaffolding!` και το binary `uniffi-bindgen`
```powershell
cd projects/movies/movies-ffi
cargo add uniffi --features cli     # (το έκανες χθες)
cargo add thiserror
cargo add tokio --features rt-multi-thread
```
Στην αρχή του `src/lib.rs`, **μία φορά**:
```rust
uniffi::setup_scaffolding!();
```
Το UniFFI προτείνει να έχει το crate **δικό του** binary για να παράγει bindings, ώστε η έκδοση του εργαλείου να ταιριάζει πάντα με τη βιβλιοθήκη:
```toml
# movies-ffi/Cargo.toml
[lib]
crate-type = ["cdylib", "staticlib", "lib"]

[[bin]]
name = "uniffi-bindgen"
path = "uniffi-bindgen.rs"
```
```rust
// movies-ffi/uniffi-bindgen.rs
fn main() {
    uniffi::uniffi_bindgen_main()
}
```
Το feature `cli` του `uniffi` είναι αυτό που φέρνει το `uniffi_bindgen_main`. Αύριο θα το τρέξουμε με `cargo run --bin uniffi-bindgen generate ...`.

### 2. `#[uniffi::export]`: συναρτήσεις
```rust
#[uniffi::export]
pub fn format_rating(vote: f64) -> String {
    format!("{vote:.1}/10")
}
```
Στην Kotlin γίνεται `formatRating(vote: Double): String`. Το UniFFI μετατρέπει τα ονόματα σε camelCase.

### 3. `uniffi::Record` και `uniffi::Enum`: δεδομένα
Ένα **Record** περνάει **με τιμή** (αντιγράφεται): σαν DTO. Δεν βάζουμε derive στο `movies_core::Movie` (το core δεν πρέπει να ξέρει για UniFFI), φτιάχνουμε δικό μας τύπο και μετατροπή με `From`:
```rust
#[derive(uniffi::Record, Debug, Clone)]
pub struct FfiMovie {
    pub id: i64,
    pub title: String,
    pub overview: String,
    pub release_date: Option<String>,
    pub poster_path: Option<String>,
    pub vote_average: f64,
}

#[derive(uniffi::Enum, Debug, Clone, Copy)]
pub enum SortOrder {
    Title,
    Rating,
    Year,
}
```
Τα enums μπορούν να έχουν και δεδομένα (`Rated { min: f64 }`): στην Kotlin γίνονται `sealed class`.

| Rust | Kotlin | Swift |
|---|---|---|
| `i64` / `f64` / `bool` | `Long` / `Double` / `Boolean` | `Int64` / `Double` / `Bool` |
| `String` | `String` | `String` |
| `Option<T>` | `T?` | `T?` |
| `Vec<T>` | `List<T>` | `[T]` |
| `Record` | `data class` | `struct` |
| `Enum` | `enum class` / `sealed class` | `enum` |

### 4. `uniffi::Error`: errors που γίνονται exceptions
```rust
#[derive(Debug, thiserror::Error, uniffi::Error)]
pub enum FfiError {
    #[error("Δεν έχει οριστεί TMDB API key")]
    MissingApiKey,
    #[error("{reason}")]
    Core { reason: String },
}

impl From<movies_core::MoviesError> for FfiError {
    fn from(e: movies_core::MoviesError) -> Self {
        FfiError::Core { reason: e.to_string() }
    }
}
```
Μια exported function με `Result<T, FfiError>` στην Kotlin επιστρέφει `T` και **πετάει exception** στο `Err`. Τα πεδία των variants φαίνονται στην Kotlin (`e.reason`). Δεν ονομάζουμε το πεδίο `message`, για να μη μπερδευτεί με το `message` που έχει ήδη κάθε exception της Kotlin/Java. Αν δεν θες πεδία, υπάρχει το `#[uniffi(flat_error)]`, που στέλνει μόνο το `to_string()`.

💡 Στην Kotlin ένα error type που τελειώνει σε `Error` παράγεται με κατάληξη `Exception` (`FfiError` → `FfiException`), όπως συνηθίζει η Java. Αύριο θα το δεις στο παραγόμενο αρχείο.

### 5. `uniffi::Object`: αντικείμενα με κατάσταση
Ένα **Object** ζει **στη Rust**, πίσω από `Arc`. Η Kotlin κρατάει μόνο έναν «δείκτη». Ιδανικό για κάτι με σύνδεση βάσης και HTTP client:
```rust
use std::sync::{Arc, Mutex};
use movies_core::{MovieRepository, TmdbClient};

#[derive(uniffi::Object)]
pub struct MoviesApp {
    repo: Mutex<MovieRepository>,
    tmdb: Mutex<Option<TmdbClient>>,
    runtime: tokio::runtime::Runtime,
}

#[uniffi::export]
impl MoviesApp {
    #[uniffi::constructor]
    pub fn new(db_path: String, api_key: Option<String>) -> Result<Arc<Self>, FfiError> {
        let repo = MovieRepository::open(&db_path)?;
        let runtime = tokio::runtime::Builder::new_multi_thread()
            .enable_all()
            .build()
            .map_err(|e| FfiError::Core { reason: e.to_string() })?;
        Ok(Arc::new(Self {
            repo: Mutex::new(repo),
            tmdb: Mutex::new(api_key.map(TmdbClient::new)),
            runtime,
        }))
    }

    pub fn set_api_key(&self, key: String) {
        *self.tmdb.lock().unwrap() = Some(TmdbClient::new(key));
    }

    /// Μπλοκάρει μέχρι να απαντήσει το TMDB: κάλεσέ το ΕΚΤΟΣ main thread.
    pub fn search(&self, query: String) -> Result<Vec<FfiMovie>, FfiError> {
        let client = self.tmdb.lock().unwrap().clone().ok_or(FfiError::MissingApiKey)?;
        let movies = self.runtime.block_on(client.search(&query))?;
        Ok(movies.into_iter().map(FfiMovie::from).collect())
    }
}
```
Κανόνες για Objects:
- Πρέπει να είναι **`Send + Sync`**: θα κληθούν από threads της Kotlin/Swift.
- Οι μέθοδοι παίρνουν **`&self`**, ποτέ `&mut self`. Για αλλαγές: interior mutability (`Mutex`, `RwLock`, atomics). Το `rusqlite::Connection` δεν είναι `Sync`, γι' αυτό το `Mutex`.
- Ο constructor μπορεί να επιστρέφει `Self` ή `Arc<Self>`, και μπορεί να είναι `Result`.

### 6. Async: `block_on` ή `async fn`;
Το UniFFI υποστηρίζει και `#[uniffi::export] async fn`: στην Kotlin γίνεται `suspend fun`, στη Swift `async`. Επειδή όμως το `reqwest` θέλει **tokio** runtime, χρειάζεται `#[uniffi::export(async_runtime = "tokio")]` και το feature `tokio` του `uniffi`. Τα docs του UniFFI σημειώνουν ότι η υποστήριξη αυτού του attribute συζητιέται για το μέλλον. Εμείς κρατάμε το απλό: **sync API** που κάνει `block_on` σε δικό του runtime, και η Kotlin το καλεί από `Dispatchers.IO` (Μέρα 4).

## Άσκηση (40')
Στο `projects/movies/movies-ffi/`. Τα ονόματα του `movies-core` εδώ (`Movie`, `MovieRepository::open`, `add_favorite`, `remove_favorite`, `list_favorites`, `TmdbClient::new`, `search`, `MoviesError`) είναι αυτά της εβδ. 5· αν τα δικά σου διαφέρουν, χρησιμοποίησε τα δικά σου.
1. Φτιάξε το `[[bin]]` και το `uniffi-bindgen.rs` της ενότητας 1. Τρέξε `cargo build -p movies-ffi` από το `projects/movies`.
2. Γράψε `FfiMovie`, `impl From<movies_core::Movie> for FfiMovie` και `impl From<FfiMovie> for movies_core::Movie`.
3. Γράψε το `FfiError` με το `From<MoviesError>`.
4. Γράψε το `MoviesApp` με `new`, `set_api_key`, `search`. Βάλε `#[derive(Clone)]` στον `TmdbClient` του core αν δεν το έχει.
5. Πρόσθεσε `add_favorite(&self, movie: FfiMovie)`, `remove_favorite(&self, id: i64)`, `is_favorite(&self, id: i64) -> Result<bool, FfiError>`: το core έχει ήδη `is_favorite` από την εβδ. 5, άρα είναι μια γραμμή.
6. Πρόσθεσε `list_favorites(&self, order: SortOrder)`: ταξινόμηση με `sort_by` (τίτλος με `cmp`, βαθμολογία με `total_cmp` φθίνουσα, έτος από τα 4 πρώτα γράμματα του `release_date`).
7. Γράψε tests στο `src/lib.rs` με βάση στο `std::env::temp_dir()`: (α) `search` χωρίς key δίνει `Err(FfiError::MissingApiKey)` (έλεγχος με `matches!`), (β) add → list → remove → list άδεια.
8. Τρέξε `cargo test -p movies-ffi` και `cargo clippy -p movies-ffi`.
9. **Bonus:** πρόσθεσε ένα `#[uniffi::export] fn format_rating(vote: f64) -> String` και ένα enum με δεδομένα `Filter { All, MinRating { value: f64 } }` που το δέχεται η `list_favorites`.

Τρέξιμο: `cargo test -p movies-ffi` μέσα στο `projects/movies`

## Κλείσιμο της μέρας
Τσέκαρε τη μέρα (κουτάκι παρακάτω) και κάνε `git add .`, `git commit -m "Εβδ. 10 – Μέρα 2"`, `git push`.
