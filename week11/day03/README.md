# Εβδ. 11 – Μέρα 3: Router, async δεδομένα, `use_resource` 🧭

Μια πραγματική app έχει πολλές οθόνες και φέρνει δεδομένα από το δίκτυο. Στο React θα έβαζες React Router και `useEffect` + `fetch` (ή React Query). Στο Dioxus έχουμε έναν **type-safe router** πάνω σε `enum` και το `use_resource` για async εργασίες.

**Χρόνος:** Θεωρία 20' · Άσκηση 40'

## Θεωρία (20')

### 1. Ενεργοποίηση του router
Ο router είναι feature του crate `dioxus`:
```toml
[dependencies]
dioxus = { version = "0.7.0", features = ["router"] }   # η έκδοση που έβαλε ο dx new
```
Αν στο `dx new` απαντήσεις «true» στον router, το βάζει μόνος του.

### 2. Οι διαδρομές είναι ένα `enum`
```rust
use dioxus::prelude::*;

#[derive(Routable, Clone, PartialEq)]
#[rustfmt::skip]
enum Route {
    #[layout(NavBar)]
        #[route("/")]
        Home {},
        #[route("/dog/:breed")]
        Dog { breed: String },
    #[end_layout]
    #[route("/:..route")]
    NotFound { route: Vec<String> },
}

fn main() {
    dioxus::launch(App);
}

#[component]
fn App() -> Element {
    rsx! { Router::<Route> {} }
}
```
- Κάθε variant αντιστοιχεί σε ένα **component με το ίδιο όνομα** (`Home`, `Dog`, `NotFound`).
- Τα πεδία του variant (`breed`) γίνονται props του component και γεμίζουν από το URL (`:breed`).
- Το `#[layout(NavBar)]` τυλίγει τις διαδρομές σε ένα κοινό component (σαν `<Outlet />` στο React Router).
- Το `#[rustfmt::skip]` απλώς κρατάει τις εσοχές για να διαβάζεται.

💡 Σε desktop και mobile δεν υπάρχει γραμμή διευθύνσεων, αλλά ο router δουλεύει κανονικά (κρατάει ιστορικό στη μνήμη).

### 3. Layout, `Link` και `Outlet`
```rust
#[component]
fn NavBar() -> Element {
    rsx! {
        nav {
            Link { to: Route::Home {}, "Αρχική" }
            Link { to: Route::Dog { breed: "hound".into() }, "Hound" }
        }
        Outlet::<Route> {}      // εδώ μπαίνει η τρέχουσα σελίδα
    }
}

#[component]
fn NotFound(route: Vec<String>) -> Element {
    rsx! { h1 { "Δεν βρέθηκε: {route:?}" } }
}
```
Το `Link { to: Route::... }` είναι **ελεγμένο από τον compiler**: αν μετονομάσεις ή σβήσεις μια διαδρομή, κάθε λάθος link σκάει στο compile. Στο React Router ένα `to="/dgo"` θα το έβρισκες στην παραγωγή.

### 4. Πλοήγηση από κώδικα
```rust
let nav = use_navigator();
rsx! {
    button { onclick: move |_| { nav.push(Route::Home {}); }, "Πίσω στην αρχική" }
    button { onclick: move |_| nav.go_back(), "Πίσω" }
}
```
Σαν το `useNavigate()` του React Router.

### 5. `use_resource`: async δεδομένα
```powershell
cargo add reqwest --features json
cargo add serde --features derive
```
```rust
#[derive(serde::Deserialize, Clone, PartialEq)]
struct DogApi { message: String }

#[component]
fn Dog(breed: String) -> Element {
    // Τα props είναι απλές τιμές· τα κάνουμε signal για να «ακούει» το resource
    let breed_sig = use_signal(|| breed.clone());
    let mut dog = use_resource(move || {
        let b = breed_sig();
        async move {
            let url = format!("https://dog.ceo/api/breed/{b}/images/random");
            reqwest::get(url).await?.json::<DogApi>().await
        }
    });

    match &*dog.read_unchecked() {
        Some(Ok(d)) => rsx! {
            img { src: "{d.message}", max_width: "400px" }
            button { onclick: move |_| dog.restart(), "Άλλος σκύλος" }
        },
        Some(Err(e)) => rsx! { p { "Σφάλμα: {e}" } },
        None => rsx! { p { "Φόρτωση..." } },
    }
}
```
| React | Dioxus |
|---|---|
| `useEffect(() => { fetch(...).then(setData) }, [breed])` | `use_resource(move \|\| async move { ... })` |
| `isLoading` | η τιμή είναι `None` |
| `refetch()` (React Query) | `dog.restart()` |
| dependency array | τα signals που διαβάζεις μέσα στο closure |

- Το resource τρέχει **μετά** το πρώτο render. Μέχρι να τελειώσει, το `read()` δίνει `None`, μετά `Some(αποτέλεσμα)`.
- Αν αλλάξει signal που διάβασες στο closure, το future ξανατρέχει αυτόματα. Γι' αυτό διαβάζουμε το `breed_sig()` **πριν** το `async move`.
- Το `use_signal(|| breed.clone())` κρατάει την **πρώτη** τιμή του prop. Εδώ αρκεί, γιατί κάθε `Link` από την αρχική φτιάχνει νέο `Dog`. Αν ένα component μένει στην οθόνη και του αλλάζουν τα props, δες στα docs του 0.7 την ενότητα για reactive props (`use_reactive!`).
- Το `read_unchecked()` είναι αυτό που δείχνουν τα docs για `match` πάνω στο αποτέλεσμα: επιστρέφει δανεισμό που δεν «δένεται» με το lifetime του component.

⚠️ Σε κινητό, το δίκτυο χρειάζεται TLS που κάνει cross-compile χωρίς OpenSSL. Στο **reqwest 0.13** η προεπιλογή είναι πλέον `rustls` (στο 0.12 έπρεπε `--no-default-features --features json,rustls-tls`). Δες ποια έκδοση έβαλε το `cargo add` και κράτα τη ρύθμιση ίδια με το `movies-core` της εβδ. 5.

### 6. Async χωρίς αποτέλεσμα: `spawn`
Για «φωτιά και ξέχνα» (π.χ. αποθήκευση όταν πατηθεί κουμπί):
```rust
button {
    onclick: move |_| {
        spawn(async move {
            // await κάτι, μετά ενημέρωσε ένα signal
        });
    },
    "Αποθήκευση"
}
```
Τα tasks του `spawn` ακυρώνονται αυτόματα όταν φύγει το component από την οθόνη.

✅ **Καλή πρακτική:** μη βάζεις `.unwrap()` σε δικτυακά αιτήματα μέσα στο `use_resource`: επέστρεψε `Result` και δείξε το σφάλμα στο UI. Ένα panic σε mobile app κλείνει ολόκληρη την εφαρμογή.

## Άσκηση (40')
1. `dx new dog-browser` (Bare-bones, router: **true**, default platform Desktop). Έλεγξε ότι το `Cargo.toml` έχει `features = ["router"]`.
2. `cargo add reqwest --features json` και `cargo add serde --features derive`.
3. Γράψε το `enum Route` με `Home {}`, `Dog { breed: String }` και `NotFound`.
4. Φτιάξε `NavBar` με `Link` προς την αρχική και `Outlet::<Route> {}`.
5. Στο `Home`, ένα `ul` με 4 ράτσες (`hound`, `pug`, `husky`, `beagle`), η καθεμία `Link` προς `Route::Dog { breed: ... }`.
6. Γράψε το `Dog` με `use_resource` όπως στη θεωρία, με κουμπί «Άλλος σκύλος».
7. Δοκίμασε μια λάθος ράτσα (π.χ. `Route::Dog { breed: "xyz".into() }`) και δες ότι εμφανίζεται μήνυμα σφάλματος και όχι crash.
8. **Bonus:** φέρε τη λίστα ρατσών από `https://dog.ceo/api/breeds/list/all` με δεύτερο `use_resource` στο `Home` (το `message` εκεί είναι `HashMap<String, Vec<String>>`).

Τρέξιμο: `dx serve --desktop` μέσα στο `projects/dog-browser`

## Κλείσιμο της μέρας
Τσέκαρε τη μέρα (κουτάκι παρακάτω) και κάνε `git add .`, `git commit -m "Εβδ. 11 – Μέρα 3"`, `git push`.
