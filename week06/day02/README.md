# Εβδ. 6 – Μέρα 2: Immediate mode: widgets, κατάσταση, events 🎛️

Χθες είδες ότι στο egui ένα κουμπί είναι ένα `if`. Σήμερα καταλαβαίνεις **γιατί**: το egui ξαναζωγραφίζει όλο το UI σε κάθε frame. Αυτό το μοντέλο λέγεται **immediate mode** και αλλάζει τον τρόπο που σκέφτεσαι την κατάσταση και τα events.

**Χρόνος:** Θεωρία 20' · Άσκηση 40'

## Θεωρία (20')

### 1. Retained vs immediate mode
| | Retained (DOM, React, Qt) | Immediate (egui) |
|---|---|---|
| Τα widgets | αντικείμενα που ζουν στη μνήμη | δεν «ζουν»: ξαναφτιάχνονται σε κάθε frame |
| Events | callbacks (`onClick`) | ελέγχεις το αποτέλεσμα: `if button.clicked()` |
| Κατάσταση | μέσα στα widgets ή σε `useState` | **μόνο** στα δικά σου δεδομένα |
| Συγχρονισμός UI ↔ δεδομένων | δική σου δουλειά | δεν υπάρχει, το UI είναι πάντα «φρέσκο» |

💡 Θυμήσου ένα PHP template: σε κάθε request το `foreach` ξαναβγάζει όλη τη λίστα από τα δεδομένα. Το egui κάνει το ίδιο, αλλά 60 φορές το δευτερόλεπτο, και μόνο όταν χρειάζεται (κίνηση ποντικιού, πλήκτρο, `request_repaint`).

### 2. Κάθε widget επιστρέφει `Response`
```rust
let resp = ui.button("Αποθήκευση");
if resp.clicked() { /* ... */ }
if resp.hovered() { /* ... */ }
resp.on_hover_text("Ctrl+S");          // tooltip
```
| Μέθοδος | Πότε είναι `true` |
|---|---|
| `clicked()` | πατήθηκε σε αυτό το frame |
| `double_clicked()` / `secondary_clicked()` | διπλό / δεξί κλικ |
| `changed()` | άλλαξε η τιμή (checkbox, slider, text edit) |
| `hovered()` | το ποντίκι είναι από πάνω |
| `lost_focus()` | έφυγε η εστίαση (π.χ. Enter σε πεδίο) |

### 3. Τα βασικά widgets
```rust
ui.heading("Ρυθμίσεις");
ui.label("Απλό κείμενο");
ui.colored_label(egui::Color32::RED, "Προσοχή!");
ui.hyperlink("https://www.egui.rs");
ui.separator();

ui.text_edit_singleline(&mut self.name);                 // &mut String
ui.add(egui::TextEdit::multiline(&mut self.notes).hint_text("Σημειώσεις..."));
ui.checkbox(&mut self.subscribe, "Θέλω newsletter");      // &mut bool
ui.add(egui::Slider::new(&mut self.volume, 0..=100).text("Ένταση"));
ui.add(egui::DragValue::new(&mut self.age).range(0..=120));
```
Πρόσεξε το μοτίβο: δίνεις `&mut` στο πεδίο σου και το widget το αλλάζει **επιτόπου**. Δεν υπάρχει `value` + `onChange` όπως σε controlled inputs του React· το `&mut` κάνει και τα δύο.

### 4. Επιλογές: radio, selectable, combo box
```rust
#[derive(PartialEq, Clone, Copy, Debug)]
enum Size { Small, Medium, Large }

ui.radio_value(&mut self.size, Size::Small, "Μικρό");
ui.radio_value(&mut self.size, Size::Medium, "Μεσαίο");
ui.selectable_value(&mut self.size, Size::Large, "Μεγάλο");

egui::ComboBox::from_label("Μέγεθος")
    .selected_text(format!("{:?}", self.size))
    .show_ui(ui, |ui| {
        ui.selectable_value(&mut self.size, Size::Small, "Μικρό");
        ui.selectable_value(&mut self.size, Size::Medium, "Μεσαίο");
        ui.selectable_value(&mut self.size, Size::Large, "Μεγάλο");
    });
```
Το enum θέλει `PartialEq` (για να ξέρει ποιο είναι επιλεγμένο). Ένα enum για κάθε «επιλογή» είναι πολύ πιο ασφαλές από strings: ο compiler σε αναγκάζει να χειριστείς κάθε περίπτωση σε `match`.

### 5. Το κλασικό λάθος του borrow checker στο UI
```rust
for task in &self.tasks {
    if ui.button("Σβήσε").clicked() {
        self.tasks.retain(|t| t.id != task.id); // ❌ E0502: mutable borrow ενώ υπάρχει immutable
    }
}
```
Δεν μπορείς να αλλάξεις το `Vec` ενώ το διατρέχεις. Η λύση στο immediate mode είναι απλή: **σημείωσε** τι πρέπει να γίνει, και κάν' το **μετά** το loop.
```rust
let mut to_delete = None;
for task in &self.tasks {
    if ui.button("Σβήσε").clicked() {
        to_delete = Some(task.id);
    }
}
if let Some(id) = to_delete {
    self.tasks.retain(|t| t.id != id);
}
```
✅ **Καλή πρακτική:** «συλλογή ενεργειών» (actions) μέσα στο loop, εφαρμογή στο τέλος. Είναι και πιο εύκολο στο testing.

### 6. Πληκτρολόγιο και input
```rust
let resp = ui.text_edit_singleline(&mut self.input);
let enter = resp.lost_focus() && ui.input(|i| i.key_pressed(egui::Key::Enter));
if enter { /* υποβολή */ }

if ui.input(|i| i.modifiers.ctrl && i.key_pressed(egui::Key::S)) { /* Ctrl+S */ }
```
Το `ui.input(|i| ...)` σου δίνει πρόσβαση στο `InputState` του frame: πλήκτρα, ποντίκι, χρόνο.

### 7. Ενεργό ή ανενεργό widget
```rust
let can_save = !self.name.trim().is_empty();
if ui.add_enabled(can_save, egui::Button::new("Αποθήκευση")).clicked() { /* ... */ }
```
Δεν χρειάζεσαι `disabled={...}` και ξεχωριστή κατάσταση: η συνθήκη υπολογίζεται σε κάθε frame από τα δεδομένα σου.

## Άσκηση (40')
1. `cargo new week06/day02/exercise --name w06d02` και `cargo add eframe`.
2. Φτιάξε μια «φόρμα εγγραφής» με πεδία: όνομα (`String`), email (`String`), ηλικία (`u32`, `DragValue` 0–120), newsletter (`bool`), συνδρομή (`enum Plan { Free, Pro, Team }` με `ComboBox`).
3. Το κουμπί «Εγγραφή» να είναι ενεργό μόνο αν το όνομα δεν είναι κενό και το email περιέχει `@` (`add_enabled`).
4. Όταν πατηθεί, πρόσθεσε τον χρήστη σε `users: Vec<User>` και καθάρισε τα πεδία. Το Enter στο πεδίο email να κάνει το ίδιο.
5. Κάτω από τη φόρμα δείξε τη λίστα των χρηστών με ένα κουμπί «Σβήσε» στον καθένα, με το μοτίβο της ενότητας 5.
6. Πρόσθεσε tooltip (`on_hover_text`) στο κουμπί «Εγγραφή» που εξηγεί γιατί είναι ανενεργό.
7. Πρόσθεσε ένα `Slider` «Μέγεθος γραμμάτων» (10–30) και εφάρμοσέ το στη λίστα με `egui::RichText::new(&user.name).size(self.font_size)`.
8. **Bonus:** μέτρα πόσες φορές καλείται η `ui` (ένας μετρητής `frames: u64` που αυξάνεται σε κάθε κλήση) και δείξ' το. Κούνησε το ποντίκι και άφησέ το ακίνητο: τι παρατηρείς;

Τρέξιμο: `cargo run` μέσα στο `week06/day02/exercise`

## Κλείσιμο της μέρας
Τσέκαρε τη μέρα (κουτάκι παρακάτω) και κάνε `git add .`, `git commit -m "Εβδ. 6 – Μέρα 2"`, `git push`.
