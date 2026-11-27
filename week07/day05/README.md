# Εβδ. 7 – Μέρα 5: Ασφάλεια: capabilities, permissions, CSP 🔐

Το frontend ενός Tauri app είναι web, άρα κληρονομεί και τα ρίσκα του web: ένα XSS ή ένα κακόβουλο npm package τρέχει JS μέσα στο παράθυρό σου. Το Tauri 2 σε προστατεύει με **least privilege**: το JS μπορεί να καλέσει **μόνο** ό,τι του επέτρεψες ρητά. Σήμερα μαθαίνεις να το ρυθμίζεις σωστά.

**Χρόνος:** Θεωρία 20' · Άσκηση 40'

## Θεωρία (20')

### 1. Τα τρία επίπεδα
| Έννοια | Τι είναι | Παράδειγμα |
|---|---|---|
| **Permission** | δικαίωμα για μία ή περισσότερες εντολές, προαιρετικά με scope | `fs:allow-read-text-file` |
| **Permission set** | ομάδα permissions με ένα όνομα | `fs:default`, `core:default` |
| **Capability** | «ποια παράθυρα παίρνουν ποια permissions, σε ποιες πλατφόρμες» | `capabilities/default.json` |

Σκέψου τα σαν ρόλους και δικαιώματα σε ένα PHP admin: το permission είναι το δικαίωμα, η capability είναι ο ρόλος που ανατίθεται σε συγκεκριμένους «χρήστες» (εδώ: παράθυρα).

### 2. Ανατομία ενός capability αρχείου
```json
{
  "$schema": "../gen/schemas/desktop-schema.json",
  "identifier": "default",
  "description": "Δικαιώματα του κύριου παραθύρου",
  "windows": ["main"],
  "permissions": [
    "core:default",
    "dialog:allow-open",
    "fs:allow-read-text-file",
    { "identifier": "fs:scope", "allow": [{ "path": "$APPDATA/**/*" }] }
  ]
}
```
- `windows`: ποια παράθυρα (με βάση το **label**) την παίρνουν. Το παράθυρο του `tauri.conf.json` χωρίς label λέγεται `main`.
- `$schema`: δίνει **autocomplete** στο VS Code για όλα τα identifiers. Το `gen/schemas/` φτιάχνεται στο πρώτο build.
- Όλα τα αρχεία του `src-tauri/capabilities/` ενεργοποιούνται αυτόματα. Αν όμως γράψεις λίστα στο `app.security.capabilities` του `tauri.conf.json`, ισχύουν **μόνο** αυτά.

### 3. Ονοματολογία permissions
```
<plugin>:default              → το προτεινόμενο σετ του plugin
<plugin>:allow-<εντολή>       → επιτρέπει μία εντολή (kebab-case)
<plugin>:deny-<εντολή>        → απαγορεύει μία εντολή (νικά το allow)
core:<περιοχή>:default        → π.χ. core:window:default, core:event:default
core:window:allow-set-title   → μία εντολή του core
```
Το `core:default` περιλαμβάνει τα `default` των `app`, `event`, `image`, `menu`, `path`, `resources`, `tray`, `webview`, `window`. Το `default` κάθε περιοχής είναι κυρίως εντολές ανάγνωσης. Π.χ. για να αλλάξει το JS τον τίτλο του παραθύρου χρειάζεσαι και `core:window:allow-set-title`.

⚠️ Τα **δικά σου** commands (`generate_handler!`) επιτρέπονται από προεπιλογή σε όλα τα παράθυρα. Τα permissions φρενάρουν τα plugins και το core, όχι το δικό σου API. Άρα: **επικύρωνε τα ορίσματα** μέσα στα commands σου (paths, μεγέθη, IDs), όπως θα έκανες σε ένα PHP controller.

### 4. Capabilities ανά παράθυρο και πλατφόρμα
```json
{
  "identifier": "settings-window",
  "windows": ["settings"],
  "platforms": ["windows", "macOS", "linux"],
  "permissions": ["core:default", "store:default"]
}
```
Το παράθυρο «Ρυθμίσεις» βλέπει το `store`, το κύριο όχι. Αν ένα παράθυρο παραβιαστεί, η ζημιά περιορίζεται σε ό,τι έχει αυτό.

✅ **Καλή πρακτική:** ξεκίνα από `core:default` και πρόσθεσε ένα-ένα ό,τι χρειάζεσαι. Αντί για `fs:default` + τεράστιο scope, προτίμησε συγκεκριμένα `allow-*` με στενό scope.

### 5. CSP (Content Security Policy)
Το template έχει `"csp": null`, δηλαδή καμία CSP. Σε production βάλε μία:
```json
"app": {
  "security": {
    "csp": {
      "default-src": "'self'",
      "connect-src": "ipc: http://ipc.localhost",
      "img-src": "'self' asset: http://asset.localhost data: https://image.tmdb.org",
      "style-src": "'self' 'unsafe-inline'"
    }
  }
}
```
- Το `connect-src: ipc: http://ipc.localhost` χρειάζεται για να δουλεύει το IPC (`invoke`).
- Το Tauri προσθέτει **μόνο του** nonces/hashes για τα δικά σου scripts και styles στο build. Εσύ δηλώνεις μόνο ό,τι είναι ειδικό για το app σου.
- Το `https://image.tmdb.org` είναι για τις αφίσες των ταινιών (Σ/Κ).

⚠️ Με CSP, ένα `<script src="https://cdn...">` ή ένα inline `onclick="..."` σταματά να δουλεύει. Αυτό είναι το νόημα: ό,τι δεν δήλωσες δεν τρέχει.

### 6. Μυστικά και άλλα «μην»
- **Ποτέ** API keys στο frontend (`.ts`, `.env` του Vite με `VITE_`): ό,τι μπαίνει στο bundle το διαβάζει όποιος ανοίξει το `.exe`.
- Τα μυστικά μένουν στη Rust (μεταβλητή περιβάλλοντος, OS keychain) και το JS καλεί command που κάνει τη δουλειά.
- Μην ανοίγεις `remote` URLs στις capabilities αν δεν ξέρεις ακριβώς τι κάνεις: δίνεις τα permissions σου σε ξένο site.
- Ενημέρωνε dependencies: `cargo update`, `npm audit`.

| Ρίσκο | Άμυνα στο Tauri |
|---|---|
| XSS στο frontend | CSP + λίγα permissions |
| κακόβουλο npm package | permissions: δεν μπορεί να καλέσει ό,τι δεν επέτρεψες |
| path traversal σε command | έλεγχος path στη Rust (`canonicalize` + `starts_with`) |
| διαρροή API key | το key μόνο στη Rust |

## Άσκηση (40')
Στο `week07/tauri-lab` κάνε ένα **security review** του επεξεργαστή σημειώσεων της Μέρας 4:
1. Γράψε σε ένα `SECURITY-NOTES.md` (μέσα στο `tauri-lab`) όλα τα permissions του `capabilities/default.json` και, δίπλα σε καθένα, ποιο κουμπί του UI το χρειάζεται.
2. Αφαίρεσε ένα-ένα τα `*:default` και βάλε μόνο τα συγκεκριμένα `allow-*` που χρειάζεσαι (το autocomplete του `$schema` βοηθά). Τρέξε και δοκίμασε κάθε κουμπί.
3. Στην console των DevTools δοκίμασε κάτι που **δεν** επέτρεψες, π.χ. `window.__TAURI_INTERNALS__.invoke("plugin:fs|remove", { path: "C:\\Windows\\win.ini" })`. Διάβασε το error.
4. Βάλε CSP στο `tauri.conf.json` όπως στη θεωρία (χωρίς το TMDB). Πρόσθεσε στο `index.html` ένα `<img src="https://picsum.photos/200">`. Τι γράφει η console; Διόρθωσέ το προσθέτοντας **μόνο** αυτό το origin στο `img-src`.
5. Γράψε ένα command `read_note(name: String) -> Result<String, String>` που διαβάζει **μόνο** από `app_data_dir()/notes/`. Απόρριψε ονόματα με `..`, `/`, `\` ή απόλυτο path. Δοκίμασε `invoke("read_note", { name: "../../secret.txt" })`.
6. Φτιάξε δεύτερο capability `capabilities/readonly.json` για ένα μελλοντικό παράθυρο με label `preview`, μόνο με `core:default`.
7. Τρέξε `npm audit` και `cargo tree -d` (διπλότυπα crates) μέσα στο `src-tauri`. Σημείωσε ό,τι βρεις.
8. **Bonus:** ποια από τα `allow-*` του Βήματος 2 θα ήταν επικίνδυνα αν το app φόρτωνε ένα κακόβουλο npm package; Γράψ' το στο `SECURITY-NOTES.md`.

Τρέξιμο: `npm run tauri dev` μέσα στο `week07/tauri-lab`

## Κλείσιμο της μέρας
Τσέκαρε τη μέρα (κουτάκι παρακάτω) και κάνε `git add .`, `git commit -m "Εβδ. 7 – Μέρα 5"`, `git push`.
