# Εβδ. 5 – Μέρα 4: HTTP και JSON: `reqwest` + `serde` 🌐

Σχεδόν κάθε εφαρμογή μιλάει με κάποιο API. Στην PHP έχεις Guzzle ή `Http::get()` της Laravel, στο TypeScript `fetch`. Στη Rust ο συνδυασμός είναι `reqwest` (HTTP client) + `serde` (JSON ↔ structs). Σήμερα στήνουμε και τη ρύθμιση TLS που θα χρειαστούμε όταν η ίδια Rust τρέξει σε Android και iOS.

**Χρόνος:** Θεωρία 20' · Άσκηση 40'

## Θεωρία (20')

### 1. Dependencies (και γιατί όχι τα defaults)
```powershell
cargo add tokio --features full
cargo add serde --features derive
cargo add reqwest --no-default-features --features json,query,rustls
```
- `json`: τα `.json(...)` για request και response.
- `query`: το `.query(...)` για παραμέτρους URL (στο `reqwest` 0.13 είναι **ξεχωριστό** feature).
- `rustls`: TLS γραμμένο σε Rust, χωρίς OpenSSL ή SChannel του λειτουργικού.

🆕 Στο `reqwest` 0.13 το feature λέγεται `rustls` (παλιότερα `rustls-tls`) και το `rustls` είναι πλέον και το default. Βάζουμε `--no-default-features` για να ξέρουμε **ακριβώς** τι μπαίνει στο build. Σε παλιά tutorials θα δεις `features = ["json", "rustls-tls"]`: αυτό ισχύει για το 0.12. Επιβεβαίωσε στο [docs.rs/reqwest](https://docs.rs/crate/reqwest/latest/features) αν έχεις άλλη έκδοση.

💡 **Γιατί rustls και όχι native-tls;** Το `native-tls` στο Linux/Android θέλει OpenSSL για τον target, που σημαίνει cross-compile της OpenSSL για κάθε αρχιτεκτονική κινητού. Το `rustls` γίνεται compile μαζί με το υπόλοιπο crate για όποιον target του πεις. Στην εβδ. 9 αυτό σημαίνει ένα `cargo build --target aarch64-linux-android` που απλώς δουλεύει.

⚠️ Το `rustls` στο `reqwest` 0.13 χρησιμοποιεί ως crypto provider το `aws-lc-rs`, που κάνει compile κώδικα C. Στα Windows x64, αν το build του `aws-lc-sys` αποτύχει ζητώντας **NASM**, είτε το εγκαθιστάς (`winget install NASM.NASM`) είτε ορίζεις `$env:AWS_LC_SYS_PREBUILT_NASM = "1"` πριν το `cargo build`. Λεπτομέρειες: [aws-lc-rs requirements](https://aws.github.io/aws-lc-rs/requirements/windows.html).

### 2. `serde`: JSON σε struct
```rust
use serde::{Deserialize, Serialize};

#[derive(Debug, Deserialize, Serialize)]
#[serde(rename_all = "camelCase")]   // userId στο JSON → user_id στη Rust
struct Todo {
    user_id: u32,
    id: u32,
    title: String,
    completed: bool,
}
```
Σαν ένα TypeScript `interface`, με τη διαφορά ότι ο έλεγχος γίνεται **στην πραγματικότητα**: αν λείπει ένα πεδίο ή έχει λάθος τύπο, παίρνεις `Err`, όχι `undefined` τρεις οθόνες αργότερα.

### 3. Attributes του serde που θα χρειαστείς
| Attribute | Τι κάνει |
|---|---|
| `#[serde(rename_all = "camelCase")]` | ονόματα πεδίων σε camelCase |
| `#[serde(rename = "type")]` | ένα πεδίο με άλλο όνομα (π.χ. δεσμευμένη λέξη) |
| `#[serde(default)]` | αν λείπει, παίρνει `Default::default()` |
| `Option<T>` | το πεδίο μπορεί να είναι `null` ή να λείπει |
| `#[serde(skip_serializing_if = "Option::is_none")]` | μην το γράψεις αν είναι `None` |

Πεδία του JSON που **δεν** δηλώνεις στο struct απλώς αγνοούνται. Δηλώνεις μόνο όσα θες.

### 4. GET με `reqwest`
```rust
#[tokio::main]
async fn main() -> Result<(), reqwest::Error> {
    let client = reqwest::Client::new();
    let todo: Todo = client
        .get("https://jsonplaceholder.typicode.com/todos/1")
        .send()
        .await?
        .error_for_status()?   // 404/500 → Err
        .json()
        .await?;
    println!("{todo:#?}");
    Ok(())
}
```
- Δύο `.await`: ένα για τα headers (`send`), ένα για το body (`json`).
- ⚠️ Χωρίς `error_for_status()` ένα 404 **δεν** είναι error για το reqwest: θα προσπαθήσει να κάνει parse τη σελίδα σφάλματος.
- ✅ **Καλή πρακτική:** φτιάξε **ένα** `Client` και ξαναχρησιμοποίησέ το. Κρατάει connection pool, σαν ένα Guzzle client που κάνεις inject.

### 5. Query parameters, headers, POST
```rust
let todos: Vec<Todo> = client
    .get("https://jsonplaceholder.typicode.com/todos")
    .query(&[("userId", "1"), ("completed", "false")]) // ?userId=1&completed=false
    .header("Accept-Language", "el-GR")
    .send().await?
    .json().await?;

let created: Todo = client
    .post("https://jsonplaceholder.typicode.com/todos")
    .json(&Todo { user_id: 1, id: 0, title: "Νέο".into(), completed: false })
    .send().await?
    .json().await?;
```
Το `.query()` κάνει σωστό URL-encoding (π.χ. ελληνικά, κενά), σαν το `http_build_query`.

### 6. `serde_json` χωρίς HTTP
```powershell
cargo add serde_json
```
```rust
let json = r#"{"userId":1,"id":7,"title":"Γάλα","completed":true}"#;
let t: Todo = serde_json::from_str(json)?;
let back = serde_json::to_string_pretty(&t)?;
let any: serde_json::Value = serde_json::from_str(json)?; // χωρίς struct
println!("{}", any["title"]);                            // "Γάλα"
```
Το `serde_json::Value` είναι σαν `json_decode($s, true)`: χρήσιμο για εξερεύνηση, αλλά για πραγματικό κώδικα προτίμησε structs.

### 7. Τύποι για «περιτύλιγμα» αποκρίσεων
Πολλά APIs επιστρέφουν `{ "page": 1, "results": [...] }`. Το μοντελοποιείς με generic:
```rust
#[derive(Debug, Deserialize)]
struct Page<T> {
    page: u32,
    results: Vec<T>,
}
```
Αυτό ακριβώς θα κάνουμε στο Σ/Κ με το TMDB.

## Άσκηση (40')
1. `cargo new week05/day04/exercise --name w05d04` και πρόσθεσε `tokio`, `serde`, `serde_json`, `reqwest` όπως στην ενότητα 1.
2. Όρισε `struct Todo` και `struct User { id: u32, name: String, email: String }` (από το `https://jsonplaceholder.typicode.com/users/1`).
3. Γράψε `async fn get_user(client: &reqwest::Client, id: u32) -> Result<User, reqwest::Error>` με `error_for_status()`.
4. Γράψε `async fn todos_of(client: &reqwest::Client, user_id: u32) -> Result<Vec<Todo>, reqwest::Error>` με `.query(...)`.
5. Στο `main` φέρε **ταυτόχρονα** με `tokio::join!` τον χρήστη 1 και τα todos του, και τύπωσε κάτι σαν «Leanne Graham: 11/20 ολοκληρωμένα» (μέτρα με `iter().filter(...)`).
6. Ζήτησε το `/users/9999` και δες το `Err` που δίνει το `error_for_status()`. Βγάλ' το και δες τι error παίρνεις τώρα (parse error).
7. Μετέτρεψε έναν `User` σε JSON με `serde_json::to_string_pretty` και γράψ' τον σε αρχείο `user.json` με `std::fs::write`.
8. **Bonus:** πρόσθεσε στο `User` πεδίο `website: Option<String>` και ένα πεδίο που **δεν** υπάρχει στο API με `#[serde(default)]`. Επιβεβαίωσε ότι το parse πετυχαίνει.

Τρέξιμο: `cargo run` μέσα στο `week05/day04/exercise`

## Κλείσιμο της μέρας
Τσέκαρε τη μέρα (κουτάκι παρακάτω) και κάνε `git add .`, `git commit -m "Εβδ. 5 – Μέρα 4"`, `git push`.
