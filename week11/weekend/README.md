# Εβδ. 11 – Σαββατοκύριακο: Μια μικρή app σε Dioxus για desktop και Android 📝

**Χρόνος:** 1 ώρα.

## Τι φτιάχνεις
Το `projects/notes-dioxus/`: μια app σημειώσεων που τρέχει **με τον ίδιο κώδικα** σε Windows και Android. Λίστα σημειώσεων, προσθήκη, διαγραφή, και αποθήκευση σε αρχείο JSON στον φάκελο δεδομένων της πλατφόρμας, ώστε να μένουν μετά το κλείσιμο.

## Στήσιμο
```powershell
cd projects
dx new notes-dioxus        # Bare-bones, χωρίς router/fullstack/Tailwind, default platform Desktop
cd notes-dioxus
cargo add serde --features derive
cargo add serde_json
cargo add dirs
```
Στο `Dioxus.toml` βάλε `identifier = "com.example.notesdioxus"` στο `[bundle]` (Μέρα 4).

## Πού αποθηκεύουμε: η παγίδα του Android
Στο desktop το crate `dirs` δίνει τον σωστό φάκελο δεδομένων χρήστη:

| Πλατφόρμα | `dirs::data_dir()` |
|---|---|
| Windows | `C:\Users\<χρήστης>\AppData\Roaming` |
| macOS | `~/Library/Application Support` |
| Linux | `~/.local/share` |
| Android | **δεν είναι αξιόπιστο** |

Το `dirs` δεν έχει ειδικό κώδικα για Android: πέφτει στη λογική του Linux (μεταβλητές `HOME` / `XDG_*`), που σε Android είτε λείπουν είτε δείχνουν σε φάκελο όπου η app δεν έχει δικαίωμα να γράψει. Στο Android κάθε app έχει **ιδιωτικό internal storage**, που σωστά το παίρνεις από τη Java/Kotlin με `Context.getFilesDir()`. Από Rust αυτό θέλει JNI. Για αυτό το project χρησιμοποιούμε τη γνωστή διαδρομή `/data/data/<package>/files`, που για τον κύριο χρήστη της συσκευής δείχνει στον ίδιο φάκελο.

⚠️ Αυτό είναι πρακτική λύση για εκμάθηση. Σε production προτίμησε το `getFilesDir()` μέσω JNI (crates `jni` + `ndk-context`), γιατί καλύπτει και πολλαπλούς χρήστες / work profiles. Επιβεβαίωσε επίσης το πραγματικό package name με `adb shell pm list packages | Select-String notes`.

## Βήματα

### 1. `src/storage.rs`
```rust
use serde::{Deserialize, Serialize};
use std::{fs, io, path::PathBuf};

#[derive(Clone, PartialEq, Serialize, Deserialize)]
pub struct Note {
    pub id: u64,
    pub text: String,
}

fn data_file() -> PathBuf {
    #[cfg(target_os = "android")]
    {
        // Ιδιωτικός φάκελος της app. Πρέπει να ταιριάζει με το identifier του Dioxus.toml.
        PathBuf::from("/data/data/com.example.notesdioxus/files/notes.json")
    }
    #[cfg(not(target_os = "android"))]
    {
        let base = dirs::data_dir().unwrap_or_else(|| PathBuf::from("."));
        base.join("notes-dioxus").join("notes.json")
    }
}

pub fn load_notes() -> Vec<Note> {
    fs::read_to_string(data_file())
        .ok()
        .and_then(|s| serde_json::from_str(&s).ok())
        .unwrap_or_default()
}

pub fn save_notes(notes: &[Note]) -> io::Result<()> {
    let path = data_file();
    if let Some(dir) = path.parent() {
        fs::create_dir_all(dir)?;
    }
    let json = serde_json::to_string_pretty(notes).map_err(io::Error::other)?;
    fs::write(path, json)
}
```

### 2. `src/main.rs`
```rust
use dioxus::prelude::*;

mod storage;
use storage::{Note, load_notes, save_notes};

static MAIN_CSS: Asset = asset!("/assets/main.css");

fn main() {
    dioxus::launch(App);
}

#[component]
fn App() -> Element {
    let mut notes = use_signal(load_notes);
    let mut draft = use_signal(String::new);

    // Κάθε φορά που αλλάζει το `notes`, γράψε το αρχείο (σαν useEffect με dependency το notes)
    use_effect(move || {
        if let Err(e) = save_notes(&notes.read()) {
            eprintln!("Αποτυχία αποθήκευσης: {e}");
        }
    });

    let mut add = move || {
        let text = draft().trim().to_string();
        if text.is_empty() {
            return;
        }
        let id = notes.read().iter().map(|n| n.id).max().unwrap_or(0) + 1;
        notes.write().push(Note { id, text });
        draft.set(String::new());
    };

    let count = notes.read().len();

    rsx! {
        document::Stylesheet { href: MAIN_CSS }
        h1 { "Σημειώσεις ({count})" }
        div { class: "row",
            input {
                value: "{draft}",
                placeholder: "Νέα σημείωση...",
                oninput: move |e| draft.set(e.value()),
            }
            button { onclick: move |_| add(), "Προσθήκη" }
        }
        ul { class: "list",
            for (id, text) in notes.read().iter().map(|n| (n.id, n.text.clone())) {
                li { key: "{id}",
                    span { "{text}" }
                    button {
                        onclick: move |_| notes.write().retain(|n| n.id != id),
                        "🗑"
                    }
                }
            }
        }
    }
}
```
Παρατήρησε: το `add` είναι closure που πιάνει μόνο signals (που είναι `Copy`), άρα είναι κι αυτό `Copy` και μπορείς να το καλέσεις από πολλά event handlers.

### 3. `assets/main.css`
Γράψε στυλ για `.row` (flex, gap), `.list li` (flex, `justify-content: space-between`), κουμπιά με `min-height: 44px`, και `padding` με `env(safe-area-inset-top)` για το κινητό (Μέρα 4).

### 4. Τρέξιμο σε desktop
`dx serve --desktop`. Πρόσθεσε 3 σημειώσεις, κλείσε, ξανάνοιξε: πρέπει να είναι εκεί. Βρες το αρχείο στο `$env:APPDATA\notes-dioxus\notes.json`.

### 5. Τρέξιμο σε Android
Άνοιξε emulator και `dx serve --android`. Πρόσθεσε σημειώσεις, κλείσε την app από τα «πρόσφατα», ξανάνοιξέ την. Έλεγξε το αρχείο:
```powershell
adb shell run-as com.example.notesdioxus cat files/notes.json
```
(Το `run-as` δουλεύει μόνο σε debuggable builds, όπως αυτό του `dx serve`.)

## Κριτήρια επιτυχίας
- [ ] Ένα crate, ένα `main.rs`, τρέχει σε Windows και Android
- [ ] Προσθήκη με κουμπί, άδειο κείμενο αγνοείται
- [ ] Διαγραφή ανά σημείωση, με `key` το σταθερό `id`
- [ ] Οι σημειώσεις μένουν μετά από επανεκκίνηση και στις δύο πλατφόρμες
- [ ] Όλη η πλατφορμο-εξαρτώμενη λογική είναι μέσα στο `storage.rs`
- [ ] Κανένα `unwrap()` στην αποθήκευση/φόρτωση: ένα χαλασμένο JSON δίνει άδεια λίστα, όχι crash
- [ ] `cargo clippy --features desktop` χωρίς warnings

## Bonus
- Enter στο input = προσθήκη: `onkeydown: move |e| if e.key() == Key::Enter { add() }`.
- Επεξεργασία σημείωσης με διπλό κλικ (signal `editing: Option<u64>`).
- Αναζήτηση με `use_memo` που φιλτράρει τη λίστα.
- Αντικατάστησε τη σταθερή διαδρομή Android με κλήση `getFilesDir()` μέσω `jni` + `ndk-context`.
- `dx bundle --android --release` και δες το μέγεθος του APK. Σύγκρινέ το με το APK των «Ταινιών» σε Tauri.

## Κλείσιμο της εβδομάδας
Τσέκαρε το Σ/Κ και κάνε `git add .`, `git commit -m "Εβδ. 11 – Σ/Κ"`, `git push`. Μετά λύσε το κουίζ της εβδομάδας για να δεις αν «έδεσαν» τα signals, ο router και ο πίνακας απόφασης.
