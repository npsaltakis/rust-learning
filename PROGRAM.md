# 🦀 Rust για Desktop & Mobile: Πρόγραμμα

12 εβδομάδες · 1 ώρα τη μέρα · από το `cargo new` μέχρι μια εφαρμογή σε Windows/macOS/Linux, Android και iOS.

- **Μέρος 1 (εβδ. 1–5): Η γλώσσα.** Ownership, traits, errors, tests, async: όσα χρειάζεσαι για να γράφεις Rust με σιγουριά.
- **Μέρος 2 (εβδ. 6–8): Desktop.** Native GUI με egui, εφαρμογές με Tauri 2, installers, updater, CI.
- **Μέρος 3 (εβδ. 9–12): Android & iOS.** Tauri mobile, κοινός Rust πυρήνας σε Kotlin/Swift με UniFFI, Dioxus, δημοσίευση στα stores.

**Κάθε μέρα:** 20' θεωρία και 40' κώδικας. **Σαββατοκύριακο:** 1 ώρα για το μικρό project.

Τσέκαρε κάθε μέρα που τελειώνεις: από τη σελίδα (κουτάκι) ή εδώ, `[ ]` → `[x]`.

**Πηγές:** [The Rust Book](https://doc.rust-lang.org/book/) · [Rust by Example](https://doc.rust-lang.org/rust-by-example/) · [Rustlings](https://rustlings.rust-lang.org) · [egui](https://www.egui.rs) · [Tauri 2](https://v2.tauri.app) · [UniFFI](https://mozilla.github.io/uniffi-rs/) · [Dioxus](https://dioxuslabs.com/learn/)

## Εβδ. 1: Βασικά Rust
- [ ] [Μ1: Εγκατάσταση, `rustup`, `cargo`, το πρώτο πρόγραμμα](week01/day01/README.md)
- [ ] [Μ2: Μεταβλητές, `mut`, shadowing, βασικοί τύποι](week01/day02/README.md)
- [ ] [Μ3: Functions, expressions vs statements, σχόλια](week01/day03/README.md)
- [ ] [Μ4: Έλεγχος ροής: `if`, `loop`, `while`, `for`, ranges](week01/day04/README.md)
- [ ] [Μ5: Tuples, arrays, `String` vs `&str`, είσοδος από το τερματικό](week01/day05/README.md)
- [ ] [Σ/Κ: CLI μετατροπέας μονάδων](week01/weekend/README.md)
- [ ] [📝 Κουίζ εβδομάδας](week01/QUIZ.md)

## Εβδ. 2: Ownership & borrowing
- [ ] [Μ1: Ownership: stack, heap, move, `Clone`, `Copy`](week02/day01/README.md)
- [ ] [Μ2: References και borrowing: `&` και `&mut`](week02/day02/README.md)
- [ ] [Μ3: Slices: `&str`, `&[T]`](week02/day03/README.md)
- [ ] [Μ4: Structs, `impl`, methods, associated functions](week02/day04/README.md)
- [ ] [Μ5: Enums, `match`, `Option`, `if let`, `let else`](week02/day05/README.md)
- [ ] [Σ/Κ: Αποθήκη προϊόντων (inventory) στο τερματικό](week02/weekend/README.md)
- [ ] [📝 Κουίζ εβδομάδας](week02/QUIZ.md)

## Εβδ. 3: Errors, collections, traits, generics
- [ ] [Μ1: `Result`, ο τελεστής `?`, `panic!` και πότε](week03/day01/README.md)
- [ ] [Μ2: Collections: `Vec`, `HashMap`, `HashSet`](week03/day02/README.md)
- [ ] [Μ3: Modules, crates, `pub`, `use`, `Cargo.toml` και crates.io](week03/day03/README.md)
- [ ] [Μ4: Traits: ορισμός, default methods, `derive`, `Display`](week03/day04/README.md)
- [ ] [Μ5: Generics και trait bounds, `impl Trait`, `dyn Trait`](week03/day05/README.md)
- [ ] [Σ/Κ: CLI «Task tracker» με `clap` και `serde`](week03/weekend/README.md)
- [ ] [📝 Κουίζ εβδομάδας](week03/QUIZ.md)

## Εβδ. 4: Ποιότητα και προχωρημένα
- [ ] [Μ1: Lifetimes χωρίς φόβο](week04/day01/README.md)
- [ ] [Μ2: Closures και iterators](week04/day02/README.md)
- [ ] [Μ3: Smart pointers: `Box`, `Rc`, `RefCell`, `Arc`](week04/day03/README.md)
- [ ] [Μ4: Testing: unit, integration, doc tests](week04/day04/README.md)
- [ ] [Μ5: `clippy`, `rustfmt`, `cargo doc`, `thiserror` / `anyhow`](week04/day05/README.md)
- [ ] [Σ/Κ: Tests, clippy και CI (GitHub Actions) στο Task tracker](week04/weekend/README.md)
- [ ] [📝 Κουίζ εβδομάδας](week04/QUIZ.md)

## Εβδ. 5: Concurrency, async, δεδομένα
- [ ] [Μ1: Threads, `move` closures, channels](week05/day01/README.md)
- [ ] [Μ2: Κοινή κατάσταση: `Arc<Mutex<T>>`, `Send` / `Sync`](week05/day02/README.md)
- [ ] [Μ3: `async` / `await` και `tokio`](week05/day03/README.md)
- [ ] [Μ4: HTTP και JSON: `reqwest` + `serde`](week05/day04/README.md)
- [ ] [Μ5: SQLite με `rusqlite`, workspaces](week05/day05/README.md)
- [ ] [Σ/Κ: `movies-core`: ο κοινός πυρήνας για desktop και mobile](week05/weekend/README.md)
- [ ] [📝 Κουίζ εβδομάδας](week05/QUIZ.md)

## Εβδ. 6: Native GUI με egui
- [ ] [Μ1: GUI στη Rust: egui, iced, Slint, Tauri, Dioxus. Το πρώτο παράθυρο με `eframe`](week06/day01/README.md)
- [ ] [Μ2: Immediate mode: widgets, κατάσταση, events](week06/day02/README.md)
- [ ] [Μ3: Layout: panels, grids, scroll, παράθυρα](week06/day03/README.md)
- [ ] [Μ4: Αποθήκευση ρυθμίσεων, θέματα, γραμματοσειρές (ελληνικά)](week06/day04/README.md)
- [ ] [Μ5: Background εργασίες χωρίς να «παγώνει» το UI](week06/day05/README.md)
- [ ] [Σ/Κ: Το Task tracker με γραφικό περιβάλλον](week06/weekend/README.md)
- [ ] [📝 Κουίζ εβδομάδας](week06/QUIZ.md)

## Εβδ. 7: Tauri 2 για desktop
- [ ] [Μ1: Αρχιτεκτονική Tauri, `create-tauri-app`, δομή project](week07/day01/README.md)
- [ ] [Μ2: Commands: κλήση Rust από το frontend](week07/day02/README.md)
- [ ] [Μ3: State, events και errors ανάμεσα σε Rust και JS](week07/day03/README.md)
- [ ] [Μ4: Plugins: `fs`, `dialog`, `store`, `http`](week07/day04/README.md)
- [ ] [Μ5: Ασφάλεια: capabilities, permissions, CSP](week07/day05/README.md)
- [ ] [Σ/Κ: «Ταινίες» desktop app με Tauri + `movies-core`](week07/weekend/README.md)
- [ ] [📝 Κουίζ εβδομάδας](week07/QUIZ.md)

## Εβδ. 8: Desktop σε production
- [ ] [Μ1: Menus, system tray, πολλά παράθυρα, ειδοποιήσεις](week08/day01/README.md)
- [ ] [Μ2: Bundling: MSI / NSIS, `.dmg`, AppImage / `.deb`, εικονίδια](week08/day02/README.md)
- [ ] [Μ3: Code signing και auto-updater](week08/day03/README.md)
- [ ] [Μ4: Cross-platform CI με GitHub Actions (`tauri-action`)](week08/day04/README.md)
- [ ] [Μ5: Slint: δηλωτικό native UI, για σύγκριση](week08/day05/README.md)
- [ ] [Σ/Κ: Release v1.0 των «Ταινιών» με installers](week08/weekend/README.md)
- [ ] [📝 Κουίζ εβδομάδας](week08/QUIZ.md)

## Εβδ. 9: Tauri για Android & iOS
- [ ] [Μ1: Πώς τρέχει η Rust σε κινητό: targets, NDK, Xcode, cross-compilation](week09/day01/README.md)
- [ ] [Μ2: Setup Android: Android Studio, SDK, NDK, `tauri android init`](week09/day02/README.md)
- [ ] [Μ3: Setup iOS: Xcode, `tauri ios init`, simulator και συσκευή (θέλει Mac)](week09/day03/README.md)
- [ ] [Μ4: Mobile UI: responsive layout, safe areas, lifecycle](week09/day04/README.md)
- [ ] [Μ5: Mobile plugins: notifications, barcode, biometric, geolocation, haptics](week09/day05/README.md)
- [ ] [Σ/Κ: Οι «Ταινίες» στο κινητό σου](week09/weekend/README.md)
- [ ] [📝 Κουίζ εβδομάδας](week09/QUIZ.md)

## Εβδ. 10: Native mobile με κοινό Rust πυρήνα (UniFFI)
- [ ] [Μ1: Η ιδέα: UI native, λογική σε Rust. FFI και UniFFI](week10/day01/README.md)
- [ ] [Μ2: UniFFI: proc macros, records, enums, errors, objects](week10/day02/README.md)
- [ ] [Μ3: Android: `cargo-ndk`, `.so`, bindings σε Kotlin](week10/day03/README.md)
- [ ] [Μ4: Jetpack Compose που καλεί Rust](week10/day04/README.md)
- [ ] [Μ5: iOS: XCFramework, bindings σε Swift, SwiftUI](week10/day05/README.md)
- [ ] [Σ/Κ: `movies-core` σε native Android app](week10/weekend/README.md)
- [ ] [📝 Κουίζ εβδομάδας](week10/QUIZ.md)

## Εβδ. 11: Dioxus: ένας κώδικας, όλες οι πλατφόρμες
- [ ] [Μ1: Dioxus και `dx`: το πρώτο app, `rsx!`](week11/day01/README.md)
- [ ] [Μ2: Components, props, signals](week11/day02/README.md)
- [ ] [Μ3: Router, async δεδομένα, `use_resource`](week11/day03/README.md)
- [ ] [Μ4: Styling και assets, desktop και mobile από τον ίδιο κώδικα](week11/day04/README.md)
- [ ] [Μ5: Ποιο framework πότε: egui vs Tauri vs UniFFI vs Dioxus vs Slint](week11/day05/README.md)
- [ ] [Σ/Κ: Μια μικρή app σε Dioxus για desktop και Android](week11/weekend/README.md)
- [ ] [📝 Κουίζ εβδομάδας](week11/QUIZ.md)

## Εβδ. 12: Δημοσίευση και production
- [ ] [Μ1: Εικονίδια, splash, μέγεθος binary και performance](week12/day01/README.md)
- [ ] [Μ2: Android release: keystore, AAB, signing](week12/day02/README.md)
- [ ] [Μ3: Google Play Console: internal testing μέχρι production](week12/day03/README.md)
- [ ] [Μ4: iOS release: certificates, provisioning, TestFlight, App Store](week12/day04/README.md)
- [ ] [Μ5: Logging, crash reporting, updates μετά την κυκλοφορία](week12/day05/README.md)
- [ ] [Σ/Κ: Η δική σου app, από την ιδέα στο store 🏁](week12/weekend/README.md)
- [ ] [📝 Κουίζ εβδομάδας](week12/QUIZ.md)
