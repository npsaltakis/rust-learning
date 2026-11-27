# Εβδ. 7 – Μέρα 4: Plugins: `fs`, `dialog`, `store`, `http` 🧩

Στο Tauri 2 ο πυρήνας είναι μικρός. Αρχεία, διάλογοι, ρυθμίσεις, HTTP, ειδοποιήσεις, updater: όλα είναι **plugins**, σαν τα composer packages ενός framework. Κάθε plugin έχει **δύο** μέρη, ένα crate για τη Rust και ένα npm package για το JS, και φέρνει τα δικά του **permissions**.

**Χρόνος:** Θεωρία 20' · Άσκηση 40'

## Θεωρία (20')

### 1. `npm run tauri add <plugin>`: τι αλλάζει
```powershell
npm run tauri add dialog
```
Μία εντολή κάνει τέσσερα πράγματα:
| Αρχείο | Αλλαγή |
|---|---|
| `src-tauri/Cargo.toml` | dependency `tauri-plugin-dialog` |
| `package.json` | dependency `@tauri-apps/plugin-dialog` |
| `src-tauri/src/lib.rs` | `.plugin(tauri_plugin_dialog::init())` στον `Builder` |
| `src-tauri/capabilities/default.json` | permission `"dialog:default"` |

✅ **Καλή πρακτική:** μετά από κάθε `tauri add`, κοίτα το diff (`git diff`). Θέλεις να ξέρεις ποια permissions μπήκαν.

💡 Χειροκίνητα θα ήταν: `cargo add tauri-plugin-dialog` στο `src-tauri`, `npm install @tauri-apps/plugin-dialog`, το `.plugin(...)` και το permission με το χέρι. Κάποια plugins (π.χ. `store`) καταχωρίζονται με `Builder::new().build()` αντί για `init()`. Το `tauri add` το ξέρει.

⚠️ Τα επίσημα plugins θέλουν πρόσφατη Rust (η σελίδα κάθε plugin γράφει την ελάχιστη έκδοση). Αν δεις error για MSRV, `rustup update`.

### 2. `dialog`: open / save / message
```ts
import { open, save, message, ask } from "@tauri-apps/plugin-dialog";

const file = await open({ multiple: false, filters: [{ name: "Κείμενο", extensions: ["txt", "md"] }] });
if (file) console.log("Επιλέχθηκε:", file);        // string με το path, ή null αν ακύρωσε

const target = await save({ filters: [{ name: "JSON", extensions: ["json"] }] });
const ok = await ask("Να διαγραφεί;", { title: "Επιβεβαίωση", kind: "warning" });
await message("Αποθηκεύτηκε!", { title: "OK" });
```
Και από τη Rust, με το extension trait:
```rust
use tauri_plugin_dialog::DialogExt;

let picked = app.dialog().file().blocking_pick_file(); // Option<FilePath>, μην το καλείς στο main thread
```

### 3. `fs`: αρχεία με **scope**
```ts
import { readTextFile, writeTextFile, BaseDirectory } from "@tauri-apps/plugin-fs";

await writeTextFile("notes.md", "# Σημειώσεις", { baseDir: BaseDirectory.AppData });
const text = await readTextFile("notes.md", { baseDir: BaseDirectory.AppData });
```
Το `fs:default` δίνει **μόνο ανάγνωση** στους φακέλους του ίδιου του app (`$APPDATA`, `$APPCONFIG`, ...). Για εγγραφή ή για άλλους φακέλους, πρόσθεσε permissions με **scope**:
```json
"permissions": [
  "core:default",
  "fs:default",
  "fs:allow-write-text-file",
  { "identifier": "fs:scope", "allow": [{ "path": "$APPDATA" }, { "path": "$APPDATA/**/*" }] }
]
```
Αν λείπει το scope, το JS παίρνει `forbidden path`. Οι κανόνες `deny` νικούν πάντα τους `allow`.

💡 Τα paths που διαλέγει ο χρήστης σε `open()` / `save()` του `dialog` προστίθενται **αυτόματα** στο scope του `fs`, αλλά μόνο μέχρι να κλείσει το app. Χρειάζεσαι όμως και το permission της εντολής (π.χ. `fs:allow-read-text-file`).

💡 Στη Rust **δεν** χρειάζεσαι το `fs` plugin: έχεις `std::fs`, χωρίς permissions. Το plugin υπάρχει για να μπορεί το **JS** να αγγίξει αρχεία, ελεγχόμενα.

### 4. `store`: ρυθμίσεις key-value
Σαν `localStorage`, αλλά σε αρχείο JSON στον φάκελο του app, και κοινό για JS και Rust.
```ts
import { load } from "@tauri-apps/plugin-store";

const store = await load("settings.json", { autoSave: true });
await store.set("theme", "dark");
const theme = await store.get<string>("theme");      // "dark" ή undefined
```
```rust
use serde_json::json;
use tauri_plugin_store::StoreExt;

// μέσα στο .setup(|app| { ... })
let store = app.store("settings.json")?;
store.set("theme", json!("dark"));
let theme = store.get("theme");                      // Option<serde_json::Value>
```
Οι τιμές στη Rust είναι `serde_json::Value`, ώστε να τις διαβάζει και το JS.

### 5. `http`: fetch χωρίς CORS, με λίστα επιτρεπτών URLs
```ts
import { fetch } from "@tauri-apps/plugin-http";

const res = await fetch("https://api.github.com/repos/tauri-apps/tauri");
const repo = await res.json();
```
Το request το κάνει η **Rust**, άρα δεν υπάρχει CORS. Το `http:default` όμως **δεν** επιτρέπει κανένα URL μέχρι να το δηλώσεις:
```json
{ "identifier": "http:default", "allow": [{ "url": "https://api.github.com/*" }] }
```
💡 Στα «Ταινίες» δεν θα χρησιμοποιήσουμε το `http` plugin: τα requests στο TMDB τα κάνει το `movies-core` με `reqwest`, μέσα σε command. Έτσι το API key **δεν φτάνει ποτέ** στο JS.

### 6. Ποιο plugin για ποια δουλειά
| Θέλω | Plugin | Default permission |
|---|---|---|
| επιλογή αρχείου / μηνύματα | `dialog` | `dialog:default` |
| αρχεία από το JS | `fs` | `fs:default` (+ scopes) |
| ρυθμίσεις χρήστη | `store` | `store:default` |
| HTTP από το JS | `http` | `http:default` (+ allow URLs) |
| ειδοποιήσεις (εβδ. 8) | `notification` | `notification:default` |
| ενημερώσεις (εβδ. 8) | `updater` | `updater:default` |

## Άσκηση (40')
Στο `week07/tauri-lab` φτιάξε έναν μικρό **επεξεργαστή σημειώσεων**:
1. `npm run tauri add dialog`, `npm run tauri add fs`, `npm run tauri add store`. Μετά από κάθε μία, δες τι άλλαξε στα `Cargo.toml`, `package.json`, `lib.rs` και `capabilities/default.json`.
2. React: ένα `<textarea>` και κουμπιά **Άνοιγμα**, **Αποθήκευση ως…**.
3. **Άνοιγμα:** `open()` με filter `.txt`/`.md`, και `readTextFile(path)`. Αν πάρεις error, διάβασέ το: λείπει permission εντολής ή scope; Πρόσθεσε στο `default.json` μόνο ό,τι χρειάζεται (π.χ. `fs:allow-read-text-file`).
4. **Αποθήκευση ως…:** `save()` και `writeTextFile(path, text)` (θέλει `fs:allow-write-text-file`). Πριν από την αντικατάσταση, `ask("Να αντικατασταθεί;")`.
5. Κράτα στο `store` τα 5 τελευταία αρχεία που άνοιξες (`recentFiles`) και δείξ' τα ως λίστα που ανοίγει με ένα κλικ.
6. Κλείσε το app, ξανάνοιξέ το και άνοιξε ένα αρχείο από τη λίστα **χωρίς** διάλογο. Γιατί πήρες `forbidden path`; Λύσε το με `fs:scope` για `$DOCUMENT/**` (όχι όλο τον δίσκο!).
7. Γράψε ένα Rust command `word_count_file(path: String) -> Result<usize, String>` που διαβάζει με `std::fs`. Παρατήρησε ότι **δεν** χρειάστηκε κανένα permission. Γιατί είναι αυτό λόγος να ελέγχεις τα ορίσματα των commands σου;
8. **Bonus:** `npm run tauri add http`, επέτρεψε μόνο το `https://api.github.com/*` και δείξε τα αστέρια του repo `tauri-apps/tauri`. Δοκίμασε ένα άλλο URL και δες το error.

Τρέξιμο: `npm run tauri dev` μέσα στο `week07/tauri-lab`

## Κλείσιμο της μέρας
Τσέκαρε τη μέρα (κουτάκι παρακάτω) και κάνε `git add .`, `git commit -m "Εβδ. 7 – Μέρα 4"`, `git push`.
