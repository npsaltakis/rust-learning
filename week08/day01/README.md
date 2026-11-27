# Εβδ. 8 – Μέρα 1: Menus, system tray, πολλά παράθυρα, ειδοποιήσεις 🔔

Ένα desktop app δεν είναι απλώς μια web σελίδα σε παράθυρο. Οι χρήστες περιμένουν menu «Αρχείο / Βοήθεια», εικονίδιο δίπλα στο ρολόι, δεύτερο παράθυρο για ρυθμίσεις και ειδοποιήσεις του λειτουργικού. Σήμερα τα προσθέτουμε όλα από τη Rust.

**Χρόνος:** Θεωρία 20' · Άσκηση 40'

## Θεωρία (20')

### 1. Menu του παραθύρου
```rust
use tauri::menu::{MenuBuilder, SubmenuBuilder};

tauri::Builder::default()
    .setup(|app| {
        let file = SubmenuBuilder::new(app, "Αρχείο")
            .text("new", "Νέο")
            .separator()
            .quit_with_text("Έξοδος")                // έτοιμο (predefined) item, με δικό μας κείμενο
            .build()?;
        let help = SubmenuBuilder::new(app, "Βοήθεια")
            .text("about", "Σχετικά")
            .build()?;
        let menu = MenuBuilder::new(app).items(&[&file, &help]).build()?;
        app.set_menu(menu)?;

        app.on_menu_event(|app, event| match event.id().0.as_str() {
            "new" => println!("Νέο!"),
            "about" => { /* άνοιξε το παράθυρο «Σχετικά», βλ. §4 */ }
            _ => {}
        });
        Ok(())
    })
```
- Κάθε item έχει **id** (`"new"`) και κείμενο (`"Νέο"`). Στα events ταιριάζεις με το id.
- Τα predefined items (`quit`, `copy`, `paste`, `select_all`...) έχουν σωστή συμπεριφορά και συντομεύσεις ανά OS.

💡 Στο macOS το menu είναι στην κορυφή της οθόνης και το πρώτο submenu γίνεται το menu της εφαρμογής. Στα Windows/Linux είναι μέσα στο παράθυρο.

### 2. System tray: χρειάζεται το feature `tray-icon`
```powershell
cd src-tauri
cargo add tauri --features tray-icon
```
```rust
use tauri::{
    menu::{Menu, MenuItem},
    tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent},
    Manager,
};

// μέσα στο .setup(|app| { ... })
let show = MenuItem::with_id(app, "show", "Εμφάνιση", true, None::<&str>)?;
let quit = MenuItem::with_id(app, "quit", "Έξοδος", true, None::<&str>)?;
let tray_menu = Menu::with_items(app, &[&show, &quit])?;

TrayIconBuilder::new()
    .icon(app.default_window_icon().unwrap().clone())
    .tooltip("Ταινίες")
    .menu(&tray_menu)
    .show_menu_on_left_click(false)                   // αριστερό κλικ: δικός μας χειρισμός
    .on_menu_event(|app, event| match event.id.as_ref() {
        "show" => show_main(app),
        "quit" => app.exit(0),
        _ => {}
    })
    .on_tray_icon_event(|tray, event| {
        if let TrayIconEvent::Click { button: MouseButton::Left, button_state: MouseButtonState::Up, .. } = event {
            show_main(tray.app_handle());
        }
    })
    .build(app)?;
```
```rust
fn show_main(app: &tauri::AppHandle) {
    if let Some(w) = app.get_webview_window("main") {
        let _ = w.unminimize();
        let _ = w.show();
        let _ = w.set_focus();
    }
}
```
⚠️ Στο Linux τα κλικ στο tray icon **δεν** στέλνουν events. Το icon φαίνεται και το menu ανοίγει με δεξί κλικ, άρα βάλε πάντα τις βασικές ενέργειες και στο menu.

### 3. «Κλείσιμο στο tray» αντί για έξοδο
```rust
tauri::Builder::default()
    .on_window_event(|window, event| {
        if let tauri::WindowEvent::CloseRequested { api, .. } = event {
            if window.label() == "main" {
                let _ = window.hide();
                api.prevent_close();          // το app συνεχίζει να τρέχει στο tray
            }
        }
    })
```
✅ **Καλή πρακτική:** αν κρύβεις στο tray, βάλε **οπωσδήποτε** «Έξοδος» στο menu του tray. Αλλιώς ο χρήστης θα πρέπει να ανοίξει το Task Manager.

### 4. Πολλά παράθυρα
Στατικά, στο `tauri.conf.json` (κάθε παράθυρο με δικό του `label`):
```json
"windows": [
  { "label": "main", "title": "Ταινίες", "width": 1000, "height": 700 },
  { "label": "about", "title": "Σχετικά", "url": "about.html", "width": 360, "height": 240, "visible": false }
]
```
Ή δυναμικά, από τη Rust:
```rust
use tauri::{WebviewUrl, WebviewWindowBuilder};

#[tauri::command]
async fn open_about(app: tauri::AppHandle) -> Result<(), String> {
    if let Some(w) = app.get_webview_window("about") {
        return w.set_focus().map_err(|e| e.to_string());   // υπάρχει ήδη: απλώς focus
    }
    WebviewWindowBuilder::new(&app, "about", WebviewUrl::App("about.html".into()))
        .title("Σχετικά")
        .inner_size(360.0, 240.0)
        .resizable(false)
        .build()
        .map_err(|e| e.to_string())?;
    Ok(())
}
```
⚠️ Στα Windows, η δημιουργία παραθύρου μέσα σε **sync** command ή event handler μπορεί να κάνει **deadlock** (γνωστό θέμα του WebView2). Χρησιμοποίησε `async` command, όπως παραπάνω.

💡 Το `about.html` είναι δεύτερο HTML entry του Vite (ή χρησιμοποίησε `index.html#/about` με router). Κάθε παράθυρο είναι ξεχωριστό JS context: δεν μοιράζονται React state. Μοιράζονται μέσω Rust state και events (`emit_to("about", ...)`). Και μην ξεχάσεις: η **capability** πρέπει να αναφέρει και το label `about`.

### 5. Ειδοποιήσεις: plugin `notification`
```powershell
npm run tauri add notification
```
```ts
import { isPermissionGranted, requestPermission, sendNotification } from "@tauri-apps/plugin-notification";

let granted = await isPermissionGranted();
if (!granted) granted = (await requestPermission()) === "granted";
if (granted) sendNotification({ title: "Ταινίες", body: "Προστέθηκε στα αγαπημένα ⭐" });
```
```rust
use tauri_plugin_notification::NotificationExt;

app.notification().builder().title("Ταινίες").body("Καλώς ήρθες!").show()?;
```
⚠️ Στα Windows οι ειδοποιήσεις δουλεύουν σωστά μόνο σε **εγκατεστημένο** app. Στο `tauri dev` εμφανίζονται με όνομα και εικονίδιο του PowerShell. Θα το δεις σωστά αύριο, μετά το installer.

## Άσκηση (40')
Στο `projects/movies/movies-desktop`:
1. Φτιάξε `src-tauri/src/desktop.rs` με `pub fn setup_menu(app: &tauri::App) -> tauri::Result<()>` και `pub fn setup_tray(app: &tauri::App) -> tauri::Result<()>`. Κάλεσέ τα από το `setup`, με `#[cfg(desktop)]` (στο mobile δεν υπάρχουν menu και tray).
2. Menu: **Αρχείο** (Αναζήτηση, Έξοδος), **Προβολή** (Αγαπημένα), **Βοήθεια** (Σχετικά).
3. Τα «Αναζήτηση» και «Αγαπημένα» στέλνουν `app.emit("navigate", "search")` / `"favorites"`. Στο React, `listen<string>("navigate", ...)` αλλάζει tab.
4. `cargo add tauri --features tray-icon` και tray με «Εμφάνιση» και «Έξοδος». Αριστερό κλικ εμφανίζει το κύριο παράθυρο.
5. Το «✕» του κύριου παραθύρου το **κρύβει** στο tray. Η «Έξοδος» (menu ή tray) κλείνει το app.
6. Φτιάξε `about.html` (δεύτερο entry στο `vite.config.ts`, `build.rollupOptions.input`) και το command `open_about`. Πρόσθεσε το `"about"` στα `windows` της capability.
7. `npm run tauri add notification` και ειδοποίηση «Προστέθηκε στα αγαπημένα ⭐ <τίτλος>» σε κάθε `add_favorite` (από το JS ή από τη Rust, διάλεξε ένα).
8. **Bonus:** άλλαξε το tooltip του tray ώστε να δείχνει πόσα αγαπημένα έχεις (`tray.set_tooltip(...)` μετά από κάθε αλλαγή, με `app.tray_by_id(...)` ή κρατώντας το `TrayIcon` στο state).

Τρέξιμο: `npm run tauri dev` μέσα στο `projects/movies/movies-desktop`

## Κλείσιμο της μέρας
Τσέκαρε τη μέρα (κουτάκι παρακάτω) και κάνε `git add .`, `git commit -m "Εβδ. 8 – Μέρα 1"`, `git push`.
