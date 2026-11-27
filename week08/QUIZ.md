# 📝 Κουίζ · Εβδ. 8: Desktop σε production

## Για να χρησιμοποιήσεις `TrayIconBuilder` στο Tauri 2 πρέπει να ενεργοποιήσεις το feature `tray-icon` στο crate `tauri`.
- [x] Σωστό
- [ ] Λάθος
> Χωρίς `cargo add tauri --features tray-icon` το module `tauri::tray` δεν είναι διαθέσιμο και ο κώδικας δεν κάνει compile.

## Τι κάνει αυτός ο κώδικας όταν ο χρήστης πατά το «✕» του κύριου παραθύρου;
```rust
.on_window_event(|window, event| {
    if let tauri::WindowEvent::CloseRequested { api, .. } = event {
        let _ = window.hide();
        api.prevent_close();
    }
})
```
- [ ] Κλείνει το app
- [x] Κρύβει το παράθυρο και το app συνεχίζει να τρέχει
- [ ] Ελαχιστοποιεί το παράθυρο στη γραμμή εργασιών
- [ ] Δεν κάνει compile
> Το `prevent_close()` ακυρώνει το κλείσιμο και το `hide()` κρύβει το παράθυρο. Γι' αυτό χρειάζεται «Έξοδος» στο menu του tray.

## Σε ποιο match ταιριάζει ένα κλικ στο item του menu με id `"quit"`;
```rust
let quit = MenuItem::with_id(app, "quit", "Έξοδος", true, None::<&str>)?;
```
- [ ] `match event.text() { "Έξοδος" => ... }`
- [x] `match event.id.as_ref() { "quit" => ... }`
- [ ] `match event.label() { "quit" => ... }`
- [ ] `match event.index() { 0 => ... }`
> Τα menu events ταιριάζουν με το **id** του item, όχι με το κείμενο που βλέπει ο χρήστης, που μπορεί να αλλάξει ή να μεταφραστεί.

## Στα Windows, η δημιουργία νέου παραθύρου με `WebviewWindowBuilder` μέσα σε sync command μπορεί να κάνει deadlock.
- [x] Σωστό
- [ ] Λάθος
> Είναι γνωστό θέμα με το WebView2. Δημιούργησε παράθυρα από `async` commands ή από ξεχωριστό thread.

## Ποια μορφή installer μπορεί να φτιαχτεί **μόνο** σε Windows;
- [ ] NSIS (`-setup.exe`)
- [x] MSI (WiX)
- [ ] AppImage
- [ ] `.deb`
> Το MSI θέλει το WiX Toolset και Windows. Το NSIS μπορεί (πειραματικά) να γίνει cross-compile από Linux/macOS.

## Τι κάνει το `npm run tauri icon ./app-icon.png`;
- [ ] Αλλάζει μόνο το εικονίδιο του tray
- [ ] Ανεβάζει το εικονίδιο στο GitHub Release
- [x] Παράγει από ένα τετράγωνο PNG/SVG όλα τα μεγέθη και τις μορφές (`.ico`, `.icns`, PNG) στο `src-tauri/icons/`
- [ ] Μετατρέπει το PNG σε SVG
> Ένα αρχείο πηγή, όλα τα εικονίδια για κάθε πλατφόρμα. Το build χρησιμοποιεί όσα αναφέρει το `bundle.icon`.

## Με NSIS και `installMode: "currentUser"`, ο χρήστης χρειάζεται δικαιώματα admin για να εγκαταστήσει το app.
- [ ] Σωστό
- [x] Λάθος
> Το `currentUser` εγκαθιστά στο `%LOCALAPPDATA%` χωρίς admin. Admin χρειάζεται για `perMachine` ή `both`.

## Ποια πρόταση για το ιδιωτικό κλειδί του updater (`tauri signer generate`) είναι σωστή;
- [ ] Μπαίνει στο `tauri.conf.json` ως `pubkey`
- [ ] Μπορεί να γίνει commit αφού έχει κωδικό
- [x] Αν χαθεί, οι υπάρχοντες χρήστες δεν μπορούν να πάρουν ποτέ ξανά update
- [ ] Αντικαθιστά το code signing των Windows
> Στο config μπαίνει μόνο το δημόσιο κλειδί. Το ιδιωτικό ζει σε password manager και σε CI secrets, ποτέ στο git.

## Τι περιέχει το πεδίο `signature` μιας πλατφόρμας στο `latest.json`;
- [ ] Το path του αρχείου `.sig`
- [ ] Ένα URL προς το `.sig`
- [x] Το περιεχόμενο του αρχείου `.sig`
- [ ] Το δημόσιο κλειδί
> Ο updater ελέγχει το κατεβασμένο αρχείο με αυτή την υπογραφή και το `pubkey` του app. Το `tauri-action` γράφει το `latest.json` αυτόματα.

## Το Tauri διαβάζει το `TAURI_SIGNING_PRIVATE_KEY` από το αρχείο `.env` του project.
- [ ] Σωστό
- [x] Λάθος
> Τα docs λένε ρητά ότι το `.env` δεν λειτουργεί εδώ. Όρισε τη μεταβλητή στο shell ή στα secrets του CI.

## Τι κάνει το `__VERSION__` στο `tagName: v__VERSION__` του `tauri-action`;
- [ ] Είναι ο αριθμός του workflow run
- [x] Αντικαθίσταται με την έκδοση του app (π.χ. από το `version` του `tauri.conf.json`)
- [ ] Είναι το hash του commit
- [ ] Πρέπει να το αντικαταστήσεις εσύ με το χέρι πριν από κάθε release
> Έτσι το tag και ο τίτλος του release ακολουθούν την έκδοση του app. Το tag που σπρώχνεις πρέπει να ταιριάζει (`v1.0.0` για `1.0.0`).

## Γιατί το release workflow έχει `permissions: contents: write`;
- [ ] Για να διαβάσει τον κώδικα
- [x] Για να μπορεί το `GITHUB_TOKEN` να δημιουργήσει release και να ανεβάσει αρχεία
- [ ] Για να γράψει στο cache του Rust
- [ ] Για να διαβάσει τα secrets
> Χωρίς δικαίωμα εγγραφής στα contents παίρνεις `Resource not accessible by integration`.

## Στο Slint, πώς χειρίζεσαι από τη Rust το `callback reset-requested();`;
- [ ] `ui.reset-requested(|| { ... })`
- [ ] `ui.on_reset_requested = || { ... }`
- [x] `ui.on_reset_requested(move || { ... })`
- [ ] `ui.listen("reset-requested", || { ... })`
> Για κάθε callback παράγονται `on_<όνομα>` και `invoke_<όνομα>`, με τις παύλες να γίνονται underscores.

## Τι λείπει ή είναι λάθος εδώ;
```rust
let ui = Counter::new()?;
ui.on_reset_requested(move || {
    ui.set_counter(0);
});
ui.run()
```
- [ ] Τίποτα, είναι το προτεινόμενο μοτίβο
- [ ] Λείπει `async` στο closure
- [ ] Το `set_counter` δεν υπάρχει για `in-out` properties
- [x] Το `ui` γίνεται move στο closure, άρα δεν μπορεί να χρησιμοποιηθεί μετά στο `ui.run()`. Θέλει `as_weak()` + `upgrade()`
> Μετά το `move` το `ui` ανήκει στο closure (compile error στο `ui.run()`), και θα δημιουργούσε και κύκλο αναφορών. Το σωστό είναι ένα weak handle.
