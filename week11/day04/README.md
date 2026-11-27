# Εβδ. 11 – Μέρα 4: Styling και assets, desktop και mobile από τον ίδιο κώδικα 🎨

Επειδή το Dioxus ζωγραφίζει σε WebView, το styling είναι **σκέτο CSS**: ό,τι ξέρεις από το web ισχύει. Σήμερα βλέπουμε πώς φορτώνεις CSS και εικόνες με το `asset!`, πώς γράφεις κώδικα που αλλάζει ανά πλατφόρμα και πώς τρέχεις την ίδια app σε Android.

**Χρόνος:** Θεωρία 20' · Άσκηση 40'

## Θεωρία (20')

### 1. Τρεις τρόποι για styling
```rust
rsx! {
    // 1. inline attributes: κάθε CSS property είναι attribute με snake_case
    div { padding: "12px", background_color: "#eef", "Inline" }

    // 2. inline style string
    div { style: "padding: 12px; border-radius: 8px;", "Style" }

    // 3. class από αρχείο CSS (προτιμότερο για κάτι μεγαλύτερο)
    div { class: "card", "Με class" }
}
```
Υπάρχει και υποστήριξη **Tailwind** από τον `dx` (το ρωτάει ο `dx new`). Για αυτό το μάθημα μένουμε σε απλό CSS.

### 2. Το `asset!` και το `document::Stylesheet`
```rust
use dioxus::prelude::*;

static MAIN_CSS: Asset = asset!("/assets/main.css");
static LOGO: Asset = asset!("/assets/logo.png");

#[component]
fn App() -> Element {
    rsx! {
        document::Stylesheet { href: MAIN_CSS }   // σαν <link rel="stylesheet">
        img { src: LOGO, width: "64" }
        div { class: "card", "Γεια!" }
    }
}
```
- Η διαδρομή ξεκινά με `/` και είναι **σχετική με τη ρίζα του crate** (εκεί που είναι το `Cargo.toml`).
- Το `asset!` ελέγχεται στο compile: αν το αρχείο δεν υπάρχει, **δεν κάνει build**. Σαν το `import logo from './logo.png'` του Vite.
- Ο `dx` αντιγράφει το αρχείο στο τελικό bundle (desktop installer, APK) και του δίνει μοναδικό όνομα με hash, για caching.
- Σε αντίθεση με το `include_bytes!`, **δεν** βάζει το περιεχόμενο μέσα στο εκτελέσιμο.

Άλλα στοιχεία του `<head>`: `document::Title { "Σημειώσεις" }`, `document::Link { rel: "icon", href: asset!("/assets/favicon.ico") }`.

### 3. Ένα CSS για κινητό και desktop
Σε κινητό η οθόνη είναι στενή και τα δάχτυλα χοντρά. Ό,τι έμαθες στην εβδ. 9 για responsive layout ισχύει αυτούσιο:
```css
:root { font-family: system-ui, sans-serif; }
body { margin: 0; padding: env(safe-area-inset-top) 12px env(safe-area-inset-bottom); }
button { min-height: 44px; padding: 0 16px; }      /* αρκετά μεγάλο για δάχτυλο */
.list { display: flex; flex-direction: column; gap: 8px; }
@media (min-width: 700px) {
  .list { max-width: 640px; margin: 0 auto; }
}
```
⚠️ Κάθε WebView έχει μικροδιαφορές (WebView2 στα Windows = Chromium, Android System WebView = Chromium, iOS = WebKit). Δοκίμαζε το CSS σε **κάθε** πλατφόρμα πριν το release.

### 4. Κώδικας ανά πλατφόρμα
Δύο εργαλεία, και τα δύο της Rust (όχι του Dioxus):
```rust
// α) Cargo features: ποιο Dioxus renderer χτίζεται
#[cfg(feature = "desktop")]
fn platform_name() -> &'static str { "desktop" }
#[cfg(feature = "mobile")]
fn platform_name() -> &'static str { "mobile" }

// β) target_os: σε ποιο λειτουργικό τρέχουμε
fn data_hint() -> &'static str {
    if cfg!(target_os = "android") { "Android" }
    else if cfg!(target_os = "windows") { "Windows" }
    else { "άλλο" }
}
```
- `#[cfg(...)]` αφαιρεί εντελώς τον κώδικα από το build (σαν `#ifdef`).
- `cfg!(...)` είναι σταθερά `true`/`false`· ο κώδικας και των δύο κλάδων πρέπει να κάνει compile.

⚠️ Αν χρησιμοποιήσεις `#[cfg(feature = "desktop")]` και `#[cfg(feature = "mobile")]`, σιγουρέψου ότι σε κάθε build ενεργοποιείται **ακριβώς ένα** από τα δύο. Ο `dx` το κάνει (απενεργοποιεί τα default features), το σκέτο `cargo build` όχι.

### 5. Ρυθμίσεις παραθύρου στο desktop
```rust
fn main() {
    dioxus::LaunchBuilder::new()
        .with_cfg(desktop! {
            dioxus::desktop::Config::new().with_window(
                dioxus::desktop::WindowBuilder::new()
                    .with_title("Σημειώσεις")
                    .with_inner_size(dioxus::desktop::LogicalSize::new(420.0, 640.0)),
            )
        })
        .launch(App);
}
```
Το macro `desktop! { ... }` κρατάει το config μόνο όταν χτίζεις για desktop· στο Android απλώς αγνοείται.

### 6. Η ίδια app σε Android
Προαπαιτούμενα από την εβδ. 9: Android Studio, SDK, NDK, `ANDROID_HOME`, `NDK_HOME` και τα targets:
```powershell
rustup target add aarch64-linux-android armv7-linux-androideabi i686-linux-android x86_64-linux-android
```
Ξεκίνα emulator από το Android Studio (Device Manager) ή σύνδεσε κινητό με USB debugging, και:
```powershell
dx serve --android
```
Ο `dx` χτίζει με `--features mobile`, φτιάχνει από κάτω ένα Gradle project, εγκαθιστά το APK και το ανοίγει. Το όνομα πακέτου (`com.example.xyz`) έρχεται από το `Dioxus.toml`:
```toml
[application]
name = "notes-dioxus"

[bundle]
identifier = "com.example.notesdioxus"
publisher = "Το όνομά σου"
```
💡 Για iOS: `dx serve --ios` σε Mac με Xcode (simulator). Χωρίς Mac, μένεις σε desktop και Android.

✅ **Καλή πρακτική:** κράτα το UI ίδιο σε όλες τις πλατφόρμες και απομόνωσε τις διαφορές (διαδρομές αρχείων, permissions) σε **μία** μικρή μονάδα, π.χ. `src/platform.rs`. Έτσι το `#[cfg]` δεν σκορπίζεται παντού.

## Άσκηση (40')
Συνέχεια στο `projects/hello-dioxus` (λίστα αγορών από τη Μέρα 2).
1. Φτιάξε `assets/main.css` με κλάσεις `.card`, `.list`, `.bought` (διαγραμμένο κείμενο) και το `@media` της θεωρίας.
2. Φόρτωσέ το με `static MAIN_CSS: Asset = asset!("/assets/main.css");` και `document::Stylesheet`.
3. Βάλε ένα εικονίδιο `assets/cart.png` στην κορυφή με `img { src: asset!("/assets/cart.png") }`. Σβήσε προσωρινά το αρχείο και δες το compile error.
4. Πρόσθεσε `src/platform.rs` με `pub fn platform_name() -> &'static str` που επιστρέφει "Android", "Windows" ή "άλλο" με `cfg!`. Δείξ' το στο κάτω μέρος της οθόνης.
5. Άλλαξε το `main` ώστε στο desktop το παράθυρο να έχει τίτλο και μέγεθος 420×640.
6. Συμπλήρωσε `identifier` στο `Dioxus.toml`.
7. Άνοιξε emulator και τρέξε `dx serve --android`. Έλεγξε ότι τα κουμπιά είναι εύκολα στο πάτημα.
8. **Bonus:** δοκίμασε το `dx serve --web` (θέλει feature `web` και `rustup target add wasm32-unknown-unknown`). Ίδιος κώδικας, τρίτη πλατφόρμα.

Τρέξιμο: `dx serve --desktop` και `dx serve --android` μέσα στο `projects/hello-dioxus`

## Κλείσιμο της μέρας
Τσέκαρε τη μέρα (κουτάκι παρακάτω) και κάνε `git add .`, `git commit -m "Εβδ. 11 – Μέρα 4"`, `git push`.
