# 📝 Κουίζ · Εβδ. 12: Δημοσίευση και production

## Τι προκαλεί αυτή η ρύθμιση;
```toml
[profile.release]
panic = "abort"
```
- [ ] Τα panics αγνοούνται και η app συνεχίζει
- [ ] Τα panics γίνονται αυτόματα `Result::Err`
- [x] Ένα panic κλείνει αμέσως την app, χωρίς unwinding και χωρίς `catch_unwind`
- [ ] Ισχύει μόνο στο `cargo run`
> Κερδίζεις λίγο μέγεθος, αλλά χάνεις το unwinding: π.χ. το UniFFI δεν μπορεί πια να μετατρέψει panic σε exception στο Kotlin/Swift.

## Σε cargo workspace, ένα `[profile.release]` μέσα στο `Cargo.toml` ενός member crate εφαρμόζεται κανονικά.
- [ ] Σωστό
- [x] Λάθος
> Τα profiles διαβάζονται μόνο από το `Cargo.toml` της ρίζας του workspace. Στα members αγνοούνται με warning.

## Ποια ρύθμιση κάνει το release build πολύ πιο αργό, αλλά συνήθως μικρότερο και γρηγορότερο binary;
- [ ] `strip = true`
- [x] `lto = true`
- [ ] `opt-level = 0`
- [ ] `debug = true`
> Το Link Time Optimization βελτιστοποιεί πάνω από όλα τα crates μαζί την ώρα του linking, με κόστος χρόνου build.

## Τι `versionCode` βγάζει το Tauri για `"version": "2.3.4"` αν δεν ορίσεις `bundle.android.versionCode`;
- [ ] `234`
- [ ] `20304`
- [x] `2003004`
- [ ] `4`
> Ο τύπος είναι `major*1000000 + minor*1000 + patch`. Το `versionCode` πρέπει να μεγαλώνει σε κάθε upload.

## Το upload keystore μπορεί να γίνει commit σε private repo, αρκεί ο κωδικός να μην είναι στο repo.
- [ ] Σωστό
- [x] Λάθος
> Keystore και `keystore.properties` μένουν εκτός git, ακόμα και σε private repo. Στο CI μπαίνουν ως secrets.

## Ποια μορφή πακέτου απαιτεί το Google Play για νέες apps;
- [ ] APK
- [x] AAB (Android App Bundle)
- [ ] IPA
- [ ] ZIP με τα `.so`
> Το Play παίρνει το AAB και φτιάχνει για κάθε συσκευή APK μόνο με το ABI και τους πόρους της.

## Με το Play App Signing, ποιο κλειδί υπογράφει τα APK που κατεβάζουν οι χρήστες;
- [ ] Το upload key σου
- [x] Το app signing key που κρατάει η Google
- [ ] Το debug keystore του Android Studio
- [ ] Κανένα, τα APK από το Play δεν υπογράφονται
> Εσύ υπογράφεις το AAB με το upload key· η Google υπογράφει τα τελικά APK με το app signing key.

## Τι ζητά η Google, σύμφωνα με τη σελίδα βοήθειας, από νέους προσωπικούς λογαριασμούς πριν το production;
- [ ] Τίποτα ιδιαίτερο
- [ ] Open testing με 1.000 χρήστες
- [x] Closed test με τουλάχιστον 12 testers opted-in συνεχόμενα για 14 ημέρες
- [ ] Ένα internal test μίας ημέρας
> Ισχύει για προσωπικούς λογαριασμούς που δημιουργήθηκαν μετά τις 13/11/2023. Οι αριθμοί έχουν αλλάξει στο παρελθόν, άρα έλεγξε την τρέχουσα πολιτική.

## Στο iOS, τι δένει ένα certificate με ένα App ID (και για development, με συγκεκριμένες συσκευές);
- [ ] Το `Info.plist`
- [x] Το provisioning profile
- [ ] Το TestFlight
- [ ] Το `tauri.conf.json`
> Το provisioning profile είναι το «συμβόλαιο» που επιτρέπει σε ένα υπογεγραμμένο build να τρέξει. Το Xcode μπορεί να το διαχειρίζεται αυτόματα.

## Στο TestFlight, οι internal testers χρειάζονται beta review από την Apple πριν εγκαταστήσουν το build.
- [ ] Σωστό
- [x] Λάθος
> Οι internal testers (μέλη της ομάδας στο App Store Connect) δεν χρειάζονται review. Οι external χρειάζονται.

## Τι πρόβλημα έχει αυτός ο κώδικας;
```rust
fn main() {
    let _ = sentry::init(sentry::ClientOptions {
        release: sentry::release_name!(),
        ..Default::default()
    });
    run_app();
}
```
- [ ] Δεν κάνει compile
- [x] Το guard γίνεται drop αμέσως, άρα τα events δεν στέλνονται αξιόπιστα
- [ ] Το `release_name!` δουλεύει μόνο σε debug
- [ ] Τίποτα, είναι σωστό
> Με `let _ =` η τιμή γίνεται drop στο ίδιο statement. Γράψε `let _guard = ...` για να ζει μέχρι το τέλος του `main`.

## Σε Android, ένα `println!` μέσα σε native Rust βιβλιοθήκη εμφανίζεται κανονικά στο logcat.
- [ ] Σωστό
- [x] Λάθος
> Το stdout της native βιβλιοθήκης δεν πάει στο logcat. Χρειάζεσαι `tauri-plugin-log`, `android_logger` ή αντίστοιχο layer.

## Πώς φτάνει μια νέα έκδοση του Rust κώδικα σε μια Tauri app στο Android;
- [ ] Με το `tauri-plugin-updater`, όπως στο desktop
- [ ] Η app κατεβάζει το νέο `.so` από τον server σου
- [x] Μέσω νέας έκδοσης στο Google Play
- [ ] Με push notification
> Το updater plugin είναι για desktop. Σε mobile οι πολιτικές των stores απαγορεύουν λήψη εκτελέσιμου κώδικα εκτός store.

## Ποιο είναι σωστό για logs σε production;
- [ ] Γράφουμε το API key στο `info!` για να ξέρουμε ποιο χρησιμοποιήθηκε
- [ ] Το επίπεδο είναι πάντα `trace` για να μη χάνουμε τίποτα
- [x] Καθόλου secrets ή προσωπικά δεδομένα· `#[instrument(skip(...))]` για ευαίσθητα ορίσματα
- [ ] Τα logs δεν χρειάζονται, αρκεί το crash reporting
> Τα logs αντιγράφονται, στέλνονται και αποθηκεύονται. Ό,τι μπει εκεί πρέπει να θεωρείται εκτεθειμένο.
