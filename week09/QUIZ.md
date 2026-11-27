# 📝 Κουίζ · Εβδ. 9: Tauri για Android & iOS

## Ποιο target triple αντιστοιχεί στο Android ABI `arm64-v8a`, δηλαδή σε σχεδόν όλα τα σημερινά κινητά;
- [ ] `armv7-linux-androideabi`
- [x] `aarch64-linux-android`
- [ ] `x86_64-linux-android`
- [ ] `aarch64-apple-ios`
> Το `aarch64` είναι το 64-bit ARM. Το `armv7` είναι τα παλιά 32-bit κινητά και το `x86_64-linux-android` τρέχει κυρίως στον emulator του PC.

## Το `cargo check --target aarch64-linux-android` μπορεί να πετύχει ακόμα κι αν δεν έχεις ρυθμίσει NDK linker.
- [x] Σωστό
- [ ] Λάθος
> Το `check` κάνει μόνο ανάλυση τύπων και borrow checking, χωρίς τελικό link. Το `build` όμως χρειάζεται τον linker του NDK (και clang για crates με κώδικα C).

## Γιατί στο `movies-core` χρησιμοποιήσαμε `rusqlite` με το feature `bundled`;
- [ ] Για να είναι πιο γρήγορα τα queries
- [ ] Γιατί χωρίς αυτό το `rusqlite` δεν υποστηρίζει transactions
- [x] Για να γίνει compile η SQLite μαζί με το crate και να μη χρειάζεται `libsqlite3` του συστήματος για το target
- [ ] Για να κρυπτογραφείται η βάση
> Όταν κάνεις cross-compile για Android ή iOS, δεν υπάρχει «system SQLite» για να γίνει link. Με το `bundled` ο κώδικας C της SQLite χτίζεται με τον compiler του target.

## Τι κάνει αυτό το attribute;
```rust
#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() { /* ... */ }
```
- [ ] Εκτελεί το `run` μόνο σε desktop
- [x] Βάζει το `tauri::mobile_entry_point` μόνο όταν χτίζεις για Android/iOS, ώστε το `run` να γίνει το σημείο εκκίνησης της app στο κινητό
- [ ] Κάνει το `run` async
- [ ] Είναι απαραίτητο μόνο για iOS
> Το `cfg_attr(συνθήκη, attribute)` εφαρμόζει το attribute μόνο αν ισχύει η συνθήκη. Στο desktop το `main.rs` καλεί απλώς `app_lib::run()`.

## Σε μια Tauri app για Android, γιατί το Vite πρέπει να ακούει στη διεύθυνση του `TAURI_DEV_HOST` και όχι μόνο στο `localhost`;
- [ ] Γιατί το Android δεν υποστηρίζει HTTP
- [x] Γιατί το WebView τρέχει μέσα στο κινητό και εκεί το `localhost` είναι το ίδιο το κινητό, όχι το PC
- [ ] Για να δουλεύει το TypeScript
- [ ] Γιατί το Gradle το απαιτεί για να χτίσει APK
> Ο dev server τρέχει στο PC. Το κινητό ή ο emulator πρέπει να τον βρει σε διεύθυνση δικτύου, την οποία το Tauri CLI περνάει στο `TAURI_DEV_HOST`.

## Μπορείς να χτίσεις και να τρέξεις την Tauri app σε iOS simulator από Windows 11, αν εγκαταστήσεις τα iOS Rust targets.
- [ ] Σωστό
- [x] Λάθος
> Το `rustup target add` φέρνει μόνο τη standard library. Ο linker, το iOS SDK, ο simulator και το code signing υπάρχουν μόνο στο Xcode, που τρέχει μόνο σε macOS.

## Η μεταβλητή `JAVA_HOME` για το Tauri Android στα Windows δείχνει συνήθως σε...
- [ ] Μια ξεχωριστή εγκατάσταση Oracle JDK που πρέπει να κατεβάσεις
- [ ] Τον φάκελο του NDK
- [x] Το `jbr` μέσα στον φάκελο του Android Studio
- [ ] Το `%LOCALAPPDATA%\Android\Sdk`
> Το Android Studio φέρνει δικό του JDK (JetBrains Runtime). Το SDK δηλώνεται στο `ANDROID_HOME` και το NDK στο `NDK_HOME`.

## Κάνει compile στο **desktop** αυτό το `lib.rs`, αν το `tauri-plugin-haptics` έχει προστεθεί μόνο κάτω από `[target.'cfg(any(target_os = "android", target_os = "ios"))'.dependencies]`;
```rust
.setup(|app| {
    app.handle().plugin(tauri_plugin_haptics::init())?;
    Ok(())
})
```
- [ ] Σωστό
- [x] Λάθος
> Στο desktop το crate δεν υπάρχει καθόλου, άρα το `tauri_plugin_haptics` δεν βρίσκεται. Η καταχώριση θέλει `#[cfg(mobile)]` από πάνω.

## Γιατί βάζουμε τα permissions των mobile plugins σε ξεχωριστό `capabilities/mobile.json` με `"platforms": ["iOS", "android"]`;
- [ ] Γιατί το Tauri διαβάζει μόνο ένα permission ανά αρχείο
- [x] Για να ισχύουν μόνο σε κινητό, ώστε το desktop build να μη ζητάει permissions από plugins που δεν έχει
- [ ] Για να επιταχύνει το build
- [ ] Γιατί το `default.json` δεν επιτρέπεται σε Android
> Τα capabilities μπορούν να περιοριστούν ανά πλατφόρμα. Έτσι κάθε build ενεργοποιεί μόνο ό,τι πραγματικά υπάρχει σε αυτό.

## Ποιο κλειδί πρέπει να υπάρχει στο `Info.ios.plist` για το barcode-scanner;
- [ ] `NSFaceIDUsageDescription`
- [ ] `NSLocationWhenInUseUsageDescription`
- [x] `NSCameraUsageDescription`
- [ ] `NSPhotoLibraryUsageDescription`
> Το σκανάρισμα χρησιμοποιεί την κάμερα. Χωρίς το κείμενο εξήγησης, το iOS κλείνει την app τη στιγμή που ζητάει την άδεια.

## Τι τυπώνει αυτό σε APK για Android και τι στο `.exe` των Windows;
```rust
#[tauri::command]
fn is_mobile() -> bool {
    cfg!(mobile)
}
```
- [x] `true` στο APK, `false` στο `.exe`
- [ ] `false` και στα δύο, γιατί το `cfg!` ελέγχει την ώρα εκτέλεσης
- [ ] `true` και στα δύο
- [ ] Δεν κάνει compile, το `mobile` δεν είναι έγκυρο cfg
> Το `cfg!` αποτιμάται την ώρα του compile. Το Tauri ορίζει το cfg `mobile` όταν χτίζεις για Android ή iOS.

## Πού είναι σωστό να μπει το TMDB API key σε app που θα μοιράσεις σε άλλους;
- [ ] Στο `tauri.conf.json`
- [ ] Με `option_env!("TMDB_API_KEY")` την ώρα του build
- [ ] Hardcoded σε `const` στο `lib.rs`
- [x] Ο χρήστης βάζει το δικό του σε οθόνη ρυθμίσεων (ή η app περνάει από δικό σου server)
> Ό,τι μπαίνει στο APK μπορεί να διαβαστεί από όποιον το κατεβάσει. Το `option_env!` είναι ενσωμάτωση στο binary, άρα κάνει μόνο για προσωπικές δοκιμές.

## Στο κινητό, η app μπορεί να «σκοτωθεί» από το σύστημα όσο είναι στο background, χωρίς να τρέξει κώδικας «κλεισίματος».
- [x] Σωστό
- [ ] Λάθος
> Γι' αυτό αποθηκεύουμε κάθε αλλαγή αμέσως και χρησιμοποιούμε το `visibilitychange` για ό,τι εκκρεμεί, αντί να βασιζόμαστε στο κλείσιμο του παραθύρου.
