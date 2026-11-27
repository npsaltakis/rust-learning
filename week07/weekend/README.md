# Εβδ. 7 – Σαββατοκύριακο: «Ταινίες» desktop app με Tauri + `movies-core` 🎬

Ενώνεις την εβδ. 5 με αυτή την εβδομάδα: το `movies-core` (SQLite + TMDB) γίνεται το backend ενός Tauri 2 app με React + TypeScript. Η Rust κάνει όλη τη δουλειά, το React μόνο δείχνει. Την ίδια app θα τη βγάλεις installer την εβδ. 8 και θα την τρέξεις σε Android την εβδ. 9.

**Χρόνος:** 1 ώρα.

## Τι φτιάχνεις
- Αναζήτηση ταινίας στο TMDB, με αφίσα, χρονιά και περίληψη.
- ⭐ «Αγαπημένο» σε κάθε αποτέλεσμα και λίστα αγαπημένων με αφαίρεση.
- Η βάση SQLite στον φάκελο δεδομένων του app (`app_data_dir()`), όχι δίπλα στο `.exe`.
- Το TMDB key διαβάζεται από τη Rust στην εκκίνηση και **δεν** φτάνει ποτέ στο JS.

```
projects/movies/
├── Cargo.toml                 ← [workspace]: movies-core + movies-desktop/src-tauri
├── .env                       ← TMDB_API_KEY=... (ΟΧΙ στο git, από την εβδ. 5)
├── movies-core/               ← lib της εβδ. 5
└── movies-desktop/            ← ΝΕΟ: Tauri app
    ├── package.json, src/      ← React + TS
    └── src-tauri/              ← crate movies-desktop, μέλος του workspace
```

## Το «συμβόλαιο» με το `movies-core`
Αυτά είναι όσα εκθέτει το `movies-core` της εβδ. 5 (απλοποιημένα, το `Result<T>` είναι `Result<T, MoviesError>`). Αν τα ονόματα στο δικό σου διαφέρουν, προσάρμοσε τις κλήσεις, όχι τη λογική.
```rust
#[derive(Debug, Clone, Serialize, Deserialize)]   // το Serialize/Deserialize ΧΡΕΙΑΖΕΤΑΙ για το Tauri
pub struct Movie { pub id: i64, pub title: String, pub overview: String,
                   pub release_date: Option<String>, pub poster_path: Option<String>,
                   pub vote_average: f64 }

pub enum MoviesError { /* thiserror */ }
impl MovieRepository { pub fn open(path: impl AsRef<Path>) -> Result<Self, MoviesError>;
                       pub fn add_favorite(&self, m: &Movie) -> Result<(), MoviesError>;
                       pub fn remove_favorite(&self, id: i64) -> Result<bool, MoviesError>; // true αν υπήρχε
                       pub fn list_favorites(&self) -> Result<Vec<Movie>, MoviesError>; }
impl TmdbClient { pub fn new(api_key: impl Into<String>) -> Self;
                  pub async fn search(&self, query: &str) -> Result<Vec<Movie>, MoviesError>; }
```

## Βήματα

### 1. Δημιουργία και ένταξη στο workspace
```powershell
cd projects/movies
npm create tauri-app@latest     # name: movies-desktop, identifier: com.example.movies, TS/JS, npm, React, TypeScript
```
Στο `projects/movies/Cargo.toml` πρόσθεσε το νέο crate:
```toml
[workspace]
resolver = "3"
members = ["movies-core", "movies-desktop/src-tauri"]
```
Στο `movies-desktop/src-tauri/Cargo.toml` βάλε `edition = "2024"` (το template μπορεί να έχει παλιότερη). Κράτα το `[lib] name = "movies_desktop_lib"` που έφτιαξε το template.

💡 Τώρα υπάρχει **ένα** `Cargo.lock` (στο `projects/movies/`) και τα builds πάνε στον κοινό `target/` του repo. Αν το template έφτιαξε `src-tauri/Cargo.lock`, σβήσ' το. Τυχόν `[profile.*]` μπαίνουν μόνο στο `Cargo.toml` του workspace.

### 2. Dependencies
```powershell
cd movies-desktop/src-tauri
cargo add movies-core --path ../../movies-core
cargo add thiserror
cargo add dotenvy
cd ..
npm install
```

### 3. `src-tauri/src/error.rs`
```rust
#[derive(Debug, thiserror::Error)]
pub enum Error {
    #[error(transparent)]
    Core(#[from] movies_core::MoviesError),
    #[error("Εσωτερικό σφάλμα: η βάση δεν είναι διαθέσιμη")]
    LockPoisoned,
}

impl serde::Serialize for Error {
    fn serialize<S>(&self, serializer: S) -> Result<S::Ok, S::Error>
    where
        S: serde::Serializer,
    {
        serializer.serialize_str(&self.to_string())
    }
}
```

### 4. `src-tauri/src/lib.rs`
```rust
mod error;

use std::sync::Mutex;

use movies_core::{Movie, MovieRepository, TmdbClient};
use tauri::{Manager, State};

use error::Error;

type Repo = Mutex<MovieRepository>;

#[tauri::command]
async fn search_movies(query: String, tmdb: State<'_, TmdbClient>) -> Result<Vec<Movie>, Error> {
    let query = query.trim();
    if query.is_empty() {
        return Ok(Vec::new());
    }
    Ok(tmdb.search(query).await?)
}

#[tauri::command]
fn add_favorite(movie: Movie, repo: State<'_, Repo>) -> Result<(), Error> {
    let repo = repo.lock().map_err(|_| Error::LockPoisoned)?;
    Ok(repo.add_favorite(&movie)?)
}

#[tauri::command]
fn remove_favorite(movie_id: i64, repo: State<'_, Repo>) -> Result<(), Error> {
    let repo = repo.lock().map_err(|_| Error::LockPoisoned)?;
    repo.remove_favorite(movie_id)?; // επιστρέφει bool (αν υπήρχε)· εδώ δεν μας νοιάζει
    Ok(())
}

#[tauri::command]
fn list_favorites(repo: State<'_, Repo>) -> Result<Vec<Movie>, Error> {
    let repo = repo.lock().map_err(|_| Error::LockPoisoned)?;
    Ok(repo.list_favorites()?)
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let _ = dotenvy::dotenv(); // ψάχνει .env εδώ και στους γονικούς φακέλους (projects/movies/.env)

    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .setup(|app| {
            let data_dir = app.path().app_data_dir()?;
            std::fs::create_dir_all(&data_dir)?;
            let repo = MovieRepository::open(&data_dir.join("movies.db"))?;
            app.manage::<Repo>(Mutex::new(repo));

            let api_key = std::env::var("TMDB_API_KEY")
                .map_err(|_| "Λείπει η μεταβλητή περιβάλλοντος TMDB_API_KEY")?;
            app.manage(TmdbClient::new(api_key));
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            search_movies,
            add_favorite,
            remove_favorite,
            list_favorites
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
```
- Το `TmdbClient` (ένα `reqwest::Client` από μέσα) μπαίνει στο state **χωρίς** `Mutex`: είναι ήδη `Sync` και φτηνό στη χρήση.
- Το repository θέλει `Mutex`, γιατί η `rusqlite::Connection` δεν είναι `Sync`.
- Το `search_movies` είναι `async` και επιστρέφει `Result`, άρα επιτρέπεται το `State<'_, _>`.

### 5. Frontend: `src/api.ts` και `src/App.tsx`
```ts
// src/api.ts
import { invoke } from "@tauri-apps/api/core";

export type Movie = {
  id: number; title: string; overview: string;
  release_date: string | null; poster_path: string | null;   // ίδια ονόματα με το struct της Rust
};

export const searchMovies = (query: string) => invoke<Movie[]>("search_movies", { query });
export const addFavorite = (movie: Movie) => invoke<void>("add_favorite", { movie });
export const removeFavorite = (movieId: number) => invoke<void>("remove_favorite", { movieId });
export const listFavorites = () => invoke<Movie[]>("list_favorites");
export const posterUrl = (m: Movie) => m.poster_path ? `https://image.tmdb.org/t/p/w200${m.poster_path}` : null;
```
Στο `App.tsx`: ένα input με debounce ~400ms που καλεί `searchMovies`, λίστα αποτελεσμάτων με ⭐, και δεύτερη στήλη «Αγαπημένα» που φορτώνει με `listFavorites()` στο mount και μετά από κάθε προσθήκη/αφαίρεση. Τα errors (`catch (e)`) σε banner.

💡 Το `movieId` στο `removeFavorite`: camelCase στο JS, `movie_id` στη Rust (Μέρα 2). Τα **πεδία** του `Movie` όμως μένουν snake_case, γιατί αυτά τα ορίζει το `serde` του struct.

### 6. Ασφάλεια
- `capabilities/default.json`: μόνο `core:default` (και `opener:default` αν το κρατάς). Τα δικά σου commands δεν χρειάζονται permission.
- CSP στο `tauri.conf.json`, με `img-src` που επιτρέπει το `https://image.tmdb.org`.
- Έλεγξε ότι το `.env` είναι στο `.gitignore` και ότι **κανένα** αρχείο του `src/` δεν αναφέρει `TMDB`.

### 7. Τρέξιμο
```powershell
cd projects/movies/movies-desktop
npm run tauri dev
```
Η βάση θα βρίσκεται στο `%APPDATA%\com.example.movies\movies.db`. Άνοιξέ τη με το `sqlite3` ή το DB Browser for SQLite για να δεις τα αγαπημένα.

## Κριτήρια επιτυχίας
- [ ] `cargo build` στο `projects/movies/` χτίζει **και** το `movies-core` **και** το `movies-desktop`
- [ ] Η αναζήτηση φέρνει αποτελέσματα με αφίσες
- [ ] ⭐ προσθέτει στα αγαπημένα, ✕ αφαιρεί, και η λίστα μένει μετά από επανεκκίνηση
- [ ] Το `movies.db` είναι στο `app_data_dir()`, όχι στον φάκελο του project
- [ ] Χωρίς `TMDB_API_KEY` το app δεν ξεκινά και λέει καθαρά τι λείπει
- [ ] Κανένα secret στο frontend ή στο git (`git grep TMDB_API_KEY` δείχνει μόνο Rust και docs)
- [ ] CSP ενεργή, χωρίς errors στην console
- [ ] Τα errors της Rust εμφανίζονται ως ελληνικά μηνύματα στο UI

## Bonus
- Event `favorites-changed` από τη Rust (`app.emit`) αντί για ξαναφόρτωμα της λίστας από το React.
- Σελιδοποίηση αποτελεσμάτων (αν το `movies-core` υποστηρίζει `page`).
- Αποθήκευση του τελευταίου query στο `store` plugin, ώστε να εμφανίζεται στο επόμενο άνοιγμα.

## Κλείσιμο της εβδομάδας
Τσέκαρε το Σ/Κ (κουτάκι παρακάτω) και κάνε `git add .`, `git commit -m "Εβδ. 7 – Σ/Κ"`, `git push`. Μετά λύσε το κουίζ της εβδομάδας για να δεις αν «κάθισαν» τα commands, το state και τα permissions.
