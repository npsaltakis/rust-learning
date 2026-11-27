# Εβδ. 4 – Σαββατοκύριακο: Tests, clippy και CI (GitHub Actions) στο Task tracker 🛡️

Το Task tracker της προηγούμενης εβδομάδας δουλεύει, αλλά όλα είναι στο `main.rs`, τα λάθη είναι `String`, και δεν έχει ούτε ένα test. Σήμερα το κάνεις **επαγγελματικό**: βιβλιοθήκη + εκτελέσιμο, error enum με `thiserror`, `anyhow` στο `main`, unit και integration tests, και ένα GitHub Actions workflow που τα ελέγχει σε κάθε push.

**Χρόνος:** 1 ώρα.

## Τι φτιάχνεις
```
projects/task-tracker/
├── Cargo.toml
├── src/
│   ├── lib.rs        ← Task, TaskList, JsonStore, TaskError (thiserror): ΟΛΗ η λογική
│   └── main.rs       ← μόνο clap + anyhow: διαβάζει ορίσματα, καλεί τη βιβλιοθήκη, τυπώνει
└── tests/
    └── store.rs      ← integration tests με προσωρινό φάκελο
.github/workflows/task-tracker.yml   ← στη ΡΙΖΑ του repo
```
Ένα package με `lib.rs` **και** `main.rs` έχει δύο crates με το ίδιο όνομα: το `main.rs` χρησιμοποιεί τη βιβλιοθήκη ως `task_tracker::...` (με `_`), όπως θα τη χρησιμοποιούσε οποιοσδήποτε άλλος.

💡 Στην εβδ. 6 το project θα γίνει cargo **workspace** με τρία crates, `core`, `cli` και `gui`: το σημερινό `lib.rs` θα γίνει το `core`, το `main.rs` το `cli`, και το GUI με egui θα χρησιμοποιεί τον ίδιο πυρήνα. Όσο πιο καθαρά τα χωρίσεις σήμερα, τόσο πιο εύκολη θα είναι η μεταφορά.

## Βήματα

### 1. Dependencies
Μέσα στο `projects/task-tracker`:
```powershell
cargo add thiserror anyhow
cargo add --dev tempfile
```
Το `tempfile` είναι **dev-dependency**: χρησιμοποιείται μόνο στα tests και δεν μπαίνει στο τελικό εκτελέσιμο.

### 2. `src/lib.rs`: μοντέλο, λάθη, λογική
```rust
//! Ο πυρήνας του Task tracker: εργασίες, λίστα και αποθήκευση σε JSON.

use std::fs;
use std::path::PathBuf;

use serde::{Deserialize, Serialize};
use thiserror::Error;

/// Μια εργασία.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct Task {
    pub id: u32,
    pub title: String,
    pub done: bool,
}

/// Όλα τα λάθη της βιβλιοθήκης.
#[derive(Debug, Error)]
pub enum TaskError {
    #[error("δεν υπάρχει εργασία #{0}")]
    NotFound(u32),
    #[error("ο τίτλος δεν μπορεί να είναι κενός")]
    EmptyTitle,
    #[error("σφάλμα ανάγνωσης/εγγραφής αρχείου")]
    Io(#[from] std::io::Error),
    #[error("το αρχείο εργασιών δεν είναι έγκυρο JSON")]
    Json(#[from] serde_json::Error),
}

pub type Result<T> = std::result::Result<T, TaskError>;

/// Η λίστα εργασιών, χωρίς καμία γνώση για αρχεία.
#[derive(Debug, Default)]
pub struct TaskList {
    tasks: Vec<Task>,
}

impl TaskList {
    pub fn new() -> Self {
        Self::default()
    }

    /// Προσθέτει εργασία και επιστρέφει το id της.
    ///
    /// ```
    /// let mut list = task_tracker::TaskList::new();
    /// assert_eq!(list.add("Γάλα").unwrap(), 1);
    /// assert_eq!(list.add("Ψωμί").unwrap(), 2);
    /// ```
    ///
    /// # Errors
    /// [`TaskError::EmptyTitle`] αν ο τίτλος είναι κενός.
    pub fn add(&mut self, title: &str) -> Result<u32> {
        let title = title.trim();
        if title.is_empty() {
            return Err(TaskError::EmptyTitle);
        }
        let id = self.tasks.iter().map(|t| t.id).max().unwrap_or(0) + 1;
        self.tasks.push(Task {
            id,
            title: title.to_string(),
            done: false,
        });
        Ok(id)
    }

    pub fn complete(&mut self, id: u32) -> Result<()> {
        let task = self
            .tasks
            .iter_mut()
            .find(|t| t.id == id)
            .ok_or(TaskError::NotFound(id))?;
        task.done = true;
        Ok(())
    }

    pub fn remove(&mut self, id: u32) -> Result<Task> {
        let pos = self
            .tasks
            .iter()
            .position(|t| t.id == id)
            .ok_or(TaskError::NotFound(id))?;
        Ok(self.tasks.remove(pos))
    }

    pub fn iter(&self) -> impl Iterator<Item = &Task> {
        self.tasks.iter()
    }

    pub fn pending(&self) -> impl Iterator<Item = &Task> {
        self.tasks.iter().filter(|t| !t.done)
    }

    pub fn is_empty(&self) -> bool {
        self.tasks.is_empty()
    }
}

/// Φορτώνει και αποθηκεύει μια [`TaskList`] σε αρχείο JSON.
pub struct JsonStore {
    path: PathBuf,
}

impl JsonStore {
    pub fn new(path: impl Into<PathBuf>) -> Self {
        Self { path: path.into() }
    }

    /// Αν το αρχείο δεν υπάρχει, επιστρέφει άδεια λίστα.
    pub fn load(&self) -> Result<TaskList> {
        if !self.path.exists() {
            return Ok(TaskList::new());
        }
        let text = fs::read_to_string(&self.path)?;
        let tasks: Vec<Task> = serde_json::from_str(&text)?;
        Ok(TaskList { tasks })
    }

    pub fn save(&self, list: &TaskList) -> Result<()> {
        let json = serde_json::to_string_pretty(&list.tasks)?;
        fs::write(&self.path, json)?;
        Ok(())
    }
}
```
Πρόσεξε τι κέρδισες σε σχέση με την προηγούμενη εβδομάδα:
- Το `TaskList` δεν ξέρει τίποτα για αρχεία ή για τερματικό. Τεστάρεται χωρίς δίσκο και θα το ξαναχρησιμοποιήσεις στο GUI.
- Το `?` μετατρέπει `io::Error` και `serde_json::Error` σε `TaskError` χάρη στο `#[from]`.
- Το `next_id` με το `for` έγινε μία γραμμή με iterators (Μέρα 2).

### 3. Unit tests στο τέλος του `lib.rs`
```rust
#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn add_gives_increasing_ids() {
        let mut list = TaskList::new();
        assert_eq!(list.add("α").unwrap(), 1);
        assert_eq!(list.add("β").unwrap(), 2);
    }

    #[test]
    fn empty_title_is_rejected() {
        let mut list = TaskList::new();
        assert!(matches!(list.add("   "), Err(TaskError::EmptyTitle)));
        assert!(list.is_empty());
    }

    #[test]
    fn complete_unknown_id_is_not_found() {
        let mut list = TaskList::new();
        assert!(matches!(list.complete(42), Err(TaskError::NotFound(42))));
    }

    #[test]
    fn removing_from_the_middle_does_not_reuse_ids() {
        let mut list = TaskList::new();
        list.add("α").unwrap();
        list.add("β").unwrap();
        list.add("γ").unwrap();
        list.remove(2).unwrap();
        assert_eq!(list.add("δ").unwrap(), 4);
    }

    #[test]
    fn pending_skips_done_tasks() {
        let mut list = TaskList::new();
        list.add("α").unwrap();
        list.add("β").unwrap();
        list.complete(1).unwrap();
        let ids: Vec<u32> = list.pending().map(|t| t.id).collect();
        assert_eq!(ids, [2]);
    }
}
```
Το `TaskError` δεν έχει `PartialEq` (το `io::Error` δεν συγκρίνεται), γι' αυτό ελέγχουμε τη variant με `matches!`.

### 4. `tests/store.rs`: integration tests με προσωρινό φάκελο
```rust
use std::fs;

use task_tracker::{JsonStore, TaskError, TaskList};

#[test]
fn save_then_load_returns_the_same_tasks() {
    let dir = tempfile::tempdir().unwrap();
    let store = JsonStore::new(dir.path().join("tasks.json"));

    let mut list = TaskList::new();
    list.add("Γάλα").unwrap();
    list.add("Ψωμί").unwrap();
    list.complete(1).unwrap();
    store.save(&list).unwrap();

    let loaded = store.load().unwrap();
    let titles: Vec<&str> = loaded.iter().map(|t| t.title.as_str()).collect();
    assert_eq!(titles, ["Γάλα", "Ψωμί"]);
    assert_eq!(loaded.pending().count(), 1);
}

#[test]
fn missing_file_gives_empty_list() {
    let dir = tempfile::tempdir().unwrap();
    let store = JsonStore::new(dir.path().join("δεν-υπάρχει.json"));
    assert!(store.load().unwrap().is_empty());
}

#[test]
fn corrupt_file_is_a_json_error() {
    let dir = tempfile::tempdir().unwrap();
    let path = dir.path().join("tasks.json");
    fs::write(&path, "αυτό δεν είναι json").unwrap();
    let store = JsonStore::new(path);
    assert!(matches!(store.load(), Err(TaskError::Json(_))));
}
```
Το `tempfile::tempdir()` φτιάχνει μοναδικό φάκελο στο temp του συστήματος και τον **σβήνει** όταν το `dir` βγει από το scope (με `Drop`, Μέρα 3). Κάθε test έχει τον δικό του φάκελο, άρα τρέχουν παράλληλα χωρίς να συγκρούονται, και δεν αγγίζουν ποτέ το πραγματικό σου `tasks.json`.

### 5. `src/main.rs`: μόνο CLI, με `anyhow`
```rust
use std::path::PathBuf;

use anyhow::{Context, Result};
use clap::{Parser, Subcommand};
use task_tracker::JsonStore;

#[derive(Parser)]
#[command(version, about = "Απλός διαχειριστής εργασιών")]
struct Cli {
    /// Το αρχείο των εργασιών
    #[arg(short, long, default_value = "tasks.json", global = true)]
    file: PathBuf,

    #[command(subcommand)]
    command: Commands,
}

#[derive(Subcommand)]
enum Commands {
    /// Προσθέτει νέα εργασία
    Add { title: String },
    /// Δείχνει τις εργασίες
    List {
        /// Μόνο όσες δεν έχουν ολοκληρωθεί
        #[arg(short, long)]
        pending: bool,
    },
    /// Σημειώνει μια εργασία ως ολοκληρωμένη
    Done { id: u32 },
    /// Διαγράφει μια εργασία
    Remove { id: u32 },
}

fn main() -> Result<()> {
    let cli = Cli::parse();
    let store = JsonStore::new(cli.file.clone());
    let mut list = store
        .load()
        .with_context(|| format!("δεν φορτώθηκε το {}", cli.file.display()))?;

    match cli.command {
        Commands::Add { title } => {
            let id = list.add(&title)?;
            store.save(&list)?;
            println!("Προστέθηκε η εργασία #{id}");
        }
        Commands::List { pending } => {
            if list.is_empty() {
                println!("Καμία εργασία.");
            }
            for t in list.iter().filter(|t| !pending || !t.done) {
                let mark = if t.done { "✅" } else { "⬜" };
                println!("{mark} {:>3}  {}", t.id, t.title);
            }
        }
        Commands::Done { id } => {
            list.complete(id)?;
            store.save(&list)?;
            println!("Μπράβο! Η #{id} ολοκληρώθηκε");
        }
        Commands::Remove { id } => {
            let task = list.remove(id)?;
            store.save(&list)?;
            println!("Διαγράφηκε: {}", task.title);
        }
    }
    Ok(())
}
```
Τώρα το `cargo run -- done 99` τυπώνει `Error: δεν υπάρχει εργασία #99`, καθαρά και χωρίς εισαγωγικά. Και με χαλασμένο αρχείο βλέπεις και την αιτία κάτω από το `Caused by:`.

### 6. Ποιότητα τοπικά
```powershell
cargo fmt
cargo clippy --all-targets -- -D warnings
cargo test
```
Το `--all-targets` ελέγχει και τα tests. Το `cargo test` τρέχει unit, integration **και** το doc test του `add`.

### 7. GitHub Actions
Το workflow μπαίνει στη **ρίζα** του repo (`.github/workflows/task-tracker.yml`), γιατί το GitHub κοιτάζει μόνο εκεί. Με το `working-directory` οι εντολές τρέχουν μέσα στο project.
```yaml
name: task-tracker

on:
  push:
    paths:
      - "projects/task-tracker/**"
      - ".github/workflows/task-tracker.yml"
  pull_request:
    paths:
      - "projects/task-tracker/**"
      - ".github/workflows/task-tracker.yml"

env:
  CARGO_TERM_COLOR: always

jobs:
  check:
    runs-on: ubuntu-latest
    defaults:
      run:
        working-directory: projects/task-tracker
    steps:
      - uses: actions/checkout@v7

      - uses: dtolnay/rust-toolchain@stable
        with:
          components: clippy, rustfmt

      - uses: Swatinem/rust-cache@v2
        with:
          workspaces: "projects/task-tracker -> ../../target"

      - name: Format
        run: cargo fmt --check

      - name: Clippy
        run: cargo clippy --all-targets -- -D warnings

      - name: Tests
        run: cargo test
```
- `paths:` το workflow τρέχει μόνο όταν αλλάζει το task-tracker, όχι σε κάθε commit μιας άσκησης.
- `dtolnay/rust-toolchain@stable`: εγκαθιστά τη stable Rust με clippy και rustfmt. Μπαίνει **πριν** από το cache, γιατί η έκδοση του compiler είναι μέρος του κλειδιού του cache.
- `Swatinem/rust-cache@v2`: κρατά τα compiled dependencies ανάμεσα στα runs (από λεπτά σε δευτερόλεπτα). Το `workspaces` λέει πού είναι το project και πού το `target/`: λόγω του `.cargo/config.toml` της ρίζας, το `target/` είναι στη ρίζα του repo, δηλαδή `../../target` από το project.
- ⚠️ Το `defaults.run.working-directory` ισχύει μόνο για τα βήματα `run:`, όχι για τα `uses:`. Γι' αυτό το cache θέλει το δικό του `workspaces`.

Κάνε push και άνοιξε την καρτέλα **Actions** του repo στο GitHub. Το πρώτο run θα αργήσει (compile όλων των dependencies), τα επόμενα θα είναι πολύ γρηγορότερα.

## Κριτήρια επιτυχίας
- [ ] Το `main.rs` δεν έχει καμία λογική εργασιών: μόνο `clap`, κλήσεις στη βιβλιοθήκη και `println!`
- [ ] `cargo test` περνά: τουλάχιστον 5 unit, 3 integration και 1 doc test
- [ ] Κανένα test δεν αγγίζει το πραγματικό `tasks.json`
- [ ] `cargo clippy --all-targets -- -D warnings` και `cargo fmt --check` χωρίς λάθη
- [ ] `done 99` δίνει `Error: δεν υπάρχει εργασία #99` και exit code 1
- [ ] Χαλασμένο `tasks.json` δείχνει το `Caused by:` με την αιτία
- [ ] Το workflow τρέχει στο GitHub και είναι πράσινο ✅
- [ ] Ένα επίτηδες χαλασμένο test σε branch κάνει το workflow κόκκινο ❌

## Bonus
- `cargo doc --open` και δες την τεκμηρίωση της βιβλιοθήκης σου (με το doc test ως παράδειγμα).
- Πρόσθεσε `windows-latest` με `strategy.matrix.os` στο workflow (`runs-on: ${{ matrix.os }}`), ώστε να ελέγχεται και στα Windows.
- Πρόσθεσε `fn rename(&mut self, id: u32, title: &str) -> Result<()>` στο `TaskList`, με tests **πρώτα** (TDD) και μετά το subcommand `edit`.
- Ένα test για το `main` με το crate `assert_cmd` (τρέχει το εκτελέσιμο και ελέγχει έξοδο και exit code). Δες τα docs του για το πώς.

## Κλείσιμο της εβδομάδας
Τσέκαρε το Σ/Κ και κάνε `git add .`, `git commit -m "Εβδ. 4 – Σ/Κ"`, `git push`. Μετά λύσε το κουίζ της εβδομάδας: lifetimes, iterators, smart pointers, tests και εργαλεία ποιότητας.
