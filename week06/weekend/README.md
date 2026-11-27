# Εβδ. 6 – Σαββατοκύριακο: Το Task tracker με γραφικό περιβάλλον 🖥️

Το Task tracker έχει ήδη καθαρό πυρήνα (`TaskList`, `JsonStore`, `TaskError` στο `lib.rs`) και ένα CLI. Σήμερα το κάνεις cargo **workspace** με τρία crates, και φτιάχνεις ένα παράθυρο με egui που χρησιμοποιεί **τον ίδιο** πυρήνα και το ίδιο `tasks.json` με το CLI. Είναι η ίδια ιδέα που θα εφαρμόσεις στις «Ταινίες»: λογική μία φορά, πολλά UI.

**Χρόνος:** 1 ώρα.

## Τι φτιάχνεις
```
projects/task-tracker/
├── Cargo.toml          ← [workspace]: members = core, cli, gui
├── Cargo.lock          ← ένα για όλα
├── tasks.json          ← κοινό για CLI και GUI (στο .gitignore)
├── core/               ← package "task-tracker-core" (lib): το παλιό src/lib.rs + tests/
├── cli/                ← package "task-tracker-cli" (bin "task-tracker"): το παλιό src/main.rs
└── gui/                ← package "task-tracker-gui" (bin): ΝΕΟ, με eframe
```
Γιατί workspace και όχι τρία ξεχωριστά projects; Ένα `Cargo.lock` (ίδιες εκδόσεις παντού), ένα `cargo test` για όλα, και το `core` δεν χρειάζεται να δημοσιευτεί πουθενά: τα άλλα δύο το βρίσκουν με `path`.

## Βήματα

### 1. Μετακίνηση αρχείων
Μέσα στο `projects/task-tracker` (κάνε πρώτα commit, για να έχεις πού να γυρίσεις):
```powershell
New-Item -ItemType Directory core, cli
Move-Item Cargo.toml core/Cargo.toml
Move-Item src core/src
Move-Item tests core/tests
New-Item -ItemType Directory cli/src
Move-Item core/src/main.rs cli/src/main.rs
```
Το `Cargo.lock`, το `tasks.json` και το `.gitignore` μένουν στη ρίζα του project.

### 2. Το root `Cargo.toml`
Φτιάξε νέο `projects/task-tracker/Cargo.toml`:
```toml
[workspace]
resolver = "3"
members = ["core", "cli"]
```
(Το `gui` θα το προσθέσει μόνο του το `cargo new` στο βήμα 5.)

### 3. Το `core`
Στο `core/Cargo.toml` άλλαξε το `name = "task-tracker"` σε `name = "task-tracker-core"`. Μετά, μέσα στο `core/`, βγάλε ό,τι ανήκει μόνο στο CLI:
```powershell
cargo remove clap anyhow
```
Το όνομα του crate στον κώδικα γίνεται `task_tracker_core`. Αντικατάστησε το `task_tracker::` με `task_tracker_core::` στο doc test του `core/src/lib.rs` και στο `use` του `core/tests/store.rs`.

Και μια μικρή προσθήκη που θα χρειαστεί το GUI (ένα checkbox πρέπει να μπορεί και να «ξε-τσεκάρει»). Στο `impl TaskList`:
```rust
pub fn set_done(&mut self, id: u32, done: bool) -> Result<()> {
    let task = self
        .tasks
        .iter_mut()
        .find(|t| t.id == id)
        .ok_or(TaskError::NotFound(id))?;
    task.done = done;
    Ok(())
}

pub fn complete(&mut self, id: u32) -> Result<()> {
    self.set_done(id, true)
}
```
Πρόσθεσε κι ένα unit test `set_done_false_reopens_task` (ολοκλήρωσε, ξανάνοιξε, έλεγξε ότι εμφανίζεται στο `pending()`).

### 4. Το `cli`
Φτιάξε `cli/Cargo.toml`:
```toml
[package]
name = "task-tracker-cli"
version = "0.1.0"
edition = "2024"

[[bin]]
name = "task-tracker"     # το .exe κρατάει το παλιό του όνομα
path = "src/main.rs"

[dependencies]
```
Μέσα στο `cli/`:
```powershell
cargo add clap --features derive
cargo add anyhow
cargo add task-tracker-core --path ../core
```
Στο `cli/src/main.rs` άλλαξε το `use task_tracker::JsonStore;` σε `use task_tracker_core::JsonStore;`. Από τη ρίζα του project: `cargo run -p task-tracker-cli -- list`. Αν δουλεύει, η μεταφορά πέτυχε.

### 5. Το `gui`
Από τη ρίζα του project:
```powershell
cargo new gui --name task-tracker-gui
cd gui
cargo add eframe
cargo add task-tracker-core --path ../core
```
Το `cargo new` πρόσθεσε το `"gui"` στα `members` του root `Cargo.toml`: έλεγξέ το.

### 6. `gui/src/main.rs`
```rust
use eframe::egui;
use task_tracker_core::{JsonStore, TaskList};

#[derive(PartialEq, Clone, Copy)]
enum Filter {
    All,
    Pending,
    Done,
}

struct TaskApp {
    store: JsonStore,
    list: TaskList,
    new_title: String,
    filter: Filter,
    error: Option<String>,
    read_only: bool, // αν το αρχείο δεν φορτώθηκε, ΔΕΝ το πατάμε με άδεια λίστα
}

impl TaskApp {
    fn new(store: JsonStore) -> Self {
        let (list, error, read_only) = match store.load() {
            Ok(list) => (list, None, false),
            Err(e) => (TaskList::new(), Some(format!("Δεν φορτώθηκε το tasks.json: {e}")), true),
        };
        Self { store, list, new_title: String::new(), filter: Filter::All, error, read_only }
    }

    /// Τρέχει μια αλλαγή στη λίστα και αποθηκεύει, ή δείχνει το λάθος.
    fn apply(&mut self, change: impl FnOnce(&mut TaskList) -> task_tracker_core::Result<()>) {
        if self.read_only {
            return;
        }
        let result = change(&mut self.list).and_then(|()| self.store.save(&self.list));
        self.error = result.err().map(|e| e.to_string());
    }

    fn add_task(&mut self) {
        let title = std::mem::take(&mut self.new_title);
        self.apply(|list| list.add(&title).map(|_id| ()));
    }
}

impl eframe::App for TaskApp {
    fn ui(&mut self, ui: &mut egui::Ui, _frame: &mut eframe::Frame) {
        egui::Panel::top("add").show(ui, |ui| {
            ui.add_space(6.0);
            ui.horizontal(|ui| {
                let edit = ui.add_enabled(
                    !self.read_only,
                    egui::TextEdit::singleline(&mut self.new_title).hint_text("Νέα εργασία..."),
                );
                let enter = edit.lost_focus() && ui.input(|i| i.key_pressed(egui::Key::Enter));
                let clicked = ui.add_enabled(!self.read_only, egui::Button::new("Προσθήκη")).clicked();
                if clicked || enter {
                    self.add_task();
                    edit.request_focus();
                }
            });
            ui.horizontal(|ui| {
                ui.radio_value(&mut self.filter, Filter::All, "Όλες");
                ui.radio_value(&mut self.filter, Filter::Pending, "Εκκρεμείς");
                ui.radio_value(&mut self.filter, Filter::Done, "Ολοκληρωμένες");
            });
            ui.add_space(6.0);
        });

        egui::Panel::bottom("status").show(ui, |ui| {
            if let Some(err) = &self.error {
                ui.colored_label(egui::Color32::RED, err.as_str());
            } else {
                let total = self.list.iter().count();
                let pending = self.list.pending().count();
                ui.label(format!("{total} εργασίες · {pending} εκκρεμείς"));
            }
        });

        egui::CentralPanel::default().show(ui, |ui| {
            let mut toggle: Option<(u32, bool)> = None;
            let mut delete: Option<u32> = None;

            egui::ScrollArea::vertical().auto_shrink(false).show(ui, |ui| {
                let visible = self.list.iter().filter(|t| match self.filter {
                    Filter::All => true,
                    Filter::Pending => !t.done,
                    Filter::Done => t.done,
                });
                for task in visible {
                    ui.horizontal(|ui| {
                        let mut done = task.done;
                        if ui.checkbox(&mut done, task.title.as_str()).changed() {
                            toggle = Some((task.id, done));
                        }
                        if ui.small_button("Σβήσε").clicked() {
                            delete = Some(task.id);
                        }
                    });
                }
            });

            // Οι αλλαγές ΜΕΤΑ το loop: τώρα κανείς δεν δανείζεται τη λίστα.
            if let Some((id, done)) = toggle {
                self.apply(|list| list.set_done(id, done));
            }
            if let Some(id) = delete {
                self.apply(|list| list.remove(id).map(|_task| ()));
            }
        });
    }
}

fn main() -> eframe::Result {
    let options = eframe::NativeOptions {
        viewport: egui::ViewportBuilder::default()
            .with_title("Task tracker")
            .with_inner_size([420.0, 520.0])
            .with_min_inner_size([320.0, 300.0]),
        ..Default::default()
    };
    let store = JsonStore::new("tasks.json");
    eframe::run_native(
        "task-tracker-gui",
        options,
        Box::new(|_cc| Ok(Box::new(TaskApp::new(store)))),
    )
}
```
Από τη ρίζα του project: `cargo run -p task-tracker-gui`. Πρόσθεσε μια εργασία από το GUI, κλείσε το, και τρέξε `cargo run -p task-tracker-cli -- list`: θα τη δεις.

Τρία σημεία που αξίζει να προσέξεις:
- Το `apply` δέχεται ένα **closure** με την αλλαγή. Έτσι η αποθήκευση και ο χειρισμός λάθους γράφονται μία φορά, όχι σε κάθε κουμπί.
- Το `read_only`: αν το `tasks.json` είναι χαλασμένο, το GUI δείχνει το λάθος και **δεν** το αντικαθιστά με άδεια λίστα. Ένα UI που «τρώει» δεδομένα σιωπηλά είναι χειρότερο από ένα που δεν ανοίγει.
- Το `std::mem::take(&mut self.new_title)` παίρνει το `String` και αφήνει άδειο στη θέση του: καθαρίζει το πεδίο και μας δίνει τον τίτλο με μία κίνηση.

### 7. CI
Το workflow της εβδ. 4 τρέχει ήδη στο `projects/task-tracker`, που τώρα είναι η ρίζα του workspace. Σε virtual manifest, `cargo test` / `cargo clippy` τρέχουν για **όλα** τα members. Το `gui` όμως στο Linux χρειάζεται βιβλιοθήκες συστήματος. Πρόσθεσε πριν το «Clippy» το βήμα που προτείνει το [README του egui](https://github.com/emilk/egui#demo):
```yaml
      - name: Linux dependencies για eframe
        run: sudo apt-get update && sudo apt-get install -y libclang-dev libgtk-3-dev libxcb-render0-dev libxcb-shape0-dev libxcb-xfixes0-dev libxkbcommon-dev libssl-dev
```
Το `Swatinem/rust-cache` με `workspaces: "projects/task-tracker -> ../../target"` μένει όπως ήταν.

## Κριτήρια επιτυχίας
- [ ] `cargo test` στο `projects/task-tracker` τρέχει τα tests του `core` (unit, integration, doc) και περνάει
- [ ] `cargo run -p task-tracker-cli -- add "Από CLI"` και `cargo run -p task-tracker-gui` δείχνουν τις ίδιες εργασίες
- [ ] Το checkbox ολοκληρώνει **και** ξανανοίγει εργασία· η αλλαγή φαίνεται στο CLI
- [ ] Το φίλτρο «Εκκρεμείς / Ολοκληρωμένες» δουλεύει
- [ ] Κενός τίτλος δείχνει «ο τίτλος δεν μπορεί να είναι κενός» στο κάτω panel
- [ ] Χαλασμένο `tasks.json`: το GUI ανοίγει, δείχνει το λάθος, και το αρχείο **δεν** αλλάζει
- [ ] Το `core` δεν έχει ούτε `clap` ούτε `eframe` στις dependencies του
- [ ] `cargo clippy --all-targets -- -D warnings` χωρίς λάθη, και το workflow στο GitHub είναι πράσινο ✅

## Bonus
- Διπλό κλικ στον τίτλο για επεξεργασία επιτόπου (θέλει `rename` στο `core`, με test).
- Αποθήκευση του φίλτρου και του μεγέθους παραθύρου με το feature `persistence` (Μ4).
- Μενού «Αρχείο → Άνοιγμα...» με το crate `rfd` (native διάλογος αρχείων) για να διαλέγεις άλλο `.json`.
- Επιβεβαίωση πριν τη διαγραφή με `egui::Window` (Μ3).

## Κλείσιμο της εβδομάδας
Τσέκαρε το Σ/Κ και κάνε `git add .`, `git commit -m "Εβδ. 6 – Σ/Κ"`, `git push`. Μετά λύσε το κουίζ της εβδομάδας: immediate mode, layout, persistence και background εργασίες σε 12 ερωτήσεις. Την επόμενη εβδομάδα: Tauri 2 και οι «Ταινίες» με React.
