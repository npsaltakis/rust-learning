# 📝 Κουίζ · Εβδ. 11: Dioxus

## Στο Dioxus desktop γράφεις το UI σε JavaScript/React και τη λογική σε Rust, όπως στο Tauri.
- [ ] Σωστό
- [x] Λάθος
> Στο Dioxus και το UI γράφεται σε Rust με το `rsx!`. Χρησιμοποιεί WebView για να δείξει HTML/CSS, αλλά δεν τρέχει δικό σου JavaScript.

## Τι κάνει ο `dx` όταν τρέχεις `dx serve --desktop`;
- [ ] Ανοίγει την app στον browser
- [x] Χτίζει με `--no-default-features --features desktop` και ανοίγει παράθυρο
- [ ] Χτίζει για όλες τις πλατφόρμες ταυτόχρονα
- [ ] Δημιουργεί installer `.msi`
> Κάθε πλατφόρμα είναι Cargo feature (`desktop`, `mobile`, `web`) και ο `dx` ενεργοποιεί μόνο το σωστό.

## Τι εμφανίζεται μετά από δύο κλικ;
```rust
#[component]
fn App() -> Element {
    let mut count = use_signal(|| 10);
    rsx! {
        button { onclick: move |_| count += 5, "Μετρητής: {count}" }
    }
}
```
- [ ] `Μετρητής: 10`
- [ ] `Μετρητής: 15`
- [x] `Μετρητής: 20`
- [ ] Δεν κάνει compile, λείπει το `set`
> Το `Signal` υποστηρίζει `+=` και κάθε αλλαγή προκαλεί re-render: 10 → 15 → 20.

## Ένα `Signal<T>` είναι `Copy`, γι' αυτό μπορείς να το χρησιμοποιήσεις σε πολλά `move` closures χωρίς `clone()`.
- [x] Σωστό
- [ ] Λάθος
> Η τιμή ζει σε κεντρικό αποθετήριο του component. Το ίδιο το `Signal` είναι ένα μικρό «χερούλι» που αντιγράφεται φθηνά.

## Ποιο είναι το αντίστοιχο του React `useMemo(() => items.length, [items])`;
- [ ] `use_signal(move || items.len())`
- [x] `use_memo(move || items.read().len())`
- [ ] `use_effect(move || items.read().len())`
- [ ] `use_resource(move || items.len())`
> Το `use_memo` ξανατρέχει όταν αλλάξει κάποιο signal που διάβασε. Δεν υπάρχει dependency array.

## Κάνει compile;
```rust
#[derive(Clone, PartialEq)]
struct User { name: String }

#[component]
fn Card(user: User, on_click: EventHandler<String>) -> Element {
    let name = user.name.clone();
    rsx! {
        button { onclick: move |_| on_click.call(name.clone()), "{user.name}" }
    }
}
```
- [x] Ναι
- [ ] Όχι, τα props πρέπει να είναι `Copy`
- [ ] Όχι, το `EventHandler` δεν έχει `call`
- [ ] Όχι, τα components πρέπει να είναι snake_case
> Τα props θέλουν `Clone + PartialEq`, όχι `Copy`. Το παιδί ειδοποιεί τον γονιό με `EventHandler::call`.

## Τι τιμή έχει το `dog.read()` αμέσως μετά το πρώτο render ενός `use_resource`;
- [ ] `Some(Err(..))`
- [ ] `Some(Ok(..))`
- [x] `None`
- [ ] Panic, πρέπει πρώτα `.await`
> Το future ξεκινά μετά το render. Μέχρι να τελειώσει, η τιμή είναι `None`, που χρησιμοποιείς για «Φόρτωση...».

## Στον router του Dioxus, ένα `Link { to: Route::Dgo {} }` με λάθος όνομα διαδρομής θα το ανακαλύψεις μόνο όταν το πατήσεις.
- [ ] Σωστό
- [x] Λάθος
> Οι διαδρομές είναι variants ενός `enum` με `#[derive(Routable)]`. Ένα ανύπαρκτο variant δεν κάνει compile.

## Τι κάνει το `Outlet::<Route> {}` μέσα σε ένα layout component;
- [ ] Ανοίγει νέο παράθυρο
- [x] Δείχνει τη σελίδα της τρέχουσας διαδρομής μέσα στο layout
- [ ] Επιστρέφει στην προηγούμενη σελίδα
- [ ] Ορίζει τη διαδρομή 404
> Σαν το `<Outlet />` του React Router: το layout (π.χ. `NavBar`) μένει σταθερό και η σελίδα αλλάζει από κάτω.

## Τι γίνεται αν το αρχείο δεν υπάρχει;
```rust
static LOGO: Asset = asset!("/assets/logo.png");
```
- [ ] Η εικόνα δεν εμφανίζεται, χωρίς μήνυμα
- [ ] Panic όταν ανοίξει η app
- [x] Σφάλμα στο compile
- [ ] Ο `dx` κατεβάζει ένα placeholder
> Το `asset!` ελέγχει το αρχείο την ώρα του build, όπως ένα `import` εικόνας στο Vite.

## Στο Android, το `dirs::data_dir()` δίνει πάντα τον ιδιωτικό φάκελο της app, όπως το `getFilesDir()`.
- [ ] Σωστό
- [x] Λάθος
> Το `dirs` δεν έχει ειδικό κώδικα για Android και πέφτει στη λογική του Linux. Ο σωστός φάκελος έρχεται από το `Context.getFilesDir()`, που από Rust θέλει JNI.

## Ποια διαφορά έχουν τα `#[cfg(target_os = "android")]` και `cfg!(target_os = "android")`;
- [ ] Καμία
- [x] Το πρώτο αφαιρεί τον κώδικα από το build, το δεύτερο είναι `true`/`false` και ο κώδικας και των δύο κλάδων πρέπει να κάνει compile
- [ ] Το πρώτο δουλεύει μόνο σε desktop
- [ ] Το δεύτερο ελέγχεται την ώρα που τρέχει η app
> Το attribute κάνει conditional compilation. Το macro δίνει σταθερά που ο compiler συνήθως βελτιστοποιεί, αλλά όλος ο κώδικας ελέγχεται.

## Ποια επιλογή είναι η πιο ώριμη για mobile app με βαθιά χρήση native APIs και ομάδα με Android και iOS developers;
- [ ] egui
- [ ] Dioxus
- [x] UniFFI + native UI (Compose / SwiftUI)
- [ ] Slint
> Με native UI έχεις πρόσβαση σε κάθε επίσημο API και βιβλιοθήκη. Το κόστος είναι δύο UI codebases.

## Τι προτείνει το μάθημα πριν από μια σοβαρή επιλογή framework;
- [ ] Να διαλέξεις αυτό με τα περισσότερα stars στο GitHub
- [ ] Να ξεκινήσεις κατευθείαν το προϊόν και να αλλάξεις αν χρειαστεί
- [x] Ένα spike μίας μέρας με την ίδια οθόνη σε κάθε υποψήφιο, μετρήσεις, και ένα ADR
- [ ] Να ρωτήσεις ποιο είναι το πιο γρήγορο σε benchmarks
> Μετράς μέγεθος, εκκίνηση, μνήμη και χρόνο ανάπτυξης, και καταγράφεις την απόφαση για να ξέρεις αργότερα «γιατί».
