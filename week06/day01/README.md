# Εβδ. 6 – Μέρα 1: GUI στη Rust: egui, iced, Slint, Tauri, Dioxus. Το πρώτο παράθυρο με `eframe` 🪟

Ξέρεις πλέον αρκετή Rust για να φτιάξεις εφαρμογές με παράθυρα. Η Rust δεν έχει «επίσημο» GUI toolkit· έχει αρκετά, με πολύ διαφορετική φιλοσοφία. Σήμερα τα βλέπουμε όλα σε έναν πίνακα, και ανοίγουμε το πρώτο μας παράθυρο με το **egui**, το πιο γρήγορο για να ξεκινήσεις.

**Χρόνος:** Θεωρία 20' · Άσκηση 40'

## Θεωρία (20')

### 1. Ο χάρτης
| Toolkit | UI γραμμένο σε | Μοντέλο | Mobile | Πότε |
|---|---|---|---|---|
| **egui** (`eframe`) | Rust | immediate mode | πειραματικό | εργαλεία, dashboards, debug panels, γρήγορα desktop apps |
| **iced** | Rust | Elm (message → update → view) | όχι ακόμα σταθερά | «καθαρή» αρχιτεκτονική τύπου Redux |
| **Slint** | δική του γλώσσα `.slint` | δηλωτικό, σαν QML | ναι (Android) | embedded, native look (εβδ. 8) |
| **Tauri 2** | HTML/CSS/JS (React) + Rust backend | webview | **ναι**, Android & iOS | apps με web UI (εβδ. 7–9) |
| **Dioxus** | Rust με `rsx!` | σαν React (components, signals) | ναι | ένας κώδικας για όλα (εβδ. 11) |

💡 Αν ξέρεις React, το Tauri και το Dioxus θα σου φανούν οικεία. Το egui είναι **διαφορετικό** και γι' αυτό αξίζει να το μάθεις: σε κάνει να καταλάβεις πώς ζωγραφίζεται ένα UI.

### 2. `egui` και `eframe`
- **`egui`**: η βιβλιοθήκη των widgets (κουμπιά, πεδία, panels). Δεν ξέρει τίποτα από παράθυρα.
- **`eframe`**: το «πλαίσιο» που ανοίγει παράθυρο (μέσω `winit`), ζωγραφίζει με GPU (`wgpu` ή `glow`) και τρέχει το egui σε Windows, macOS, Linux και web (WASM).
```powershell
cargo add eframe
```
Το `eframe` κάνει re-export το `egui`, άρα γράφεις `use eframe::egui;` και δεν χρειάζεσαι δεύτερη dependency.

⚠️ Το πρώτο build θα πάρει μερικά λεπτά (εκατοντάδες crates). Χάρη στο κοινό `target/` του repo, γίνεται μία φορά για όλη την εβδομάδα.

### 3. Το ελάχιστο πρόγραμμα
```rust
use eframe::egui;

fn main() -> eframe::Result {
    let options = eframe::NativeOptions {
        viewport: egui::ViewportBuilder::default()
            .with_title("Γεια σου, egui")
            .with_inner_size([400.0, 300.0]),
        ..Default::default()
    };
    eframe::run_native(
        "w06d01",                                   // όνομα app (και για αποθήκευση ρυθμίσεων)
        options,
        Box::new(|_cc| Ok(Box::new(HelloApp::default()))),
    )
}

#[derive(Default)]
struct HelloApp {
    clicks: u32,
}

impl eframe::App for HelloApp {
    fn ui(&mut self, ui: &mut egui::Ui, _frame: &mut eframe::Frame) {
        egui::CentralPanel::default().show(ui, |ui| {
            ui.heading("Το πρώτο μου παράθυρο 🦀");
            if ui.button("Πάτα με").clicked() {
                self.clicks += 1;
            }
            ui.label(format!("Πατήθηκε {} φορές", self.clicks));
        });
    }
}
```

### 4. Τα κομμάτια ένα-ένα
- `eframe::run_native(name, options, app_creator)`: ανοίγει το παράθυρο και **μπλοκάρει** μέχρι να κλείσει. Επιστρέφει `eframe::Result` (σφάλμα αν, π.χ., δεν στήθηκε η GPU).
- `NativeOptions`: ρυθμίσεις του native παραθύρου. Το `viewport` (τύπου `ViewportBuilder`) ορίζει τίτλο, μέγεθος, ελάχιστο μέγεθος, εικονίδιο.
- Το τρίτο όρισμα είναι ένα closure («app creator») που παίρνει `&eframe::CreationContext` και επιστρέφει **`Result`** με το app σε `Box`. Γι' αυτό το `Ok(Box::new(...))`. Εκεί μέσα, αργότερα, θα ρυθμίσουμε γραμματοσειρές και θα φορτώσουμε αποθηκευμένη κατάσταση.
- `impl eframe::App`: το trait του app σου. Η μόνη υποχρεωτική μέθοδος είναι η **`ui`**, που καλείται σε κάθε frame.

🆕 **Προσοχή στα παλιά tutorials.** Μέχρι το eframe 0.33 το trait είχε `fn update(&mut self, ctx: &egui::Context, frame: &mut eframe::Frame)` και τα panels γράφονταν `CentralPanel::default().show(ctx, ...)`, `SidePanel::left(...)`, `TopBottomPanel::top(...)`. Από το **0.34** (Μάρτιος 2026) η `update` αντικαταστάθηκε από τη **`ui(&mut self, ui: &mut egui::Ui, frame)`** (και την προαιρετική `logic(&mut self, ctx, frame)` για δουλειά χωρίς σχεδίαση), και τα panels παίρνουν `ui`. Αυτό το μάθημα ακολουθεί το **eframe 0.37**. Αν το `cargo add` σού φέρει άλλη έκδοση και κάτι δεν κάνει compile, κοίτα το [CHANGELOG του eframe](https://github.com/emilk/egui/blob/main/crates/eframe/CHANGELOG.md) και το [docs.rs/eframe](https://docs.rs/eframe).

### 5. Πού είναι το `Context`;
Το `egui::Context` είναι η «καρδιά» του egui: κρατάει ρυθμίσεις, γραμματοσειρές, input, και αποφασίζει πότε ξαναζωγραφίζεται το παράθυρο. Μέσα στην `ui` το βρίσκεις με `ui.ctx()`:
```rust
let dark = ui.ctx().theme() == egui::Theme::Dark;
ui.ctx().request_repaint(); // «ζωγράφισε ξανά», θα το χρειαστούμε τη Μέρα 5
```
Το `Context` είναι φθηνό στο `clone()` (εσωτερικά `Arc`) και μπορεί να σταλεί σε άλλα threads.

### 6. Το ίδιο app σε TypeScript/React, για σύγκριση
```tsx
function HelloApp() {
  const [clicks, setClicks] = useState(0);
  return (<>
    <h1>Το πρώτο μου παράθυρο</h1>
    <button onClick={() => setClicks(clicks + 1)}>Πάτα με</button>
    <p>Πατήθηκε {clicks} φορές</p>
  </>);
}
```
Στο React δηλώνεις UI και callbacks. Στο egui απλώς **ρωτάς** «πατήθηκε το κουμπί σε αυτό το frame;» με ένα `if`. Δεν υπάρχουν callbacks, ούτε `useState`: η κατάσταση είναι τα πεδία του struct σου. Αύριο εξηγούμε γιατί αυτό δουλεύει.

✅ **Καλή πρακτική:** κράτα την κατάσταση στο struct του app και την `ui` «λεπτή»: διαβάζει πεδία, σχεδιάζει widgets, αλλάζει πεδία. Βαριά δουλειά **ποτέ** μέσα στην `ui` (Μέρα 5).

## Άσκηση (40')
1. `cargo new week06/day01/exercise --name w06d01` και `cargo add eframe`. Τρέξε μία φορά `cargo build` και πήγαινε να φτιάξεις καφέ.
2. Γράψε το `HelloApp` από την ενότητα 3 και τρέξ' το.
3. Άλλαξε το μέγεθος του παραθύρου σε 500×350 και πρόσθεσε `.with_min_inner_size([300.0, 200.0])`. Δοκίμασε να το μικρύνεις.
4. Πρόσθεσε δεύτερο κουμπί «Μηδενισμός» που κάνει το `clicks = 0`.
5. Πρόσθεσε πεδίο `name: String` και `ui.text_edit_singleline(&mut self.name)`. Δείξε από κάτω `Γεια σου, {name}!` μόνο αν το όνομα δεν είναι κενό. Γράψε ελληνικά στο πεδίο.
6. Δείξε με `ui.label` αν το θέμα είναι σκοτεινό ή φωτεινό (`ui.ctx().theme()`).
7. Πρόσθεσε κουμπί «Έξοδος» που κλείνει το παράθυρο με `ui.ctx().send_viewport_cmd(egui::ViewportCommand::Close);`.
8. **Bonus:** τρέξε `cargo build --release` και δες το μέγεθος του `.exe` στο `target/release/`. Σύγκρινέ το με ένα Electron app (~100MB+).

Τρέξιμο: `cargo run` μέσα στο `week06/day01/exercise`

## Κλείσιμο της μέρας
Τσέκαρε τη μέρα (κουτάκι παρακάτω) και κάνε `git add .`, `git commit -m "Εβδ. 6 – Μέρα 1"`, `git push`.
