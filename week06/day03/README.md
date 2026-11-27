# Εβδ. 6 – Μέρα 3: Layout: panels, grids, scroll, παράθυρα 📐

Μια πραγματική εφαρμογή έχει μενού πάνω, λίστα αριστερά, λεπτομέρειες στη μέση και γραμμή κατάστασης κάτω. Στο CSS θα το έκανες με grid ή flexbox. Στο egui το κάνεις με **panels** και λίγα βασικά «κουτιά». Σήμερα στήνεις τον σκελετό μιας εφαρμογής δύο στηλών.

**Χρόνος:** Θεωρία 20' · Άσκηση 40'

## Θεωρία (20')

### 1. Panels: ο σκελετός του παραθύρου
```rust
fn ui(&mut self, ui: &mut egui::Ui, _frame: &mut eframe::Frame) {
    egui::Panel::top("menu").show(ui, |ui| {
        ui.heading("Η εφαρμογή μου");
    });
    egui::Panel::bottom("status").show(ui, |ui| {
        ui.label("Έτοιμο");
    });
    egui::Panel::left("list").resizable(true).default_size(200.0).show(ui, |ui| {
        ui.label("Λίστα");
    });
    egui::CentralPanel::default().show(ui, |ui| {   // ΠΑΝΤΑ τελευταίο
        ui.label("Λεπτομέρειες");
    });
}
```
- `Panel::top / bottom / left / right(id)`: κάθε panel «κόβει» ένα κομμάτι από τον χώρο που μένει. Το πρώτο που προσθέτεις είναι το εξωτερικό.
- Το `id` (π.χ. `"list"`) πρέπει να είναι μοναδικό ανάμεσα στα panels του ίδιου γονέα. Το egui το χρησιμοποιεί για να θυμάται π.χ. το πλάτος που έσυρες.
- Το `CentralPanel` παίρνει ό,τι περισσέψει και μπαίνει **τελευταίο**.
- `resizable`, `default_size`, `min_size`, `max_size`, `exact_size`: το «size» είναι πλάτος για left/right και ύψος για top/bottom.

🆕 Σε παλιότερα tutorials θα δεις `SidePanel::left(...)` και `TopBottomPanel::top(...)`. Από το egui 0.34 έγιναν ένα: `egui::Panel`.

### 2. Οριζόντια, κάθετα, στοίχιση
```rust
ui.horizontal(|ui| {
    ui.label("Αναζήτηση:");
    ui.text_edit_singleline(&mut self.query);
    if ui.button("🔍").clicked() { /* ... */ }
});

ui.vertical_centered(|ui| ui.heading("Κεντραρισμένο"));

ui.with_layout(egui::Layout::right_to_left(egui::Align::Center), |ui| {
    ui.button("Ακύρωση");
    ui.button("OK");             // δεξιά προς αριστερά: το OK μπαίνει αριστερά από το Ακύρωση
});
```
Το default layout του `Ui` είναι από πάνω προς τα κάτω (σαν `display: block`). Το `horizontal` είναι σαν `display: flex` σε γραμμή.

### 3. `Grid`: φόρμες και πίνακες
```rust
egui::Grid::new("form").num_columns(2).striped(true).show(ui, |ui| {
    ui.label("Όνομα:");
    ui.text_edit_singleline(&mut self.name);
    ui.end_row();

    ui.label("Email:");
    ui.text_edit_singleline(&mut self.email);
    ui.end_row();
});
```
Κάθε widget πάει στο επόμενο κελί, το `end_row()` αλλάζει γραμμή. Οι στήλες παίρνουν αυτόματα το πλάτος του μεγαλύτερου κελιού. Για πολλά widgets σε ένα κελί, βάλ' τα σε `ui.horizontal(...)`.

### 4. `ScrollArea`
```rust
egui::ScrollArea::vertical().show(ui, |ui| {
    for item in &self.items {
        ui.label(item);
    }
});
```
- Χωρίς `ScrollArea`, ό,τι δεν χωράει απλώς κόβεται.
- `.auto_shrink(false)` για να πιάνει όλο τον διαθέσιμο χώρο ακόμα κι αν έχει λίγα στοιχεία.
- `.stick_to_bottom(true)` για logs και chat: μένει κάτω όσο έρχονται νέες γραμμές.
- 💡 Για χιλιάδες γραμμές υπάρχει το `show_rows(ui, row_height, total_rows, |ui, range| ...)`, που σχεδιάζει μόνο όσες φαίνονται.

### 5. Μενού
```rust
egui::Panel::top("menu").show(ui, |ui| {
    egui::MenuBar::new().ui(ui, |ui| {
        ui.menu_button("Αρχείο", |ui| {
            if ui.button("Νέο").clicked() { /* ... */ }
            if ui.button("Έξοδος").clicked() {
                ui.ctx().send_viewport_cmd(egui::ViewportCommand::Close);
            }
        });
        ui.menu_button("Βοήθεια", |ui| {
            if ui.button("Σχετικά").clicked() {
                self.show_about = true;
            }
        });
    });
});
```

### 6. Αιωρούμενα παράθυρα: `egui::Window`
```rust
egui::Window::new("Σχετικά")
    .open(&mut self.show_about)     // κουμπί ✖ που κάνει το bool false
    .resizable(false)
    .collapsible(false)
    .show(ui.ctx(), |ui| {
        ui.label("Task tracker v0.1, φτιαγμένο με egui");
    });
```
Το `Window` **δεν** είναι νέο παράθυρο του λειτουργικού· είναι «παράθυρο» μέσα στο δικό σου, που σέρνεται από τον τίτλο. Πρόσεξε ότι το `show` του `Window` παίρνει `&Context` (`ui.ctx()`), όχι `ui`, γιατί αιωρείται πάνω από όλα τα panels. Το ανοιγοκλείνεις με ένα `bool` στο struct σου.

### 7. Ομαδοποίηση και απόσταση
```rust
ui.group(|ui| { ui.label("Μέσα σε πλαίσιο"); });
ui.collapsing("Για προχωρημένους", |ui| { ui.label("Κρυμμένες ρυθμίσεις"); });
ui.add_space(12.0);
ui.columns(2, |cols| {
    cols[0].label("Αριστερή στήλη");
    cols[1].label("Δεξιά στήλη");
});
```

✅ **Καλή πρακτική:** σπάσε την `ui` σε μικρές μεθόδους, μία ανά περιοχή: `fn list_panel(&mut self, ui: &mut egui::Ui)`, `fn details_panel(&mut self, ui: &mut egui::Ui)`. Σαν components στο React, χωρίς props: απλώς `&mut self`.

## Άσκηση (40')
1. `cargo new week06/day03/exercise --name w06d03` και `cargo add eframe`.
2. Φτιάξε `struct Contact { name: String, phone: String, email: String }` και ένα app με `contacts: Vec<Contact>` (βάλε 30 δοκιμαστικές επαφές με ένα `for` στο `Default`) και `selected: Option<usize>`.
3. Πάνω panel με `MenuBar`: «Αρχείο → Έξοδος» και «Βοήθεια → Σχετικά» (ανοίγει `egui::Window`).
4. Αριστερό panel, resizable, πλάτος 220: πεδίο αναζήτησης και `ScrollArea` με τις επαφές που ταιριάζουν, ως `ui.selectable_label(is_selected, c.name.as_str())`. Το κλικ αλλάζει το `selected`.
5. Κεντρικό panel: τα στοιχεία της επιλεγμένης επαφής σε `Grid` δύο στηλών, με πεδία που αλλάζουν επιτόπου. Αν δεν έχει επιλεγεί τίποτα, ένα κεντραρισμένο «Διάλεξε επαφή».
6. Κάτω panel: «30 επαφές · 4 εμφανίζονται» (ανάλογα με την αναζήτηση).
7. Σπάσε την `ui` σε μεθόδους `menu`, `list_panel`, `details_panel`, `status_bar`.
8. **Bonus:** κουμπί «Διαγραφή» στο κεντρικό panel που ανοίγει `Window` επιβεβαίωσης («Σίγουρα;» με Ναι/Όχι) και σβήνει την επαφή μόνο με «Ναι».

Τρέξιμο: `cargo run` μέσα στο `week06/day03/exercise`

## Κλείσιμο της μέρας
Τσέκαρε τη μέρα (κουτάκι παρακάτω) και κάνε `git add .`, `git commit -m "Εβδ. 6 – Μέρα 3"`, `git push`.
