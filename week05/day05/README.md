# Εβδ. 5 – Μέρα 5: SQLite με `rusqlite`, workspaces 🗄️

Μια desktop ή mobile εφαρμογή δεν έχει MySQL δίπλα της. Έχει **SQLite**: ένα αρχείο, μηδέν ρυθμίσεις, και τρέχει παντού (το Android και το iOS το χρησιμοποιούν ήδη εσωτερικά). Σήμερα μαθαίνουμε το `rusqlite` και το **cargo workspace**, τη δομή που θα έχει το project «Ταινίες» από αύριο μέχρι το τέλος του μαθήματος.

**Χρόνος:** Θεωρία 20' · Άσκηση 40'

## Θεωρία (20')

### 1. `rusqlite` με feature `bundled`
```powershell
cargo add rusqlite --features bundled
```
Το `bundled` κάνει compile τον κώδικα C της SQLite **μέσα** στο crate σου, αντί να ψάχνει μια `sqlite3.dll` / `libsqlite3.so` στο σύστημα.

| | Χωρίς `bundled` | Με `bundled` |
|---|---|---|
| Windows | πρέπει να βρεις και να κάνεις link μια `sqlite3.lib` | δουλεύει αμέσως |
| Android / iOS | πρέπει να κάνεις link τη SQLite του target | δουλεύει με τον ίδιο κώδικα |
| Έκδοση SQLite | όποια έχει το σύστημα | γνωστή, ίδια παντού |

💡 Χρειάζεται C compiler. Στα Windows τον έχεις ήδη από τα Visual Studio Build Tools (εβδ. 1).

### 2. Σύνδεση και πίνακας
```rust
use rusqlite::{Connection, Result};

fn main() -> Result<()> {
    let conn = Connection::open("notes.db")?;       // ή Connection::open_in_memory()?
    conn.execute_batch(
        "CREATE TABLE IF NOT EXISTS notes (
            id    INTEGER PRIMARY KEY,
            title TEXT NOT NULL,
            done  INTEGER NOT NULL DEFAULT 0
        );",
    )?;
    Ok(())
}
```
- Το `rusqlite::Result<T>` είναι `Result<T, rusqlite::Error>`.
- `execute_batch` για πολλές εντολές χωρίς παραμέτρους (migrations). `execute` για μία εντολή με παραμέτρους.

### 3. INSERT με παραμέτρους (ποτέ string concatenation!)
```rust
let title = "Αγορά γάλακτος";
conn.execute("INSERT INTO notes (title) VALUES (?1)", (title,))?;
let id = conn.last_insert_rowid();

conn.execute(
    "UPDATE notes SET done = ?1 WHERE id = ?2",
    (true, id),
)?;
```
Οι παράμετροι δίνονται ως **tuple** (προσοχή στο κόμμα στο `(title,)`), ως `[]` / `()` όταν δεν υπάρχουν, ή με το macro `rusqlite::params![a, b, c]`. Είναι ακριβώς τα prepared statements του PDO: καμία πιθανότητα SQL injection. Το `execute` επιστρέφει πόσες γραμμές άλλαξαν (`usize`).

### 4. SELECT σε structs
```rust
#[derive(Debug)]
struct Note { id: i64, title: String, done: bool }

let mut stmt = conn.prepare("SELECT id, title, done FROM notes ORDER BY id")?;
let notes = stmt
    .query_map([], |row| {
        Ok(Note { id: row.get(0)?, title: row.get(1)?, done: row.get(2)? })
    })?
    .collect::<Result<Vec<Note>>>()?;
```
- Το `row.get(i)` μετατρέπει αυτόματα (`INTEGER` → `i64` / `bool`, `TEXT` → `String`, `NULL` → `Option<T>`).
- Το `query_map` δίνει iterator από `Result<Note>`. Το `.collect::<Result<Vec<_>>>()` μαζεύει τα πάντα ή σταματάει στο πρώτο λάθος (θυμήσου την εβδ. 3).

### 5. Μία γραμμή: `query_row` και `optional()`
```rust
use rusqlite::OptionalExtension;

let count: i64 = conn.query_row("SELECT COUNT(*) FROM notes", [], |r| r.get(0))?;

let title: Option<String> = conn
    .query_row("SELECT title FROM notes WHERE id = ?1", (42,), |r| r.get(0))
    .optional()?;           // Err(QueryReturnedNoRows) → Ok(None)
```

### 6. Transactions
```rust
let mut conn = Connection::open("notes.db")?;
let tx = conn.transaction()?;            // θέλει &mut Connection
tx.execute("INSERT INTO notes (title) VALUES (?1)", ("α",))?;
tx.execute("INSERT INTO notes (title) VALUES (?1)", ("β",))?;
tx.commit()?;                             // αν δεν κληθεί, γίνεται rollback στο drop
```

⚠️ Το `Connection` είναι `Send` αλλά **όχι** `Sync`: δεν το μοιράζεις με `&` σε πολλά threads. Αν χρειαστεί, `Arc<Mutex<Connection>>` (μέρα 2) ή μία σύνδεση ανά thread.

### 7. Cargo workspaces
Όταν ένα project μεγαλώνει, το σπας σε πολλά crates που μοιράζονται **ένα** `Cargo.lock` και **έναν** φάκελο `target/`. Σαν monorepo με npm workspaces.
```
movies/
├── Cargo.toml          ← μόνο [workspace], χωρίς [package] ("virtual manifest")
├── movies-core/        ← lib: η λογική
└── movies-desktop/     ← bin/app που εξαρτάται από το core (εβδ. 7)
```
```toml
# movies/Cargo.toml
[workspace]
resolver = "3"
members = ["movies-core"]
```
- `resolver = "3"` είναι ο resolver της edition 2024. Σε virtual manifest πρέπει να δηλωθεί ρητά.
- `cargo new movies-core --lib` μέσα στον φάκελο του workspace προσθέτει **αυτόματα** το crate στα `members`.
- Ένα crate χρησιμοποιεί άλλο μέσω **path dependency**:
```powershell
cargo add movies-core --path ../movies-core     # μέσα στο movies-desktop
```
| Εντολή (από τη ρίζα του workspace) | Τι κάνει |
|---|---|
| `cargo build` | χτίζει όλα τα members |
| `cargo test -p movies-core` | tests μόνο ενός crate |
| `cargo run -p movies-cli -- add "x"` | τρέχει συγκεκριμένο binary |

✅ **Καλή πρακτική:** κράτα τη λογική (βάση, API, κανόνες) σε ένα **lib** crate χωρίς UI. Έτσι το ίδιο crate το χρησιμοποιούν CLI, egui, Tauri, και (εβδ. 10) Kotlin και Swift.

## Άσκηση (40')
1. `cargo new week05/day05/exercise --name w05d05` και `cargo add rusqlite --features bundled`.
2. Γράψε `fn open_db(path: &str) -> rusqlite::Result<Connection>` που ανοίγει τη βάση και κάνει `CREATE TABLE IF NOT EXISTS notes (...)`.
3. Γράψε `fn add_note(conn: &Connection, title: &str) -> rusqlite::Result<i64>` που επιστρέφει το νέο id.
4. Γράψε `fn list_notes(conn: &Connection) -> rusqlite::Result<Vec<Note>>` και `fn mark_done(conn: &Connection, id: i64) -> rusqlite::Result<bool>` (επιστρέφει `true` αν άλλαξε γραμμή).
5. Στο `main` πρόσθεσε 3 σημειώσεις, ολοκλήρωσε τη μία και τύπωσε τη λίστα με ✅ / ⬜. Τρέξε το δύο φορές: τα δεδομένα μένουν στο `notes.db`.
6. Γράψε ένα `#[test]` που χρησιμοποιεί `Connection::open_in_memory()` και ελέγχει ότι μετά από 2 `add_note` το `list_notes` έχει μήκος 2. Τρέξε `cargo test`.
7. Τώρα workspace: φτιάξε φάκελο `week05/day05/ws/` με `Cargo.toml` όπως στην ενότητα 7 (`members = []`). Μέσα του `cargo new notes-core --lib` και `cargo new notes-cli`. Δες ότι τα `members` συμπληρώθηκαν μόνα τους.
8. Μετέφερε τις functions στο `notes-core/src/lib.rs` (κάν' τες `pub`), πρόσθεσε στο `notes-cli` το `cargo add notes-core --path ../notes-core` και κάλεσέ τες από το `main.rs` του. Τρέξε από το `ws/`: `cargo run -p notes-cli`.
9. **Bonus:** πρόσθεσε `fn add_many(conn: &mut Connection, titles: &[&str])` που τα βάζει όλα σε **ένα** transaction.

Τρέξιμο: `cargo run` μέσα στο `week05/day05/exercise`, και `cargo run -p notes-cli` μέσα στο `week05/day05/ws`

## Κλείσιμο της μέρας
Τσέκαρε τη μέρα (κουτάκι παρακάτω) και κάνε `git add .`, `git commit -m "Εβδ. 5 – Μέρα 5"`, `git push`.
