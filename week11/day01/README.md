# Εβδ. 11 – Μέρα 1: Dioxus και `dx`: το πρώτο app, `rsx!` 🧬

Μέχρι τώρα είχαμε δύο δρόμους: Tauri (UI σε React, λογική σε Rust) ή native UI ανά πλατφόρμα με UniFFI. Το **Dioxus** κάνει τρίτο: γράφεις **και το UI σε Rust**, με λογική σαν το React (components, hooks, JSX-σαν σύνταξη), και ο ίδιος κώδικας τρέχει σε desktop, Android, iOS και web. Σήμερα στήνουμε το εργαλείο `dx` και τρέχουμε το πρώτο app.

**Χρόνος:** Θεωρία 20' · Άσκηση 40'

## Θεωρία (20')

### 1. Ποια έκδοση
Το μάθημα γράφτηκε με το **Dioxus 0.7** (η τρέχουσα σταθερή σειρά τον Νοέμβριο 2026). Η σειρά 0.8 είναι ακόμα σε alpha και έχει breaking changes, άρα **μην** τη χρησιμοποιήσεις εδώ. Το Dioxus αλλάζει API σε κάθε minor έκδοση (0.5 → 0.6 → 0.7), οπότε όταν ψάχνεις παραδείγματα στο internet, κοίτα **ποια έκδοση** δείχνουν.

⚠️ Η έκδοση του `dx` (CLI) πρέπει να ταιριάζει με την έκδοση του crate `dioxus` στο `Cargo.toml` (0.7 με 0.7). Docs: [dioxuslabs.com/learn/0.7](https://dioxuslabs.com/learn/0.7/).

### 2. Πώς δουλεύει
| | Tauri | Dioxus (desktop / mobile) |
|---|---|---|
| UI γραμμένο σε | React / TS | Rust (`rsx!`) |
| Τι ζωγραφίζει | system WebView | system WebView (WebView2 / WKWebView / Android WebView) |
| Επικοινωνία UI ↔ λογική | `invoke` + serialization | καμία: όλα είναι Rust στην ίδια διεργασία |
| State | `useState` στο JS | `use_signal` στη Rust |

Δηλαδή το Dioxus χρησιμοποιεί κι αυτό WebView για να δείξει HTML/CSS, αλλά **δεν τρέχει JavaScript δικό σου**. Τα events (click, input) έρχονται στη Rust, η Rust ενημερώνει το virtual DOM και στέλνει μόνο τις αλλαγές στο WebView. Υπάρχει και πειραματικός native renderer (`--renderer native`, Blitz), που δεν τον χρησιμοποιούμε.

### 3. Εγκατάσταση του `dx`
```powershell
# Γρήγορο: έτοιμο binary με cargo-binstall
cargo install cargo-binstall
cargo binstall dioxus-cli --force

# Εναλλακτικά από source (αργό, έως ~10 λεπτά)
cargo install dioxus-cli

dx --version
dx doctor        # ελέγχει toolchain, WebView2, Android SDK/NDK
```
Στα Windows 11 το **WebView2** υπάρχει ήδη. Για Android θα χρειαστείς τα SDK/NDK που έστησες στην εβδ. 9 (`ANDROID_HOME`, `NDK_HOME`).

### 4. Νέο project
```powershell
cd projects
dx new hello-dioxus
```
Ο `dx new` κάνει ερωτήσεις: template (διάλεξε **Bare-bones**), fullstack (**false**), router (**false** για σήμερα), Tailwind (**false**), default platform (**Desktop**). Παράγει:
```
hello-dioxus/
├── Cargo.toml
├── Dioxus.toml     ← όνομα app, bundle identifier, εικονίδια
├── assets/         ← main.css, favicon, εικόνες
└── src/main.rs
```
```toml
[dependencies]
dioxus = { version = "0.7.0" }   # η έκδοση που έβαλε ο dx new

[features]
default = ["desktop"]
web = ["dioxus/web"]
desktop = ["dioxus/desktop"]
mobile = ["dioxus/mobile"]
```
Κάθε πλατφόρμα είναι ένα Cargo **feature**. Όταν τρέχεις `dx serve --desktop`, ο `dx` καλεί από κάτω `cargo build --no-default-features --features desktop`.

### 5. Το πρώτο component και το `rsx!`
```rust
use dioxus::prelude::*;

fn main() {
    dioxus::launch(App);
}

#[component]
fn App() -> Element {
    let mut count = use_signal(|| 0);

    rsx! {
        h1 { "Μετρητής: {count}" }
        button { onclick: move |_| count += 1, "+1" }
        button { onclick: move |_| count -= 1, "-1" }
    }
}
```
Σε React θα ήταν:
```tsx
function App() {
  const [count, setCount] = useState(0);
  return (<><h1>Μετρητής: {count}</h1><button onClick={() => setCount(count + 1)}>+1</button></>);
}
```
| JSX | `rsx!` |
|---|---|
| `<div className="box">` | `div { class: "box", ... }` |
| `{name}` μέσα σε κείμενο | `"{name}"` (σαν το `format!`) |
| `onClick={() => ...}` | `onclick: move \|_\| ...` |
| `<Card title="x" />` | `Card { title: "x" }` |

- Ένα component είναι function με `#[component]`, όνομα σε **PascalCase**, που επιστρέφει `Element`.
- Τα attributes γράφονται `όνομα: τιμή,` και τα παιδιά μπαίνουν μέσα στις αγκύλες.
- Το `move` στα closures είναι απαραίτητο: το closure ζει περισσότερο από τη function.

### 6. `dx serve` και hot reload
```powershell
cd hello-dioxus
dx serve --desktop     # ανοίγει παράθυρο desktop
dx serve --web         # αν έχεις και feature web: τρέχει στον browser
```
Άλλαξε ένα κείμενο μέσα στο `rsx!` και σώσε: το παράθυρο αλλάζει **χωρίς** recompile (hot reload του markup). Από το 0.7 υπάρχει και πειραματικό hot-patching κώδικα Rust (`dx serve --hotpatch`).

💡 Σε παλιότερα tutorials (0.5/0.6) θα δεις `dx serve --platform desktop`. Στο 0.7 τα docs δείχνουν τα σύντομα flags `--desktop`, `--web`, `--android`, `--ios`. Αν κάποιο flag δεν δουλεύει, τρέξε `dx serve --help`.

✅ **Καλή πρακτική:** τρέχε `dx doctor` όταν κάτι «δεν βρίσκεται» (SDK, NDK, WebView): λέει ακριβώς τι λείπει.

## Άσκηση (40')
1. Εγκατάστησε το `dx` με `cargo binstall dioxus-cli --force` (ή `cargo install dioxus-cli`). Τρέξε `dx --version` και `dx doctor`.
2. Μέσα στο `projects/` τρέξε `dx new hello-dioxus` με Bare-bones, χωρίς router/fullstack/Tailwind, default platform Desktop.
3. Άνοιξε το `Cargo.toml` και εντόπισε τα features `desktop` / `mobile`. Γράψε σε σχόλιο τι κάνει το `default`.
4. Αντικατέστησε το `App` με τον μετρητή της θεωρίας. Τρέξε `dx serve --desktop`.
5. Πρόσθεσε κουμπί «Μηδενισμός» που κάνει `count.set(0)`.
6. Πρόσθεσε ένα `p` που γράφει «ζυγός» ή «μονός» ανάλογα με το `count` (υπόδειξη: `if count() % 2 == 0 { "ζυγός" } else { "μονός" }` μέσα σε `"{...}"` δεν γίνεται· φτιάξε πρώτα `let label = ...;` πριν το `rsx!`).
7. Με το `dx serve` ανοιχτό, άλλαξε τον τίτλο `h1` και σώσε. Παρατήρησε το hot reload.
8. **Bonus:** βάλε `class: "big"` στο `h1`, πρόσθεσε `.big { font-size: 3rem; }` στο `assets/main.css` και, πρώτη γραμμή μέσα στο `rsx!`, βάλε `document::Stylesheet { href: asset!("/assets/main.css") }` (αν το template είχε ήδη τέτοια γραμμή, κράτα την). Το `asset!` το εξηγούμε στη Μέρα 4.

Τρέξιμο: `dx serve --desktop` μέσα στο `projects/hello-dioxus`

## Κλείσιμο της μέρας
Τσέκαρε τη μέρα (κουτάκι παρακάτω) και κάνε `git add .`, `git commit -m "Εβδ. 11 – Μέρα 1"`, `git push`.
