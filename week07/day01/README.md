# Εβδ. 7 – Μέρα 1: Αρχιτεκτονική Tauri, `create-tauri-app`, δομή project 🖥️

Στην εβδ. 6 έφτιαξες GUI με egui, όπου όλο το UI ζωγραφίζεται από Rust. Το **Tauri** κάνει κάτι άλλο: το UI είναι **web** (React, που ήδη ξέρεις) και η λογική είναι **Rust**. Το ίδιο project βγαίνει σε Windows, macOS, Linux και (εβδ. 9) Android/iOS. Σήμερα καταλαβαίνουμε πώς δουλεύει και στήνουμε το πρώτο app.

**Χρόνος:** Θεωρία 20' · Άσκηση 40'

## Θεωρία (20')

### 1. Η αρχιτεκτονική με μια ματιά
```
┌──────────────────────────────┐        invoke("greet", {...})       ┌───────────────────────┐
│  Frontend (React + TS)       │  ─────────────────────────────────▶ │  Core (Rust)          │
│  τρέχει σε WebView του OS    │  ◀───────────────────────────────── │  commands, state,     │
│  HTML / CSS / JS             │        Promise / events             │  plugins, αρχεία, DB  │
└──────────────────────────────┘                                     └───────────────────────┘
```
- Το Tauri **δεν** κουβαλάει δικό του browser. Χρησιμοποιεί το WebView του λειτουργικού.
- Η επικοινωνία γίνεται με **IPC**: το JS καλεί **commands** της Rust και η Rust στέλνει **events** πίσω.
- Το frontend δεν έχει απευθείας πρόσβαση σε αρχεία ή δίκτυο. Ό,τι «επικίνδυνο» περνά από Rust και από **permissions** (Μέρα 5).

| Πλατφόρμα | WebView |
|---|---|
| Windows | Microsoft Edge **WebView2** (Chromium) |
| macOS / iOS | WKWebView (Safari) |
| Linux | WebKitGTK |
| Android | Android System WebView |

### 2. Tauri vs Electron vs egui
| | Tauri 2 | Electron | egui (εβδ. 6) |
|---|---|---|---|
| UI | web, στο WebView του OS | web, με δικό του Chromium | Rust, immediate mode |
| Backend | Rust | Node.js | Rust |
| Μέγεθος installer | λίγα MB | συνήθως 80 MB+ | λίγα MB |
| Mobile | ✅ (Android/iOS) | ❌ | περιορισμένο |
| Ασφάλεια | permissions ανά command | ό,τι επιτρέπει το Node | δεν υπάρχει IPC |

⚠️ Επειδή το WebView διαφέρει ανά OS, ένα CSS/JS feature μπορεί να δουλεύει στο Windows (Chromium) και όχι στο Linux (WebKit). Δοκίμαζε σε όλες τις πλατφόρμες που στοχεύεις.

### 3. Προαπαιτούμενα στα Windows
1. **Microsoft C++ Build Tools** με το workload *Desktop development with C++* (το έχεις ήδη από την εβδ. 1).
2. **WebView2**: είναι ήδη εγκατεστημένο σε Windows 10 (1803+) και Windows 11.
3. Rust με MSVC toolchain: `rustup default stable-msvc` αν έχεις αλλάξει toolchain.
4. **Node.js** (το έχεις από το rn-learning).
5. Για MSI installers (εβδ. 8) χρειάζεται και το optional feature **VBSCRIPT** των Windows.

💡 Σε macOS αρκούν τα Xcode Command Line Tools για desktop. Σε Linux θέλεις πακέτα όπως `libwebkit2gtk-4.1-dev`. Δες το [Prerequisites](https://v2.tauri.app/start/prerequisites/).

### 4. Δημιουργία project
```powershell
npm create tauri-app@latest
```
Ο οδηγός ρωτά:
| Ερώτηση | Απάντηση για σήμερα |
|---|---|
| Project name | `tauri-lab` |
| Identifier | `com.example.tauri-lab` (μοναδικό, αντίστροφο domain) |
| Frontend language | TypeScript / JavaScript |
| Package manager | npm |
| UI template | React |
| UI flavor | TypeScript |
```powershell
cd tauri-lab
npm install
npm run tauri dev      # ανοίγει Vite + compile της Rust + παράθυρο
```
Το πρώτο `tauri dev` αργεί (compile όλου του Tauri). Μετά, αλλαγές στο React γίνονται hot reload, και αλλαγές στη Rust κάνουν rebuild και επανεκκίνηση του παραθύρου.

### 5. Η δομή
```
tauri-lab/
├── package.json          ← scripts: dev, build, "tauri": "tauri"
├── index.html, src/       ← το React app (Vite, port 1420)
└── src-tauri/             ← ένα κανονικό Cargo project
    ├── Cargo.toml         ← tauri, tauri-build, serde...
    ├── build.rs           ← tauri_build::build()
    ├── tauri.conf.json    ← ρυθμίσεις app, παράθυρα, bundle
    ├── capabilities/
    │   └── default.json   ← τι επιτρέπεται στο παράθυρο "main"
    ├── icons/
    └── src/
        ├── main.rs        ← entry point για desktop: μην το αλλάζεις
        └── lib.rs         ← ΟΛΟΣ ο κώδικας σου, και το mobile entry point
```
```rust
// src-tauri/src/main.rs
// Prevents additional console window on Windows in release, DO NOT REMOVE!!
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

fn main() {
    tauri_lab_lib::run()
}
```
```rust
// src-tauri/src/lib.rs
#[tauri::command]
fn greet(name: &str) -> String {
    format!("Hello, {}! You've been greeted from Rust!", name)
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .invoke_handler(tauri::generate_handler![greet])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
```
🆕 Γιατί `lib.rs` και όχι `main.rs`; Στο mobile το app γίνεται compile ως **βιβλιοθήκη** που φορτώνει η Android/iOS εφαρμογή. Γι' αυτό το `Cargo.toml` έχει `[lib] name = "tauri_lab_lib"` με `crate-type = ["staticlib", "cdylib", "rlib"]`, και το `main.rs` απλώς καλεί το `run()`.

### 6. `tauri.conf.json`: τα βασικά πεδία
```json
{
  "productName": "tauri-lab",
  "version": "0.1.0",
  "identifier": "com.example.tauri-lab",
  "build": {
    "beforeDevCommand": "npm run dev",
    "devUrl": "http://localhost:1420",
    "beforeBuildCommand": "npm run build",
    "frontendDist": "../dist"
  },
  "app": {
    "windows": [{ "title": "tauri-lab", "width": 800, "height": 600 }],
    "security": { "csp": null }
  },
  "bundle": { "active": true, "targets": "all", "icon": ["icons/32x32.png", "icons/icon.ico"] }
}
```
- Στο `dev` το παράθυρο φορτώνει το `devUrl` (Vite). Στο `build` ενσωματώνει τα στατικά αρχεία του `frontendDist`.
- Το `"csp": null` σημαίνει «χωρίς CSP». Θα το διορθώσουμε τη Μέρα 5.

✅ **Καλή πρακτική:** το `identifier` δεν αλλάζει μετά την πρώτη δημοσίευση. Από αυτό εξαρτώνται ο φάκελος δεδομένων του app, οι ενημερώσεις και τα stores.

## Άσκηση (40')
1. Έλεγξε τα προαπαιτούμενα: `rustc --version`, `node --version`, `rustup show` (πρέπει να δείχνει `x86_64-pc-windows-msvc`).
2. Από τον φάκελο `week07/`: `npm create tauri-app@latest` με τις απαντήσεις του πίνακα (React + TypeScript, npm). Θα φτιαχτεί το `week07/tauri-lab/`, που θα χρησιμοποιείς όλη την εβδομάδα.
3. `npm install` και `npm run tauri dev`. Γράψε ένα όνομα και πάτα **Greet**.
4. Άλλαξε το μήνυμα του `greet` στο `lib.rs` στα ελληνικά. Δες ότι το παράθυρο ξαναχτίζεται μόνο του.
5. Στο `tauri.conf.json` άλλαξε τίτλο σε «Εργαστήριο Tauri», μέγεθος σε `1000 x 700` και πρόσθεσε `"minWidth": 600, "minHeight": 400`.
6. Άνοιξε τα DevTools με δεξί κλικ → *Inspect* (μόνο σε debug build). Γράψε στην console `window.__TAURI_INTERNALS__` και δες ότι υπάρχει.
7. Βρες στο `capabilities/default.json` ποια permissions έχει το παράθυρο `main`. Σημείωσε τα, θα τα εξηγήσουμε τη Μέρα 5.
8. **Bonus:** τρέξε `npm run tauri info` και διάβασε τι εκδόσεις Tauri CLI, `tauri` crate και WebView2 έχεις.

Τρέξιμο: `npm run tauri dev` μέσα στο `week07/tauri-lab`

## Κλείσιμο της μέρας
Τσέκαρε τη μέρα (κουτάκι παρακάτω) και κάνε `git add .`, `git commit -m "Εβδ. 7 – Μέρα 1"`, `git push`.
