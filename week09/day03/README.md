# Εβδ. 9 – Μέρα 3: Setup iOS: Xcode, `tauri ios init`, simulator και συσκευή (θέλει Mac) 🍏

Η ίδια Tauri app τρέχει και σε iPhone, αλλά με έναν σκληρό όρο: **χρειάζεσαι Mac**. Σήμερα μαθαίνεις τη ροή ώστε, όταν βρεθείς μπροστά σε Mac, να τη στήσεις σε μισή ώρα. Αν δεν έχεις Mac, στο τέλος υπάρχει εναλλακτική άσκηση σε Android.

**Χρόνος:** Θεωρία 20' · Άσκηση 40'

## Θεωρία (20')

### 1. Γιατί μόνο σε Mac
Το iOS SDK, ο linker της Apple, ο simulator και το **code signing** υπάρχουν μόνο μέσα στο **Xcode**, και το Xcode τρέχει μόνο σε **macOS**. Δεν υπάρχει νόμιμος τρόπος να χτίσεις iOS app σε Windows.

| Έχεις... | Τι κάνεις αυτή τη μέρα |
|---|---|
| Mac (Apple Silicon ή Intel) | όλη την άσκηση |
| Μόνο Windows | διαβάζεις τη θεωρία + την **εναλλακτική άσκηση** στο τέλος |
| Windows, αλλά θα θες iOS αργότερα | σημειώνεις τα βήματα· στην εβδ. 12 βλέπουμε build σε **macOS runner** του GitHub Actions |

### 2. Prerequisites σε macOS
Σύμφωνα με τα [docs του Tauri](https://v2.tauri.app/start/prerequisites/):
1. **Xcode** ολόκληρο από το App Store (όχι μόνο τα Command Line Tools). Άνοιξέ το μία φορά για να αποδεχτείς την άδεια και να κατεβάσει τα components του iOS.
2. **Homebrew** (από το [brew.sh](https://brew.sh)) και μέσω αυτού **CocoaPods**:
```bash
brew install cocoapods
```
3. Rust, Node και τα iOS targets:
```bash
rustup target add aarch64-apple-ios x86_64-apple-ios aarch64-apple-ios-sim
```
| Target | Για |
|---|---|
| `aarch64-apple-ios` | πραγματικό iPhone/iPad |
| `aarch64-apple-ios-sim` | simulator σε Mac M1/M2/M3/... |
| `x86_64-apple-ios` | simulator σε Mac με Intel |

### 3. `tauri ios init` και `tauri ios dev`
```bash
npm run tauri ios init       # φτιάχνει το src-tauri/gen/apple/ (Xcode project)
npm run tauri ios dev        # σε ρωτάει για simulator ή διαλέγει συνδεδεμένη συσκευή
npm run tauri ios dev 'iPhone 15'   # συγκεκριμένος simulator
npm run tauri ios dev -- --open     # ανοίγει το Xcode
```
⚠️ Με το `--open` το Tauri CLI πρέπει να **μείνει ανοιχτό** όσο δουλεύεις στο Xcode: σερβίρει το frontend και χτίζει τη Rust.

💡 Το Xcode project έχει ένα build phase που καλεί το Tauri CLI. Αν χρησιμοποιείς version manager για Node (π.χ. `nvm`), το Xcode μπορεί να μη βλέπει το `PATH` σου. Τότε εγκατάστησε Node «κανονικά» ή μέσω Homebrew.

### 4. Simulator vs συσκευή
| | Simulator | Πραγματικό iPhone |
|---|---|---|
| Υπογραφή (signing) | δεν χρειάζεται | θέλει Apple ID / Development Team |
| Κάμερα, biometrics, haptics | περιορισμένα ή καθόλου | κανονικά |
| Δίκτυο προς dev server | το `localhost` του Mac | η IP του Mac στο Wi-Fi |

Για συσκευή, βάλε το Team ID σου στο `tauri.conf.json`:
```json
{
  "bundle": {
    "iOS": {
      "developmentTeam": "ABCDE12345"
    }
  }
}
```
(Το βρίσκεις στο Xcode → Settings → Accounts, αφού προσθέσεις το Apple ID σου. Δωρεάν λογαριασμός αρκεί για δοκιμές στο δικό σου κινητό· για App Store θέλει το πληρωμένο Apple Developer Program, εβδ. 12.)

Στην πρώτη εκτέλεση το iOS ρωτάει αν η app μπορεί να βρει συσκευές στο **τοπικό δίκτυο**. Πάτα «Allow» και ξανάνοιξε την app: έτσι φτάνει στον dev server.

### 5. Debugging στο iOS
- Στο Safari του Mac: **Settings → Advanced → Show features for web developers**.
- Σε πραγματικό iPhone: **Ρυθμίσεις → Safari → Για προχωρημένους → Web Inspector**.
- Μετά, από το μενού **Develop** του Safari διαλέγεις τη συσκευή και το WebView της app.

### 6. `Info.plist`: οι «άδειες» του iOS
Κάθε πρόσβαση σε κάμερα, τοποθεσία, Face ID θέλει ένα κείμενο που εξηγεί στον χρήστη **γιατί**. Το Tauri διαβάζει το `src-tauri/Info.ios.plist` και το συγχωνεύει στο τελικό `Info.plist`:
```xml
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>NSCameraUsageDescription</key>
  <string>Σκανάρισμα QR κωδικών ταινιών</string>
</dict>
</plist>
```
⚠️ Χωρίς το κατάλληλο κλειδί, η app **κλείνει απότομα** τη στιγμή που ζητάει την άδεια. Θα το χρησιμοποιήσουμε στο μάθημα 5.

✅ **Καλή πρακτική:** κράτα τον κώδικα **ίδιο** για Android και iOS. Οι διαφορές πάνε σε `#[cfg(target_os = "ios")]` στη Rust ή σε ξεχωριστά capability files, όχι σε δύο εκδόσεις της app.

## Άσκηση (40')
**Με Mac:**
1. Εγκατάστησε Xcode, Homebrew, CocoaPods και τα 3 iOS targets.
2. Αντέγραψε στο Mac το project της χθεσινής άσκησης (`week09/day02/exercise`) μέσω git και τρέξε `npm install`.
3. Τρέξε `npm run tauri ios init` και άνοιξε το `src-tauri/gen/apple/` στο Finder: βρες το `.xcodeproj`.
4. Τρέξε `npm run tauri ios dev` σε simulator. Άλλαξε κείμενο στο `App.tsx` και δες το hot reload.
5. Άνοιξε το Web Inspector του Safari και γράψε στο console `navigator.userAgent`.
6. Πρόσθεσε `src-tauri/Info.ios.plist` με ένα `NSCameraUsageDescription` (θα το χρειαστούμε στο μάθημα 5).
7. Αν έχεις iPhone: πρόσθεσε το Apple ID σου στο Xcode, βάλε το `developmentTeam` και τρέξε σε συσκευή.

**Χωρίς Mac (εναλλακτική):**
1. Στο project της χθεσινής άσκησης, πρόσθεσε στο `lib.rs` ένα command `platform_info()` που επιστρέφει `String` με `std::env::consts::OS` και `std::env::consts::ARCH`.
2. Κάλεσέ το με `invoke` από το `App.tsx` και δείξε το αποτέλεσμα.
3. Τρέξε το σε desktop (`npm run tauri dev`) και σε Android emulator: τι τυπώνει στο καθένα;
4. Πρόσθεσε `src-tauri/Info.ios.plist` με `NSCameraUsageDescription`: είναι απλό αρχείο, φτιάχνεται και σε Windows και θα είναι έτοιμο όταν βρεθεί Mac.
5. Γράψε στο `README.md` της άσκησης τα βήματα iOS που θα έκανες, σαν checklist για το μέλλον.

**Bonus:** κοίτα στο `src-tauri/gen/apple/` (ή στο αντίστοιχο repo κάποιου open-source Tauri app στο GitHub) τι περιέχει το `project.yml`. Το Tauri χρησιμοποιεί το XcodeGen για να φτιάξει το Xcode project.

Τρέξιμο: `npm run tauri ios dev` (Mac) ή `npm run tauri android dev` (εναλλακτική) μέσα στο `week09/day02/exercise`

## Κλείσιμο της μέρας
Τσέκαρε τη μέρα (κουτάκι παρακάτω) και κάνε `git add .`, `git commit -m "Εβδ. 9 – Μέρα 3"`, `git push`.
