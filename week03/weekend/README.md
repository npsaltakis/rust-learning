# Εβδ. 3 – Σαββατοκύριακο: CLI «Task tracker» με `clap` και `serde` ✅

Ενώνεις όλη την εβδομάδα σε ένα πραγματικό εργαλείο γραμμής εντολών: `Result` και `?`, `Vec`, modules, `derive`, και δύο από τα πιο δημοφιλή crates της Rust: το **`clap`** (arguments, σαν το Symfony Console) και το **`serde`** (serialization, σαν `json_encode`/`json_decode` αλλά με τύπους). Αυτό το project θα μεγαλώνει: tests και CI την επόμενη εβδομάδα, γραφικό περιβάλλον στην εβδ. 6.

**Χρόνος:** 1 ώρα.

## Τι φτιάχνεις
```powershell
cargo run -- add "Διάβασμα Rust"
cargo run -- add "Ψώνια"
cargo run -- list
cargo run -- done 1
cargo run -- list --pending
cargo run -- remove 2
cargo run -- --help
```
Το `--` χωρίζει τα ορίσματα του `cargo` από τα ορίσματα του **δικού σου** προγράμματος. Οι εργασίες αποθηκεύονται στο `tasks.json` στον τρέχοντα φάκελο.

## Βήματα

### 1. Στήσιμο
Από τη ρίζα του repo:
```powershell
cargo new projects/task-tracker
cd projects/task-tracker
cargo add clap --features derive
cargo add serde --features derive
cargo add serde_json
```
Φτιάξε `projects/task-tracker/.gitignore` με μία γραμμή: `tasks.json` (τα δεδομένα σου δεν ανήκουν στο git).

### 2. Τα commands με `clap` (derive)
Με το derive API περιγράφεις τα ορίσματα ως **τύπους**, και το `clap` φτιάχνει μόνο του parsing, έλεγχο, μηνύματα λάθους και `--help`. Τα σχόλια `///` γίνονται τα κείμενα της βοήθειας.
```rust
use clap::{Parser, Subcommand};

#[derive(Parser)]
#[command(version, about = "Απλός διαχειριστής εργασιών")]
struct Cli {
    #[command(subcommand)]
    command: Commands,
}

#[derive(Subcommand)]
enum Commands {
    /// Προσθέτει νέα εργασία
    Add {
        /// Ο τίτλος της εργασίας
        title: String,
    },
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
```
- `#[derive(Parser)]` στο κεντρικό struct, `#[derive(Subcommand)]` στο enum: κάθε variant γίνεται subcommand (`Add` → `add`).
- Πεδίο χωρίς attribute = **positional** όρισμα (`add "τίτλος"`). Με `#[arg(short, long)]` γίνεται flag (`-p` / `--pending`). Ένα `bool` flag είναι `true` αν δοθεί.
- `#[command(version, about = ...)]`: το `version` το παίρνει από το `Cargo.toml`.
- Το `done abc` απορρίπτεται αυτόματα με καθαρό μήνυμα, γιατί το `id` είναι `u32`.

### 3. Το μοντέλο και το `serde`
```rust
use serde::{Deserialize, Serialize};

#[derive(Debug, Serialize, Deserialize)]
struct Task {
    id: u32,
    title: String,
    done: bool,
}
```
Δύο derive και το `Task` γράφεται/διαβάζεται σε JSON (και σε TOML, YAML κ.ά. με άλλα crates). Το `tasks.json` θα μοιάζει έτσι:
```json
[
  { "id": 1, "title": "Διάβασμα Rust", "done": true },
  { "id": 2, "title": "Ψώνια", "done": false }
]
```

### 4. Φόρτωση και αποθήκευση με `?`
```rust
use std::error::Error;
use std::fs;
use std::path::Path;

fn load(path: &Path) -> Result<Vec<Task>, Box<dyn Error>> {
    if !path.exists() {
        return Ok(Vec::new());              // πρώτη εκτέλεση: καμία εργασία
    }
    let text = fs::read_to_string(path)?;
    let tasks: Vec<Task> = serde_json::from_str(&text)?;
    Ok(tasks)
}

fn save(path: &Path, tasks: &[Task]) -> Result<(), Box<dyn Error>> {
    let json = serde_json::to_string_pretty(tasks)?;
    fs::write(path, json)?;
    Ok(())
}

fn next_id(tasks: &[Task]) -> u32 {
    let mut max = 0;
    for t in tasks {
        if t.id > max {
            max = t.id;
        }
    }
    max + 1
}
```
Το `serde_json::from_str` είναι generic: του λες τι να φτιάξει με τον τύπο της μεταβλητής (`Vec<Task>`), και ελέγχει ότι το JSON ταιριάζει σε αυτόν. Δύο διαφορετικά λάθη (`io::Error`, `serde_json::Error`) γίνονται `Box<dyn Error>` από το `?`.

### 5. Το `main`
```rust
const FILE: &str = "tasks.json";

fn main() -> Result<(), Box<dyn Error>> {
    let cli = Cli::parse();
    let path = Path::new(FILE);
    let mut tasks = load(path)?;

    match cli.command {
        Commands::Add { title } => {
            let id = next_id(&tasks);
            tasks.push(Task {
                id,
                title,
                done: false,
            });
            save(path, &tasks)?;
            println!("Προστέθηκε η εργασία #{id}");
        }
        Commands::List { pending } => {
            if tasks.is_empty() {
                println!("Καμία εργασία. Πρόσθεσε με: add \"τίτλος\"");
            }
            for t in &tasks {
                if pending && t.done {
                    continue;
                }
                let mark = if t.done { "✅" } else { "⬜" };
                println!("{mark} {:>3}  {}", t.id, t.title);
            }
        }
        Commands::Done { id } => {
            let Some(task) = tasks.iter_mut().find(|t| t.id == id) else {
                return Err(format!("Δεν υπάρχει εργασία #{id}").into());
            };
            task.done = true;
            save(path, &tasks)?;
            println!("Μπράβο! Η #{id} ολοκληρώθηκε");
        }
        Commands::Remove { id } => {
            let before = tasks.len();
            tasks.retain(|t| t.id != id);
            if tasks.len() == before {
                return Err(format!("Δεν υπάρχει εργασία #{id}").into());
            }
            save(path, &tasks)?;
            println!("Διαγράφηκε η #{id}");
        }
    }
    Ok(())
}
```
- `let ... else` (εβδ. 2): αν το `find` δώσει `None`, επιστρέφουμε λάθος.
- `format!(...).into()`: ένα `String` γίνεται `Box<dyn Error>` μέσω `From`. Γρήγορο για τώρα· στην εβδ. 4 θα το αντικαταστήσουμε με σωστό enum λαθών.
- Τα `|t| t.id == id` είναι closures. Τα εξηγούμε τη Δευτέρα της εβδ. 4, μαζί με τα iterators (`iter_mut`, `find`).

### 6. Modules (προαιρετικό αλλά καλό)
Μετέφερε το `Task`, το `load`, το `save` και το `next_id` σε `src/task.rs` (με `pub` όπου χρειάζεται) και γράψε `mod task;` + `use task::{Task, load, save, next_id};` στο `main.rs`. Θα σε βοηθήσει στο refactoring της επόμενης εβδομάδας.

## Κριτήρια επιτυχίας
- [ ] `cargo run -- --help` δείχνει τα 4 subcommands με ελληνικές περιγραφές
- [ ] `add`, `list`, `list --pending`, `done <id>`, `remove <id>` δουλεύουν
- [ ] Μετά από κάθε αλλαγή το `tasks.json` είναι έγκυρο, όμορφα μορφοποιημένο JSON
- [ ] Τα ids δεν ξαναχρησιμοποιούνται όταν σβήσεις μια εργασία από τη μέση
- [ ] `done 99` τυπώνει λάθος και βγαίνει με exit code 1 (`$LASTEXITCODE`)
- [ ] `done abc` απορρίπτεται από το `clap` πριν τρέξει ο κώδικάς σου
- [ ] Χαλασμένο `tasks.json` (σβήσε ένα `}`) δίνει μήνυμα λάθους, όχι panic
- [ ] Το `tasks.json` δεν εμφανίζεται στο `git status`
- [ ] `cargo clippy` χωρίς warnings

💡 Πρόσεξε το μήνυμα όταν το `main` επιστρέφει λάθος: `Error: "Δεν υπάρχει εργασία #99"`, με εισαγωγικά. Το Rust τυπώνει το λάθος με `Debug`. Στην εβδ. 4 το `anyhow` θα το κάνει καθαρό.

## Bonus
- Ένα `#[arg(long, default_value = "tasks.json")] file: PathBuf` στο `Cli`, ώστε να επιλέγεις αρχείο (`cargo run -- --file work.json list`).
- Subcommand `edit <id> <title>`.
- Subcommand `clear` που σβήνει όλες τις ολοκληρωμένες (`retain`).
- `Priority` enum (από την Πέμπτη) με `#[derive(clap::ValueEnum)]` και `#[arg(short, long, value_enum, default_value_t = Priority::Normal)]` στο `add`. (Το `ValueEnum` θέλει και `Clone`. Δες το παράδειγμα «enum» στο [derive tutorial του `clap`](https://docs.rs/clap/latest/clap/_derive/_tutorial/index.html).)

## Κλείσιμο της εβδομάδας
Τσέκαρε το Σ/Κ και κάνε `git add .`, `git commit -m "Εβδ. 3 – Σ/Κ"`, `git push`. Μετά λύσε το κουίζ της εβδομάδας: errors, collections, traits και generics σε 12 ερωτήσεις.
