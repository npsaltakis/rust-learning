# Εβδ. 6 – Μέρα 5: Background εργασίες χωρίς να «παγώνει» το UI ⏳

Η `ui` καλείται σε κάθε frame. Αν μέσα της κάνεις ένα HTTP request 2 δευτερολέπτων, το παράθυρο παγώνει για 2 δευτερόλεπτα: δεν σέρνεται, δεν ζωγραφίζεται, και τα Windows γράφουν «(Δεν αποκρίνεται)». Σήμερα ενώνουμε όσα έμαθες την εβδ. 5 (threads, channels, async) με το egui.

**Χρόνος:** Θεωρία 20' · Άσκηση 40'

## Θεωρία (20')

### 1. Ο κανόνας
```rust
// ❌ ΠΟΤΕ μέσα στην ui:
if ui.button("Φόρτωσε").clicked() {
    std::thread::sleep(std::time::Duration::from_secs(2)); // ή reqwest, ή μεγάλο αρχείο
}
```
Το μοτίβο είναι πάντα το ίδιο:
1. Το κουμπί **ξεκινάει** εργασία σε άλλο thread και κρατάει έναν `Receiver`.
2. Σε κάθε frame το app **ρωτάει** με `try_recv()` αν ήρθε κάτι (δεν περιμένει ποτέ).
3. Όταν το thread τελειώσει, στέλνει το αποτέλεσμα και καλεί **`ctx.request_repaint()`**, ώστε το egui να ξυπνήσει και να το δείξει.

### 2. Γιατί το `request_repaint()`;
Το egui δεν ζωγραφίζει συνέχεια: ζωγραφίζει όταν συμβαίνει κάτι (ποντίκι, πλήκτρο). Αν το αποτέλεσμα έρθει ενώ ο χρήστης δεν αγγίζει τίποτα, η `ui` δεν θα ξανακληθεί, και το αποτέλεσμα θα φανεί μόνο όταν κουνήσει το ποντίκι. Το `egui::Context` είναι `Clone + Send + Sync`, οπότε στέλνεις ένα αντίγραφό του στο thread και ζητάς ξαναζωγράφισμα από εκεί.

### 3. Πλήρες παράδειγμα με `std::thread` + channel
```rust
use std::sync::mpsc::{self, Receiver, TryRecvError};
use std::thread;
use std::time::Duration;
use eframe::egui;

enum Msg {
    Progress(u32),
    Done(u64),
}

#[derive(Default)]
struct WorkerApp {
    rx: Option<Receiver<Msg>>,   // Some = τρέχει εργασία
    progress: u32,
    result: Option<u64>,
}

impl WorkerApp {
    fn start(&mut self, ctx: &egui::Context) {
        let (tx, rx) = mpsc::channel();
        self.rx = Some(rx);
        self.progress = 0;
        self.result = None;
        let ctx = ctx.clone();
        thread::spawn(move || {
            let mut sum = 0u64;
            for step in 1..=100u32 {
                thread::sleep(Duration::from_millis(30)); // «βαριά» δουλειά
                sum += u64::from(step);
                if tx.send(Msg::Progress(step)).is_err() {
                    return; // ο Receiver χάθηκε (π.χ. έκλεισε το app): σταματάμε
                }
                ctx.request_repaint();
            }
            let _ = tx.send(Msg::Done(sum));
            ctx.request_repaint();
        });
    }

    fn poll(&mut self) {
        let Some(rx) = &self.rx else { return };
        let mut finished = false;
        loop {
            match rx.try_recv() {
                Ok(Msg::Progress(p)) => self.progress = p,
                Ok(Msg::Done(sum)) => self.result = Some(sum),
                Err(TryRecvError::Empty) => break,
                Err(TryRecvError::Disconnected) => {
                    finished = true; // το thread τελείωσε και έκλεισε το κανάλι
                    break;
                }
            }
        }
        if finished {
            self.rx = None;
        }
    }
}

impl eframe::App for WorkerApp {
    fn logic(&mut self, _ctx: &egui::Context, _frame: &mut eframe::Frame) {
        self.poll(); // τρέχει πριν από κάθε ui, χωρίς να σχεδιάζει
    }

    fn ui(&mut self, ui: &mut egui::Ui, _frame: &mut eframe::Frame) {
        egui::CentralPanel::default().show(ui, |ui| {
            let running = self.rx.is_some();
            if ui.add_enabled(!running, egui::Button::new("Ξεκίνα")).clicked() {
                self.start(ui.ctx());
            }
            if running {
                ui.horizontal(|ui| {
                    ui.spinner();
                    ui.label("Δουλεύω...");
                });
            }
            ui.add(egui::ProgressBar::new(self.progress as f32 / 100.0).show_percentage());
            if let Some(sum) = self.result {
                ui.label(format!("Αποτέλεσμα: {sum}"));
            }
        });
    }
}
```
- Η `logic` (eframe 0.34+) είναι το σωστό σημείο για «διάβασε μηνύματα, ενημέρωσε κατάσταση». Αν προτιμάς, το `self.poll()` μπορεί να μπει και στην αρχή της `ui`.
- Το `while let Ok(..) = rx.try_recv()` θα «έτρωγε» και το `Disconnected`, γι' αυτό το `match`: θέλουμε να ξέρουμε πότε τελείωσε.
- 💡 Το `Msg` enum είναι σαν τα actions ενός Redux reducer: ένας τύπος για κάθε είδος ενημέρωσης.

### 4. Async (π.χ. `reqwest`) μέσα σε egui
Το egui δεν έχει async runtime. Φτιάχνεις ένα `tokio` runtime, το κρατάς στο app, και στέλνεις εργασίες σε αυτό:
```powershell
cargo add tokio --features rt-multi-thread
```
```rust
struct SearchApp {
    rt: tokio::runtime::Runtime,
    rx: Option<Receiver<Result<Vec<String>, String>>>,
    // ...
}

fn start_search(&mut self, ctx: &egui::Context, query: String) {
    let (tx, rx) = mpsc::channel();
    self.rx = Some(rx);
    let ctx = ctx.clone();
    self.rt.spawn(async move {
        let result = fake_search(&query).await.map_err(|e| e.to_string());
        let _ = tx.send(result);
        ctx.request_repaint();
    });
}
```
Το runtime το φτιάχνεις μία φορά: `rt: tokio::runtime::Runtime::new().expect("tokio runtime")`. Το `Sender` του `std::sync::mpsc` δουλεύει και μέσα σε async (το `send` δεν μπλοκάρει).

### 5. Εναλλακτική: `poll-promise`
Το crate [`poll-promise`](https://docs.rs/poll-promise) (από τον δημιουργό του egui) τυλίγει το μοτίβο σε έναν τύπο:
```rust
use poll_promise::Promise;

let promise = Promise::spawn_thread("slow", || slow_computation());
// σε κάθε frame:
match promise.ready() {
    Some(value) => { ui.label(format!("{value}")); }
    None => { ui.spinner(); }
}
```
Βολικό για «ένα αίτημα, ένα αποτέλεσμα». Για πρόοδο ή πολλά μηνύματα, το channel είναι πιο ευέλικτο. Το `poll-promise` έχει και feature `tokio` για async εργασίες· δες τα docs του για την έκδοση που θα πάρεις.

### 6. Περιοδική ανανέωση
```rust
ui.label(format!("{:?}", std::time::SystemTime::now()));
ui.ctx().request_repaint_after(std::time::Duration::from_secs(1)); // ρολόι, χωρίς να «καίει» CPU
```

✅ **Καλή πρακτική:** μην καλείς `request_repaint()` σε κάθε frame «για σιγουριά». Το app θα ζωγραφίζει συνέχεια και θα τρώει μπαταρία. Ζήτα ξαναζωγράφισμα **μόνο** όταν άλλαξε κάτι.

## Άσκηση (40')
1. `cargo new week06/day05/exercise --name w06d05` και `cargo add eframe`.
2. Γράψε πρώτα τη **λάθος** εκδοχή: κουμπί που κάνει `thread::sleep(3s)` μέσα στην `ui`. Πάτα το και δοκίμασε να σύρεις το παράθυρο.
3. Ξαναγράψ' το με το μοτίβο της ενότητας 3: thread, `Msg::Progress` / `Msg::Done`, `ProgressBar`, spinner.
4. Βγάλε τα `ctx.request_repaint()` από το thread. Πάτα «Ξεκίνα» και μην αγγίξεις το ποντίκι: τι βλέπεις; Ξαναβάλ' τα.
5. Πρόσθεσε κουμπί «Ακύρωση»: κράτα ένα `Arc<AtomicBool>` (εβδ. 5, Μ2) που το thread ελέγχει σε κάθε βήμα και σταματάει αν είναι `true`.
6. Πρόσθεσε ένα ρολόι στο κάτω panel με `request_repaint_after(1s)`.
7. Κλείσε το παράθυρο ενώ τρέχει εργασία: το thread σταματάει όταν το `send` αποτύχει. Επιβεβαίωσέ το με ένα `eprintln!` πριν το `return`.
8. **Bonus:** σύνδεσε το `movies-core` του Σ/Κ της εβδ. 5: `cargo add movies-core --path ../../../projects/movies/movies-core`, `cargo add tokio --features rt-multi-thread`, `cargo add dotenvy`. Φτιάξε πεδίο αναζήτησης που καλεί `TmdbClient::search` μέσα σε `rt.spawn(...)` (ενότητα 4) και δείχνει τους τίτλους σε `ScrollArea`.

Τρέξιμο: `cargo run` μέσα στο `week06/day05/exercise`

## Κλείσιμο της μέρας
Τσέκαρε τη μέρα (κουτάκι παρακάτω) και κάνε `git add .`, `git commit -m "Εβδ. 6 – Μέρα 5"`, `git push`.
