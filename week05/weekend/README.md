# Εβδ. 5 – Σαββατοκύριακο: `movies-core`: ο κοινός πυρήνας για desktop και mobile 🎬

Σήμερα γράφεις το crate που θα σε συνοδεύσει μέχρι το τέλος: αναζήτηση ταινιών στο TMDB και τοπικά «αγαπημένα» σε SQLite. Δεν έχει UI. Την εβδ. 7 θα το καλέσει μια Tauri app, την εβδ. 9 η ίδια app στο κινητό, και την εβδ. 10 Kotlin και Swift.

**Χρόνος:** 1 ώρα.

## Τι φτιάχνεις
```
projects/movies/
├── Cargo.toml            ← [workspace]
├── .env                  ← TMDB_API_KEY=...   (ΔΕΝ γίνεται commit)
└── movies-core/
    ├── Cargo.toml
    ├── examples/search.rs
    └── src/
        ├── lib.rs        ← pub use για όλα
        ├── error.rs      ← MoviesError (thiserror)
        ├── model.rs      ← struct Movie (serde)
        ├── repo.rs       ← MovieRepository (rusqlite, sync)
        └── tmdb.rs       ← TmdbClient (reqwest, async)
```
Δύο αποφάσεις που κάνουν τη διαφορά αργότερα:
- **`rusqlite` με `bundled`** και **`reqwest` με `rustls`**: τίποτα δεν εξαρτάται από βιβλιοθήκες C του λειτουργικού (sqlite3, OpenSSL). Όταν την εβδ. 9 γράψεις `--target aarch64-linux-android` ή `aarch64-apple-ios`, όλα γίνονται compile από πηγαίο κώδικα για τον target, χωρίς να ψάχνεις `.so` για κάθε αρχιτεκτονική.
- **Η βάση είναι sync, μόνο το HTTP είναι async.** Το `rusqlite` είναι από τη φύση του sync και οι πράξεις του είναι μικροδευτερόλεπτα. Το core **δεν** εξαρτάται από το `tokio`· το runtime το φέρνει όποιος το χρησιμοποιεί (το Tauri έχει ήδη, τα tests και τα examples το παίρνουν ως dev-dependency).

## Βήματα
**1. Workspace και dependencies** (από τη ρίζα του repo):
```powershell
mkdir projects/movies; cd projects/movies
Set-Content Cargo.toml "[workspace]`nresolver = `"3`"`nmembers = []"
cargo new movies-core --lib
cd movies-core
cargo add serde --features derive
cargo add rusqlite --features bundled
cargo add reqwest --no-default-features --features json,query,rustls
cargo add thiserror
cargo add --dev tokio --features macros,rt-multi-thread
cargo add --dev serde_json dotenvy
```
Κλειδί API: κάνε λογαριασμό στο [themoviedb.org](https://www.themoviedb.org/settings/api) και βάλε στο `projects/movies/.env` τη γραμμή `TMDB_API_KEY=<το κλειδί σου>`. Το `.env` είναι ήδη στο `.gitignore` της ρίζας: έλεγξέ το με `git status` πριν από κάθε commit. Πρόσθεσε και `*.db` σε ένα `projects/movies/.gitignore`.

**2. `src/error.rs`**
```rust
#[derive(Debug, thiserror::Error)]
pub enum MoviesError {
    #[error("σφάλμα βάσης: {0}")]
    Db(#[from] rusqlite::Error),
    #[error("σφάλμα δικτύου: {0}")]
    Http(reqwest::Error),
    #[error("λείπει η μεταβλητή περιβάλλοντος TMDB_API_KEY")]
    MissingApiKey,
}

// Χειροκίνητο From αντί για #[from]: το μήνυμα του reqwest περιέχει το URL,
// άρα και το ?api_key=... Το without_url() το αφαιρεί πριν φτάσει σε logs ή στο UI.
impl From<reqwest::Error> for MoviesError {
    fn from(e: reqwest::Error) -> Self {
        MoviesError::Http(e.without_url())
    }
}

pub type Result<T> = std::result::Result<T, MoviesError>;
```

**3. `src/model.rs`**
```rust
use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct Movie {
    pub id: i64,
    pub title: String,
    #[serde(default)]
    pub overview: String,
    pub release_date: Option<String>, // το TMDB στέλνει "2024-05-01", "" ή τίποτα
    pub poster_path: Option<String>,
    #[serde(default)]
    pub vote_average: f64,
}

impl Movie {
    pub fn year(&self) -> Option<&str> {
        self.release_date.as_deref().filter(|d| d.len() >= 4).map(|d| &d[..4])
    }
    pub fn poster_url(&self) -> Option<String> {
        self.poster_path.as_ref().map(|p| format!("https://image.tmdb.org/t/p/w342{p}"))
    }
}
```

**4. `src/repo.rs`**
```rust
use std::path::Path;
use rusqlite::{Connection, OptionalExtension};
use crate::{Movie, Result};

pub struct MovieRepository {
    conn: Connection,
}

impl MovieRepository {
    pub fn open(path: impl AsRef<Path>) -> Result<Self> {
        Self::with_connection(Connection::open(path)?)
    }

    pub fn open_in_memory() -> Result<Self> {
        Self::with_connection(Connection::open_in_memory()?)
    }

    fn with_connection(conn: Connection) -> Result<Self> {
        let repo = Self { conn };
        repo.migrate()?;
        Ok(repo)
    }

    fn migrate(&self) -> Result<()> {
        self.conn.execute_batch(
            "CREATE TABLE IF NOT EXISTS favorites (
                id           INTEGER PRIMARY KEY,
                title        TEXT NOT NULL,
                overview     TEXT NOT NULL DEFAULT '',
                release_date TEXT,
                poster_path  TEXT,
                vote_average REAL NOT NULL DEFAULT 0,
                added_at     TEXT NOT NULL DEFAULT (datetime('now'))
            );",
        )?;
        Ok(())
    }

    pub fn add_favorite(&self, m: &Movie) -> Result<()> {
        self.conn.execute(
            "INSERT OR REPLACE INTO favorites
                 (id, title, overview, release_date, poster_path, vote_average)
             VALUES (?1, ?2, ?3, ?4, ?5, ?6)",
            (m.id, &m.title, &m.overview, &m.release_date, &m.poster_path, m.vote_average),
        )?;
        Ok(())
    }

    pub fn remove_favorite(&self, id: i64) -> Result<bool> {
        let changed = self.conn.execute("DELETE FROM favorites WHERE id = ?1", (id,))?;
        Ok(changed > 0)
    }

    pub fn is_favorite(&self, id: i64) -> Result<bool> {
        let found = self
            .conn
            .query_row("SELECT 1 FROM favorites WHERE id = ?1", (id,), |_| Ok(()))
            .optional()?;
        Ok(found.is_some())
    }

    pub fn list_favorites(&self) -> Result<Vec<Movie>> {
        let mut stmt = self.conn.prepare(
            "SELECT id, title, overview, release_date, poster_path, vote_average
             FROM favorites ORDER BY added_at DESC, id DESC",
        )?;
        let movies = stmt
            .query_map([], |r| {
                Ok(Movie {
                    id: r.get(0)?,
                    title: r.get(1)?,
                    overview: r.get(2)?,
                    release_date: r.get(3)?,
                    poster_path: r.get(4)?,
                    vote_average: r.get(5)?,
                })
            })?
            .collect::<rusqlite::Result<Vec<_>>>()?;
        Ok(movies)
    }
}
```

**5. `src/tmdb.rs`**: endpoint `GET https://api.themoviedb.org/3/search/movie` του TMDB v3.
```rust
use serde::Deserialize;
use crate::{Movie, MoviesError, Result};

const BASE_URL: &str = "https://api.themoviedb.org/3";

#[derive(Deserialize)]
struct SearchResponse {
    results: Vec<Movie>,
}

#[derive(Clone)]
pub struct TmdbClient {
    http: reqwest::Client,
    api_key: String,
    language: String,
}

impl TmdbClient {
    pub fn new(api_key: impl Into<String>) -> Self {
        Self { http: reqwest::Client::new(), api_key: api_key.into(), language: "el-GR".into() }
    }

    pub fn from_env() -> Result<Self> {
        let key = std::env::var("TMDB_API_KEY").map_err(|_| MoviesError::MissingApiKey)?;
        Ok(Self::new(key))
    }

    pub async fn search(&self, query: &str) -> Result<Vec<Movie>> {
        if query.trim().is_empty() {
            return Ok(Vec::new());
        }
        let resp: SearchResponse = self
            .http
            .get(format!("{BASE_URL}/search/movie"))
            .query(&[
                ("api_key", self.api_key.as_str()),
                ("query", query),
                ("language", self.language.as_str()),
            ])
            .send()
            .await?
            .error_for_status()?
            .json()
            .await?;
        Ok(resp.results)
    }
}
```

**6. `src/lib.rs`**
```rust
mod error;
mod model;
mod repo;
mod tmdb;

pub use error::{MoviesError, Result};
pub use model::Movie;
pub use repo::MovieRepository;
pub use tmdb::TmdbClient;
```

**7. Tests με in-memory SQLite** (στο τέλος του `repo.rs`):
```rust
#[cfg(test)]
mod tests {
    use super::*;

    fn movie(id: i64, title: &str) -> Movie {
        Movie { id, title: title.into(), overview: String::new(), release_date: Some("1999-03-31".into()), poster_path: None, vote_average: 8.2 }
    }

    #[test]
    fn add_list_remove() -> Result<()> {
        let repo = MovieRepository::open_in_memory()?;
        repo.add_favorite(&movie(603, "The Matrix"))?;
        repo.add_favorite(&movie(604, "The Matrix Reloaded"))?;
        assert_eq!(repo.list_favorites()?.len(), 2);
        assert!(repo.is_favorite(603)?);
        assert!(repo.remove_favorite(603)?);
        assert!(!repo.is_favorite(603)?);
        assert!(!repo.remove_favorite(603)?); // δεύτερη φορά: τίποτα να σβήσει
        Ok(())
    }

    #[test]
    fn same_movie_twice_is_stored_once() -> Result<()> {
        let repo = MovieRepository::open_in_memory()?;
        repo.add_favorite(&movie(603, "The Matrix"))?;
        repo.add_favorite(&movie(603, "The Matrix"))?;
        assert_eq!(repo.list_favorites()?, vec![movie(603, "The Matrix")]);
        Ok(())
    }
}
```
Και ένα για το JSON, στο τέλος του `model.rs`, χωρίς δίκτυο:
```rust
#[cfg(test)]
mod tests {
    #[test]
    fn parses_tmdb_result_with_missing_fields() {
        let json = r#"{"id":603,"title":"The Matrix","release_date":"","poster_path":null}"#;
        let m: super::Movie = serde_json::from_str(json).unwrap();
        assert_eq!(m.year(), None);
        assert_eq!(m.overview, "");
    }
}
```

**8. `examples/search.rs`**: δοκιμή με πραγματικό δίκτυο.
```rust
use movies_core::{MovieRepository, TmdbClient};

#[tokio::main]
async fn main() -> Result<(), Box<dyn std::error::Error>> {
    dotenvy::dotenv().ok(); // διαβάζει το .env από τον τρέχοντα φάκελο, αν υπάρχει
    let query = std::env::args().nth(1).unwrap_or_else(|| "Matrix".into());

    let movies = TmdbClient::from_env()?.search(&query).await?;
    for m in movies.iter().take(5) {
        println!("{:>7}  {} ({}) ★{:.1}", m.id, m.title, m.year().unwrap_or("—"), m.vote_average);
    }

    let repo = MovieRepository::open("movies.db")?;
    if let Some(first) = movies.first() {
        repo.add_favorite(first)?;
    }
    println!("Αγαπημένα: {}", repo.list_favorites()?.len());
    Ok(())
}
```
Από το `projects/movies`: `cargo test` και `cargo run -p movies-core --example search -- "Ο Νονός"`.

## Κριτήρια επιτυχίας
- [ ] `cargo test` στο `projects/movies` περνάει (3 tests), **χωρίς** δίκτυο και χωρίς κλειδί
- [ ] Το example βρίσκει ταινίες με ελληνικούς τίτλους (`language=el-GR`)
- [ ] Χωρίς `TMDB_API_KEY` το example τυπώνει «λείπει η μεταβλητή περιβάλλοντος TMDB_API_KEY» και όχι panic
- [ ] Με λάθος κλειδί το μήνυμα λάθους (401) **δεν** περιέχει το κλειδί
- [ ] Το `movies-core` δεν έχει το `tokio` στις κανονικές dependencies (μόνο στο `[dev-dependencies]`)
- [ ] Το `cargo clippy --all-targets` δεν βγάζει warnings
- [ ] Το `.env` και το `movies.db` **δεν** εμφανίζονται στο `git status`

## Bonus
- Πρόσθεσε `TmdbClient::popular()` με το endpoint `/movie/popular`.
- Αντί για `CREATE TABLE IF NOT EXISTS`, κράτα έκδοση σχήματος με `PRAGMA user_version` και τρέξε migrations με τη σειρά (σαν τα migrations της Laravel).
- Πρόσθεσε σημείωση (`note TEXT`) στα αγαπημένα και `fn set_note(&self, id: i64, note: &str) -> Result<bool>`.

## Κλείσιμο της εβδομάδας
Τσέκαρε το Σ/Κ και κάνε `git add .`, `git commit -m "Εβδ. 5 – Σ/Κ"`, `git push` (έλεγξε πρώτα ότι το `.env` δεν είναι στη λίστα!). Μετά δοκίμασε το κουίζ της εβδομάδας: threads, async και δεδομένα σε 12 ερωτήσεις.
