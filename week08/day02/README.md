# Εβδ. 8 – Μέρα 2: Bundling: MSI / NSIS, `.dmg`, AppImage / `.deb`, εικονίδια 📦

Μέχρι τώρα έτρεχες `tauri dev`. Ο χρήστης σου όμως θέλει ένα αρχείο που κάνει διπλό κλικ και εγκαθίσταται. Σήμερα φτιάχνεις **installers**: τι μορφές υπάρχουν, πού βγαίνουν, πώς ρυθμίζονται, και πώς βάζεις το δικό σου εικονίδιο.

**Χρόνος:** Θεωρία 20' · Άσκηση 40'

## Θεωρία (20')

### 1. `tauri build`
```powershell
npm run tauri build
```
Τι κάνει, με τη σειρά:
1. Τρέχει το `beforeBuildCommand` (`npm run build` → Vite βγάζει το `dist/`).
2. Κάνει `cargo build --release` και ενσωματώνει το `dist/` μέσα στο εκτελέσιμο.
3. Φτιάχνει τα **bundles** (installers) για την τρέχουσα πλατφόρμα.

Τα αποτελέσματα πάνε στο `target/release/bundle/<μορφή>/`. Στο repo μας ο `target/` είναι ο κοινός στη ρίζα (`.cargo/config.toml`), άρα ψάξε στο `target/release/bundle/` της ρίζας.

### 2. Μορφές ανά πλατφόρμα
| OS | Μορφή | Τι είναι | Φτιάχνεται σε |
|---|---|---|---|
| Windows | `nsis` | `…-setup.exe`, ελαφρύ, εγκατάσταση ανά χρήστη χωρίς admin | Windows (και πειραματικά από Linux/macOS) |
| Windows | `msi` | Windows Installer (WiX), αγαπητό στα IT τμήματα (GPO, Intune) | **μόνο** Windows |
| macOS | `app` / `dmg` | `.app` bundle, και `.dmg` «σύρε στο Applications» | **μόνο** macOS |
| Linux | `deb` / `rpm` | πακέτα για Debian/Ubuntu και Fedora | Linux |
| Linux | `appimage` | ένα εκτελέσιμο αρχείο που τρέχει σχεδόν παντού | Linux |

⚠️ Δεν υπάρχει πρακτικό cross-compile για όλα. Για installers και των τριών OS χρησιμοποιείς **CI** με runners για κάθε OS (Μέρα 4).

💡 Για MSI χρειάζεται το optional feature **VBSCRIPT** των Windows (Settings → Apps → Optional features → More Windows features). Αν λείπει, παίρνεις error από το `light.exe`.

### 3. Ρύθμιση στο `tauri.conf.json`
```json
"bundle": {
  "active": true,
  "targets": ["nsis", "msi"],
  "publisher": "Το όνομά σου",
  "copyright": "© 2026",
  "shortDescription": "Αναζήτηση ταινιών και αγαπημένα",
  "icon": ["icons/32x32.png", "icons/128x128.png", "icons/128x128@2x.png", "icons/icon.icns", "icons/icon.ico"],
  "windows": {
    "nsis": { "installMode": "currentUser" },
    "webviewInstallMode": { "type": "downloadBootstrapper" }
  }
}
```
- `"targets": "all"` (default) φτιάχνει ό,τι υποστηρίζει η πλατφόρμα. Μια λίστα περιορίζει. Από τη γραμμή εντολών: `npm run tauri build -- --bundles nsis`.
- Η **έκδοση** έρχεται από το `version` του `tauri.conf.json` (αν λείπει, από το `Cargo.toml`). Τα MSI θέλουν έκδοση της μορφής `major.minor.patch`.

### 4. WebView2 στον installer
Σε Windows 10/11 το WebView2 υπάρχει ήδη. Για παλιά ή offline μηχανήματα διαλέγεις τι κάνει ο installer:
| `webviewInstallMode.type` | Internet; | Επιπλέον μέγεθος |
|---|---|---|
| `downloadBootstrapper` (default) | ναι | 0 |
| `embedBootstrapper` | ναι | ~1.8 MB |
| `offlineInstaller` | όχι | ~127 MB |
| `fixedVersion` | όχι | ~180 MB, τα updates τα κάνεις εσύ |
| `skip` | όχι | 0, και το app **δεν** τρέχει αν λείπει |

### 5. NSIS: `installMode`
| Τιμή | Πού εγκαθίσταται | Admin; |
|---|---|---|
| `currentUser` (default) | `%LOCALAPPDATA%` | όχι |
| `perMachine` | `C:\Program Files` | ναι |
| `both` | ρωτά τον χρήστη | ναι |

✅ **Καλή πρακτική:** για εσωτερικά εργαλεία που μοιράζει το IT, MSI + `perMachine`. Για app που κατεβάζει ο ίδιος ο χρήστης, NSIS + `currentUser` (δεν χρειάζεται admin, ούτε για τα updates).

### 6. Εικονίδια: `tauri icon`
Φτιάξε **ένα** τετράγωνο PNG (ή SVG) με διαφάνεια, π.χ. 1024×1024, και άφησε το CLI να βγάλει όλα τα μεγέθη:
```powershell
npm run tauri icon ./app-icon.png
```
Γράφει στο `src-tauri/icons/`: `icon.ico` (Windows), `icon.icns` (macOS), PNG διάφορων μεγεθών (Linux, tray), και εικονίδια για Android/iOS όταν υπάρχουν τα αντίστοιχα projects. Τα αρχεία που χρησιμοποιεί το build δηλώνονται στο `bundle.icon`.

### 7. Release build: μικρότερο και γρηγορότερο
Στο `Cargo.toml` του **workspace** (`projects/movies/Cargo.toml`):
```toml
[profile.release]
codegen-units = 1   # καλύτερη βελτιστοποίηση, πιο αργό compile
lto = true          # link-time optimization
opt-level = "s"     # προτίμησε μικρό μέγεθος
panic = "abort"     # χωρίς unwinding
strip = true        # χωρίς debug symbols
```
💡 Το `#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]` του `main.rs` είναι αυτό που κρύβει το μαύρο παράθυρο κονσόλας στο release build.

## Άσκηση (40')
Στο `projects/movies/movies-desktop`:
1. Ενεργοποίησε το VBSCRIPT (αν θες MSI) και τρέξε `npm run tauri build`. Μέτρησε τον χρόνο.
2. Βρες τα `.msi` και `-setup.exe` στο `target/release/bundle/` της ρίζας. Σημείωσε τα μεγέθη τους.
3. Φτιάξε ένα εικονίδιο 1024×1024 PNG (π.χ. 🎬 σε στρογγυλεμένο τετράγωνο, σε οποιοδήποτε εργαλείο) ως `app-icon.png` και τρέξε `npm run tauri icon ./app-icon.png`. Δες τι γράφτηκε στο `src-tauri/icons/`.
4. Συμπλήρωσε `productName: "Ταινίες"`, `version: "0.9.0"`, `publisher`, `shortDescription` και `targets: ["nsis", "msi"]`.
5. Πρόσθεσε το `[profile.release]` στο Cargo.toml του workspace και ξαναχτίσε. Σύγκρινε μεγέθη πριν/μετά.
6. Εγκατάστησε το NSIS setup. Βρες το app στο Start menu, άνοιξέ το και δοκίμασε την ειδοποίηση της Μέρας 1: τώρα φαίνεται με το δικό σου όνομα και εικονίδιο;
7. ⚠️ Το εγκατεστημένο app δεν βρίσκει `.env`. Τι κάνει τώρα χωρίς `TMDB_API_KEY`; Σημείωσέ το, θα το λύσουμε στο Σ/Κ. Για τώρα, όρισε τη μεταβλητή στον λογαριασμό σου (`[Environment]::SetEnvironmentVariable("TMDB_API_KEY", "<το key σου>", "User")`), άνοιξε ξανά το app και δοκίμασε.
8. Απεγκατάστησε από τα Settings → Apps. Μένει ο φάκελος `%APPDATA%\com.example.movies`; Γιατί αυτό είναι λογικό (δεδομένα χρήστη);
9. **Bonus:** δοκίμασε `npm run tauri build -- --debug --bundles nsis`. Τι διαφέρει; (DevTools, κονσόλα, μέγεθος.)

Τρέξιμο: `npm run tauri build` μέσα στο `projects/movies/movies-desktop`

## Κλείσιμο της μέρας
Τσέκαρε τη μέρα (κουτάκι παρακάτω) και κάνε `git add .`, `git commit -m "Εβδ. 8 – Μέρα 2"`, `git push`.
