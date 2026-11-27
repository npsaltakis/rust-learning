# Εβδ. 10 – Μέρα 5: iOS: XCFramework, bindings σε Swift, SwiftUI 🍎

Το ίδιο `movies-ffi`, χωρίς ούτε μία αλλαγή, γίνεται βιβλιοθήκη για iPhone. Σήμερα βλέπεις την πλευρά του iOS: static libraries, **XCFramework**, Swift bindings και μια οθόνη SwiftUI. Όπως και στην εβδ. 9, το build θέλει **Mac με Xcode**· χωρίς Mac κάνεις την εναλλακτική άσκηση, που τρέχει κανονικά στα Windows.

**Χρόνος:** Θεωρία 20' · Άσκηση 40'

## Θεωρία (20')

### 1. Android vs iOS: τι αλλάζει
| | Android | iOS |
|---|---|---|
| Βιβλιοθήκη | `libmovies_ffi.so` (`cdylib`) | `libmovies_ffi.a` (`staticlib`) |
| Πακετάρισμα | φάκελος `jniLibs/<abi>/` | **XCFramework** |
| Γέφυρα | JNA (runtime) | C header + module map (compile time) |
| Bindings | `movies_ffi.kt` | `movies_ffi.swift` |
| Εργαλείο build | `cargo-ndk` | `cargo build --target ...` + `xcodebuild` |
| Λειτουργικό για build | Windows / macOS / Linux | **μόνο macOS** |

Το iOS δεν επιτρέπει σε apps να φορτώνουν δικά τους `.so` στο runtime όπως το Android. Η Rust μπαίνει **μέσα** στο εκτελέσιμο της app στο link, γι' αυτό `staticlib`.

### 2. Build για συσκευή και simulator
Σε Mac, από το `projects/movies/movies-ffi`:
```bash
rustup target add aarch64-apple-ios aarch64-apple-ios-sim
cargo build --release --target aarch64-apple-ios       # iPhone
cargo build --release --target aarch64-apple-ios-sim   # simulator σε Apple Silicon
cargo build --release                                  # για το Mac, μόνο για το bindgen
```
💡 Mac με Intel: ο simulator θέλει `x86_64-apple-ios`. Αν θες και τα δύο είδη simulator σε ένα αρχείο, τα ενώνεις με `lipo -create` πριν το XCFramework.

### 3. Swift bindings
```bash
cargo run --bin uniffi-bindgen generate \
  --library ../../../target/release/libmovies_ffi.dylib \
  --language swift \
  --out-dir ../../movies-ios/Generated
```
Παράγονται τρία αρχεία:
| Αρχείο | Ρόλος |
|---|---|
| `movies_ffi.swift` | οι Swift τύποι: `struct FfiMovie`, `enum SortOrder`, `class MoviesApp`... |
| `movies_ffiFFI.h` | το C header με τις χαμηλού επιπέδου συναρτήσεις |
| `movies_ffiFFI.modulemap` | λέει στη Swift «αυτό το header είναι το module `movies_ffiFFI`» |

### 4. XCFramework
Ένα **XCFramework** είναι ένας φάκελος που περιέχει την ίδια βιβλιοθήκη για πολλές «πλατφόρμες» (συσκευή, simulator) μαζί με τα headers. Το Xcode διαλέγει μόνο του τη σωστή. Το module map πρέπει να λέγεται `module.modulemap`:
```bash
GEN=../../movies-ios/Generated
mkdir -p $GEN/headers
cp $GEN/movies_ffiFFI.h $GEN/headers/
cp $GEN/movies_ffiFFI.modulemap $GEN/headers/module.modulemap

xcodebuild -create-xcframework \
  -library ../../../target/aarch64-apple-ios/release/libmovies_ffi.a -headers $GEN/headers \
  -library ../../../target/aarch64-apple-ios-sim/release/libmovies_ffi.a -headers $GEN/headers \
  -output ../../movies-ios/MoviesFFI.xcframework
```
Στο Xcode: σύρε το `MoviesFFI.xcframework` στο *Frameworks, Libraries, and Embedded Content* του target, και πρόσθεσε το `movies_ffi.swift` στα αρχεία του project. Τίποτα άλλο: το `.swift` κάνει μόνο του `import movies_ffiFFI`.

⚠️ Αν το Xcode δείξει undefined symbols από system libraries (π.χ. για δίκτυο/TLS), πρόσθεσε στο *Link Binary With Libraries* ό,τι ζητάει το μήνυμα (συχνά `SystemConfiguration.framework`). Εξαρτάται από τα crates του `movies-core`.

### 5. Swift και SwiftUI
Ίδιο API, Swift ονόματα: labels στα ορίσματα, `throws` αντί για `Result`.
```swift
import SwiftUI

@MainActor
final class SearchModel: ObservableObject {
    @Published var query = ""
    @Published var results: [FfiMovie] = []
    @Published var loading = false
    @Published var errorText: String?

    private let core: MoviesApp

    init() {
        let dir = FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask)[0]
        try? FileManager.default.createDirectory(at: dir, withIntermediateDirectories: true)
        core = try! MoviesApp(dbPath: dir.appendingPathComponent("movies.db").path, apiKey: nil)
    }

    func search() async {
        let q = query
        let core = self.core
        loading = true
        errorText = nil
        defer { loading = false }
        do {
            // εκτός main thread, όπως το Dispatchers.IO της Kotlin
            results = try await Task.detached { try core.search(query: q) }.value
        } catch {
            errorText = "\(error)"
        }
    }
}

struct SearchView: View {
    @StateObject private var model = SearchModel()

    var body: some View {
        NavigationStack {
            List(model.results, id: \.id) { movie in
                VStack(alignment: .leading) {
                    Text(movie.title).font(.headline)
                    Text(String(format: "★ %.1f", movie.voteAverage))
                }
            }
            .overlay { if model.loading { ProgressView() } }
            .searchable(text: $model.query)
            .onSubmit(of: .search) { Task { await model.search() } }
            .navigationTitle("Ταινίες")
        }
    }
}
```
| Kotlin / Compose | Swift / SwiftUI |
|---|---|
| `ViewModel` + `StateFlow` | `ObservableObject` + `@Published` |
| `viewModel()` | `@StateObject` |
| `withContext(Dispatchers.IO)` | `Task.detached { ... }.value` |
| `LazyColumn` | `List` |
| `close()` / `use {}` | αυτόματο (ARC της Swift) |

💡 Αν το project είναι σε Swift 6 language mode και το Xcode παραπονεθεί για `Sendable` στο `Task.detached`, έλεγξε την έκδοση του UniFFI σου (οι νεότερες σημειώνουν τα objects ως thread-safe) ή γύρνα το target σε Swift 5 mode για αρχή.

## Άσκηση (40')
**Με Mac:**
1. Κάνε τα 3 builds της ενότητας 2.
2. Παρήγαγε τα Swift bindings και φτιάξε το `MoviesFFI.xcframework` (ενότητες 3–4). Γράψ' τα όλα σε `projects/movies-ios/build-rust.sh`.
3. Στο Xcode: *New Project → iOS App* (SwiftUI), όνομα `MoviesIOS`, αποθήκευση στο `projects/movies-ios`.
4. Πρόσθεσε το XCFramework και το `movies_ffi.swift`. Κάνε build (⌘B).
5. Γράψε το `SearchModel` και το `SearchView` και βάλε το `SearchView()` στο `ContentView`.
6. Δώσε το key από ένα `SecureField` σε μια απλή οθόνη ρυθμίσεων που καλεί `core.setApiKey(key:)`. Τρέξε στον simulator.

**Χωρίς Mac (εναλλακτική, σε Windows):**
1. Το library mode διαβάζει τα metadata από **οποιοδήποτε** build. Από το `projects/movies/movies-ffi` παρήγαγε Swift από το Android `.so`:
```powershell
cargo run --bin uniffi-bindgen generate `
  --library ../../../target/aarch64-linux-android/release/libmovies_ffi.so `
  --language swift --out-dir ../../movies-ios/Generated
```
2. Άνοιξε το `movies_ffi.swift` και βρες: το `struct FfiMovie`, τον constructor του `MoviesApp` (με ποια labels;), τη μέθοδο `search` (`throws`;) και πώς έγινε το `FfiError`.
3. Σύγκρινε με το `movies_ffi.kt`: γράψε στο `projects/movies-ios/README.md` έναν πίνακα «Rust → Kotlin → Swift» για 6 τύπους/συναρτήσεις.
4. Γράψε το `SearchView.swift` της θεωρίας μέσα στο `projects/movies-ios/` και τα βήματα 1–4 της άσκησης Mac ως checklist στο `README.md`, ώστε να είναι έτοιμα όταν βρεθεί Mac (ή για τον macOS runner της εβδ. 12).
5. Πρόσθεσε `Generated/` και `*.xcframework` στο `projects/movies-ios/.gitignore`.

**Bonus:** σε Mac, πρόσθεσε και το `x86_64-apple-ios`, ένωσέ το με το `aarch64-apple-ios-sim` με `lipo -create -output ...` και φτιάξε XCFramework που τρέχει σε simulators και των δύο ειδών Mac.

Τρέξιμο: `./build-rust.sh` και ⌘R στο Xcode (Mac) ή `cargo run --bin uniffi-bindgen ...` (εναλλακτική), μέσα στο `projects/movies/movies-ffi`

## Κλείσιμο της μέρας
Τσέκαρε τη μέρα (κουτάκι παρακάτω) και κάνε `git add .`, `git commit -m "Εβδ. 10 – Μέρα 5"`, `git push`.
