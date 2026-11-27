# Εβδ. 7 – Μέρα 3: State, events και errors ανάμεσα σε Rust και JS 🔁

Ένα πραγματικό app κρατά **κατάσταση** (μια σύνδεση σε DB, ρυθμίσεις, cache), ειδοποιεί το UI όταν κάτι αλλάζει, και γυρνά **χρήσιμα** errors. Σήμερα τα τρία μαζί: `tauri::State`, `Emitter`/`listen` και ένα error type με `thiserror`.

**Χρόνος:** Θεωρία 20' · Άσκηση 40'

## Θεωρία (20')

### 1. Managed state: `.manage()` + `State<'_, T>`
Σαν service στο DI container της Laravel/Symfony: το καταχωρείς μία φορά, το ζητάς σε όποιο command το χρειάζεται.
```rust
use std::sync::Mutex;
use tauri::State;

#[derive(Default)]
struct Counter {
    value: i64,
}

#[tauri::command]
fn increment(counter: State<'_, Mutex<Counter>>) -> i64 {
    let mut c = counter.lock().unwrap();
    c.value += 1;
    c.value
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .manage(Mutex::new(Counter::default()))
        .invoke_handler(tauri::generate_handler![increment])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
```
- Τα commands μπορεί να τρέξουν **ταυτόχρονα** από διαφορετικά threads. Για να αλλάξεις κάτι, χρειάζεσαι **interior mutability**: `Mutex` (εβδ. 5).
- **Δεν** χρειάζεσαι `Arc`: το Tauri κρατά ήδη το state με ασφάλεια.
- Το `State` δεν περνά από το JS: `invoke("increment")` χωρίς ορίσματα.

⚠️ Αν ζητήσεις λάθος τύπο (π.χ. `State<'_, Counter>` αντί για `State<'_, Mutex<Counter>>`), **δεν** παίρνεις compile error. Παίρνεις runtime error `state not managed`. Λύση: ένα type alias.
```rust
type AppState = Mutex<Counter>;   // .manage(AppState::default()) και State<'_, AppState>
```

### 2. State από το `setup` και από το `AppHandle`
Όταν το state χρειάζεται κάτι που υπάρχει μόνο αφού ξεκινήσει το app (π.χ. τον φάκελο δεδομένων), το φτιάχνεις στο `setup`:
```rust
use tauri::Manager; // για .manage(), .state(), .path()

tauri::Builder::default()
    .setup(|app| {
        let dir = app.path().app_data_dir()?;   // π.χ. %APPDATA%\com.example.tauri-lab
        std::fs::create_dir_all(&dir)?;
        app.manage(Mutex::new(Counter::default()));
        Ok(())
    })
```
Από οπουδήποτε έχεις `AppHandle`: `app.state::<Mutex<Counter>>()`.

### 3. `std::sync::Mutex` ή `tokio::sync::Mutex`;
| | `std::sync::Mutex` | `tokio::sync::Mutex` |
|---|---|---|
| Lock | `.lock().unwrap()` | `.lock().await` |
| Πότε | σχεδόν πάντα | μόνο αν κρατάς το lock **κατά τη διάρκεια** ενός `.await` |

✅ **Καλή πρακτική:** κράτα το lock όσο λιγότερο γίνεται. Κάνε το `.lock()`, πάρε ή άλλαξε ό,τι θες, και άφησε το guard να πέσει **πριν** από κάθε `.await`.

### 4. Events από Rust προς JS: `Emitter`
Τα commands είναι «ρωτάω-απαντάς». Τα **events** είναι «σε ειδοποιώ όποτε θέλω» (σαν WebSocket push).
```rust
use serde::Serialize;
use tauri::{AppHandle, Emitter};

#[derive(Clone, Serialize)]
struct Progress { done: u32, total: u32 }

#[tauri::command]
async fn long_job(app: AppHandle) -> Result<(), String> {
    for i in 1..=10 {
        tokio::time::sleep(std::time::Duration::from_millis(300)).await;
        app.emit("job-progress", Progress { done: i, total: 10 }).map_err(|e| e.to_string())?;
    }
    Ok(())
}
```
Το payload πρέπει να είναι `Serialize + Clone`. Για ένα συγκεκριμένο παράθυρο: `app.emit_to("main", "job-progress", payload)`.

### 5. Ακρόαση στο React: `listen` + cleanup
```tsx
import { listen } from "@tauri-apps/api/event";

useEffect(() => {
  const unlistenPromise = listen<{ done: number; total: number }>("job-progress", (event) => {
    setProgress(event.payload);
  });
  return () => {
    unlistenPromise.then((unlisten) => unlisten()); // cleanup στο unmount
  };
}, []);
```
⚠️ Το `listen` επιστρέφει **Promise** με τη function `unlisten`. Αν ξεχάσεις το cleanup, σε κάθε re-mount (και στο StrictMode του React, που κάνει mount δύο φορές) μαζεύεις διπλούς listeners.

💡 Events είναι JSON, χωρίς τύπους και χωρίς επιστροφή τιμής. Για πολλά, γρήγορα και με σειρά δεδομένα (π.χ. streaming αρχείου), τα docs προτείνουν **Channels** (`tauri::ipc::Channel`).

### 6. Ένα σωστό error type
```rust
#[derive(Debug, thiserror::Error)]
enum Error {
    #[error(transparent)]
    Io(#[from] std::io::Error),
    #[error("Δεν βρέθηκε η σημείωση {0}")]
    NotFound(u32),
}

// Το Tauri θέλει E: Serialize. Το στέλνουμε ως string (το μήνυμα του #[error]).
impl serde::Serialize for Error {
    fn serialize<S>(&self, serializer: S) -> Result<S::Ok, S::Error>
    where
        S: serde::Serializer,
    {
        serializer.serialize_str(&self.to_string())
    }
}

#[tauri::command]
fn read_note(id: u32) -> Result<String, Error> {
    if id == 0 {
        return Err(Error::NotFound(id));
    }
    Ok(std::fs::read_to_string(format!("note-{id}.txt"))?) // το ? κάνει io::Error → Error
}
```
Τώρα το `?` δουλεύει παντού χωρίς `map_err`. Στο JS το `catch (e)` παίρνει το ελληνικό μήνυμα.

## Άσκηση (40')
Στο `week07/tauri-lab` (`cargo add thiserror` και `cargo add tokio --features time` μέσα στο `src-tauri`, αν δεν τα έχεις):
1. Φτιάξε `src-tauri/src/state.rs` με `#[derive(Default)] pub struct TodoList { pub items: Vec<String> }` και `pub type AppState = Mutex<TodoList>;`.
2. Κάνε `.manage(AppState::default())` και γράψε `add_todo(text: String)`, `list_todos() -> Vec<String>`, `remove_todo(index: usize) -> Result<(), Error>`.
3. Φτιάξε το `Error` με `thiserror` και `impl Serialize` όπως στη θεωρία. Το `remove_todo` γυρνά `Error::NotFound` για άκυρο index.
4. Στο React: λίστα todos, input + «Προσθήκη», «✕» σε κάθε γραμμή. Δείξε τα errors σε ένα κόκκινο `<p>`.
5. Μετά από κάθε αλλαγή, κάνε στη Rust `app.emit("todos-changed", &items)` (πρόσθεσε `app: AppHandle` στα commands). Στο React κάνε `listen<string[]>("todos-changed", ...)` αντί να ξαναζητάς τη λίστα.
6. Γράψε `async fn long_job(app: AppHandle)` με events `job-progress` και δείξε `<progress value={done} max={total}>`.
7. Βάλε επίτηδες `State<'_, TodoList>` (χωρίς `Mutex`) σε ένα command. Κάνει compile; Τι λέει το JS όταν το καλείς; Διόρθωσέ το με το `AppState`.
8. **Bonus:** αποθήκευσε τα todos σε `todos.json` μέσα στο `app.path().app_data_dir()` σε κάθε αλλαγή, και φόρτωσέ τα στο `setup`.

Τρέξιμο: `npm run tauri dev` μέσα στο `week07/tauri-lab`

## Κλείσιμο της μέρας
Τσέκαρε τη μέρα (κουτάκι παρακάτω) και κάνε `git add .`, `git commit -m "Εβδ. 7 – Μέρα 3"`, `git push`.
