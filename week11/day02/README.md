# Εβδ. 11 – Μέρα 2: Components, props, signals ⚛️

Αν ξέρεις React, ξέρεις ήδη το 80% του Dioxus: components με props, state που προκαλεί re-render, «σήκωμα» του state στον γονιό, context. Σήμερα τα μεταφράζουμε σε Rust και βλέπουμε τι κερδίζουμε από τα **signals**.

**Χρόνος:** Θεωρία 20' · Άσκηση 40'

## Θεωρία (20')

### 1. Props
```rust
use dioxus::prelude::*;

#[component]
fn Greeting(name: String, #[props(default = 1)] times: u32) -> Element {
    rsx! {
        p { "Γεια σου {name}, ×{times}" }
    }
}

#[component]
fn App() -> Element {
    rsx! {
        Greeting { name: "Νίκος" }              // times = 1 (default)
        Greeting { name: "Μαρία", times: 3 }
    }
}
```
- Τα ορίσματα της function γίνονται props. Το `#[component]` φτιάχνει από κάτω ένα struct `GreetingProps`.
- Τα props πρέπει να είναι `Clone + PartialEq`: έτσι το Dioxus συγκρίνει τα παλιά με τα νέα και **δεν** ξανα-ζωγραφίζει το παιδί αν δεν άλλαξαν (σαν `React.memo`, αλλά αυτόματα).
- Το `"Νίκος"` γίνεται αυτόματα `String` (τα string props δέχονται `&str`).
- `Option<T>` prop = προαιρετικό: αν δεν το δώσεις, είναι `None`.

### 2. Signals: το `useState` της Rust
```rust
let mut count = use_signal(|| 0);

count += 1;                 // γράψιμο (για αριθμούς)
count.set(10);              // αντικατάσταση
let v = count();            // ανάγνωση: αντίγραφο της τιμής (Clone)
let r = count.read();       // ανάγνωση με δανεισμό (χωρίς clone)
*count.write() = 5;         // mutable δανεισμός
```
| React | Dioxus |
|---|---|
| `const [x, setX] = useState(0)` | `let mut x = use_signal(\|\| 0);` |
| `setX(x + 1)` | `x += 1` ή `x.set(x() + 1)` |
| `setItems([...items, n])` | `items.write().push(n)` |
| ξεχασμένο dependency array | δεν υπάρχει: τα signals παρακολουθούνται αυτόματα |

Το `Signal<T>` είναι **`Copy`**: μπορείς να το περάσεις σε όσα `move` closures θέλεις χωρίς `clone()`. Η τιμή του ζει σε ένα κεντρικό «αποθετήριο» που ανήκει στο component.

⚠️ Μην κρατάς ένα `read()` ενώ κάνεις `write()` στο ίδιο signal: θα πάρεις panic «already borrowed» (σαν το `RefCell` της εβδ. 4). Κράτα τους δανεισμούς σύντομους.

### 3. Λίστες με `for` και `key`
```rust
let mut items = use_signal(|| vec!["Γάλα".to_string(), "Ψωμί".to_string()]);

rsx! {
    ul {
        for (i, item) in items.read().iter().enumerate() {
            li { key: "{i}", "{item}" }
        }
    }
    button { onclick: move |_| items.write().push("Αυγά".into()), "Πρόσθεσε" }
}
```
Όπως στο React, το `key` βοηθά να ταιριάξουν σωστά τα στοιχεία μετά από αλλαγές. Χρησιμοποίησε **σταθερό id** (όχι index) όταν διαγράφεις από τη μέση.

### 4. Υπολογισμένες τιμές: `use_memo`
```rust
let items = use_signal(|| vec![3, 8, 1]);
let total = use_memo(move || items.read().iter().sum::<i32>());

rsx! { p { "Σύνολο: {total}" } }
```
Σαν το `useMemo`, αλλά **χωρίς** dependency array: το Dioxus βλέπει ποια signals διάβασες μέσα στο closure και ξανατρέχει μόνο όταν αλλάξουν. Για side effects (π.χ. αποθήκευση σε αρχείο) υπάρχει το `use_effect(move || { ... })`, που δουλεύει με τον ίδιο τρόπο.

### 5. Events από το παιδί στον γονιό
```rust
#[component]
fn Counter(value: i32, on_change: EventHandler<i32>) -> Element {
    rsx! {
        button { onclick: move |_| on_change.call(value + 1), "{value} +1" }
    }
}

#[component]
fn App() -> Element {
    let mut n = use_signal(|| 0);
    rsx! {
        Counter { value: n(), on_change: move |v| n.set(v) }
    }
}
```
Ο γονιός κρατάει το state, το παιδί «ειδοποιεί» με `EventHandler<T>` και `.call(...)`. Ίδιο με τα `onChange` props του React: **one-way data flow**.

### 6. Inputs
```rust
let mut text = use_signal(String::new);
rsx! {
    input {
        value: "{text}",
        oninput: move |e| text.set(e.value()),
    }
    p { "Έγραψες: {text}" }
}
```
Controlled input όπως στο React: η τιμή έρχεται από το signal και το `oninput` το ενημερώνει.

### 7. Context: κοινό state χωρίς prop drilling
```rust
#[derive(Clone, Copy)]
struct Theme { dark: Signal<bool> }

#[component]
fn App() -> Element {
    let dark = use_signal(|| false);
    use_context_provider(|| Theme { dark });
    rsx! { Toolbar {} }
}

#[component]
fn Toolbar() -> Element {
    let mut theme = use_context::<Theme>();
    rsx! { button { onclick: move |_| { let d = *theme.dark.read(); theme.dark.set(!d); }, "Θέμα" } }
}
```
Σαν `createContext` + `useContext`. Βάζοντας ένα `Signal` μέσα στο context, όποιος το διαβάζει ξανα-ζωγραφίζεται όταν αλλάζει.

✅ **Καλή πρακτική:** τα hooks (`use_signal`, `use_memo`, `use_context`...) καλούνται **στην κορυφή** του component, ποτέ μέσα σε `if` ή loop. Ο κανόνας είναι ο ίδιος με τα «Rules of Hooks» του React.

## Άσκηση (40')
Στο `projects/hello-dioxus` (από χθες) φτιάξε μια λίστα αγορών.
1. Όρισε `#[derive(Clone, PartialEq)] struct Item { id: u32, name: String, bought: bool }`.
2. Στο `App`: `let mut items = use_signal(Vec::<Item>::new);` και `let mut draft = use_signal(String::new);`.
3. Ένα `input` δεμένο στο `draft` και κουμπί «Προσθήκη» που κάνει `push` νέο `Item` με id = μέγιστο id + 1 και αδειάζει το `draft`.
4. Φτιάξε component `ItemRow { item: Item, on_toggle: EventHandler<u32>, on_delete: EventHandler<u32> }` που δείχνει checkbox, όνομα και κουμπί 🗑.
5. Στον γονιό: το `on_toggle` αλλάζει το `bought` του σωστού item (`items.write().iter_mut().find(...)`), το `on_delete` κάνει `retain`.
6. Βάλε `key: "{item.id}"` σε κάθε `ItemRow`.
7. Με `use_memo` δείξε «Αγοράστηκαν X από Y».
8. **Bonus:** βάλε το `items` σε context (`use_context_provider`) και φτιάξε component `Summary {}` που το διαβάζει με `use_context`, χωρίς props.

Τρέξιμο: `dx serve --desktop` μέσα στο `projects/hello-dioxus`

## Κλείσιμο της μέρας
Τσέκαρε τη μέρα (κουτάκι παρακάτω) και κάνε `git add .`, `git commit -m "Εβδ. 11 – Μέρα 2"`, `git push`.
