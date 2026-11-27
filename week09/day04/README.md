# Εβδ. 9 – Μέρα 4: Mobile UI: responsive layout, safe areas, lifecycle 📐

Η app ανοίγει στο κινητό, αλλά μάλλον μοιάζει με «σελίδα desktop σε στενή οθόνη»: μικρά κουμπιά, κείμενο κάτω από το notch, πίνακες που ξεχειλίζουν. Σήμερα τη φέρνουμε στα μέτρα του κινητού, και μαθαίνουμε ότι στο κινητό η app σου μπορεί να **παγώσει ή να σκοτωθεί** ανά πάσα στιγμή.

**Χρόνος:** Θεωρία 20' · Άσκηση 40'

## Θεωρία (20')

### 1. Το viewport meta
Στο `index.html` του Vite:
```html
<meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover" />
```
- `width=device-width`: η σελίδα έχει το πλάτος της οθόνης, όχι ένα «εικονικό» 980px.
- `viewport-fit=cover`: το περιεχόμενο απλώνεται **κάτω** από notch και status bar. Εσύ αποφασίζεις τι θα αφήσεις ελεύθερο με τα safe areas.

### 2. Safe areas με `env(safe-area-inset-*)`
Το notch, το «νησί» του iPhone, η status bar και η μπάρα χειρονομιών καλύπτουν κομμάτια της οθόνης. Ο browser σου δίνει τις αποστάσεις ως CSS μεταβλητές:
```css
.app {
  padding-top: env(safe-area-inset-top);
  padding-right: env(safe-area-inset-right);
  padding-bottom: env(safe-area-inset-bottom);
  padding-left: env(safe-area-inset-left);
}

.bottom-bar {
  position: fixed;
  bottom: 0;
  left: 0;
  right: 0;
  /* τουλάχιστον 12px, αλλά πάνω από τη μπάρα χειρονομιών αν υπάρχει */
  padding-bottom: max(12px, env(safe-area-inset-bottom));
}
```
Στο desktop οι τιμές είναι `0`, άρα το ίδιο CSS δουλεύει παντού.

⚠️ Στο iOS τα insets λειτουργούν μόνο με `viewport-fit=cover`. Στο Android, η υποστήριξη από το WebView και η συμπεριφορά «edge-to-edge» εξαρτώνται από την έκδοση Android και του System WebView. **Δοκίμασε σε πραγματική συσκευή** και όχι μόνο στο desktop.

### 3. Responsive layout: mobile first
Γράψε πρώτα το CSS για κινητό και πρόσθεσε κανόνες για μεγαλύτερες οθόνες. Ίδια λογική με το Tailwind (`md:`, `lg:`).
```css
.movie-grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);   /* κινητό: 2 στήλες */
  gap: 8px;
}

@media (min-width: 600px) {
  .movie-grid { grid-template-columns: repeat(3, 1fr); }   /* tablet */
}

@media (min-width: 1024px) {
  .movie-grid { grid-template-columns: repeat(5, 1fr); }   /* desktop */
}
```
| Κανόνας για κινητό | Γιατί |
|---|---|
| Κουμπιά τουλάχιστον ~44–48px ύψος | το δάχτυλο δεν είναι ποντίκι |
| `font-size: 16px` σε `input` | το iOS κάνει zoom σε μικρότερα inputs |
| Χωρίς `:hover` για σημαντικές λειτουργίες | δεν υπάρχει hover στην αφή |
| Λίστες αντί για πίνακες | οι πίνακες δεν χωράνε σε 360px |
| `img { max-width: 100%; height: auto; }` | οι αφίσες δεν ξεχειλίζουν |

### 4. Desktop ή κινητό; Από το frontend
Συχνά θες άλλη διάταξη στο κινητό (π.χ. bottom tab bar αντί για sidebar). Το απλούστερο είναι CSS media queries. Αν το χρειάζεσαι στη λογική του React, ρώτα τη Rust:
```rust
#[tauri::command]
fn is_mobile() -> bool {
    cfg!(mobile)
}
```
```tsx
const [mobile, setMobile] = useState(false);
useEffect(() => {
  invoke<boolean>("is_mobile").then(setMobile);
}, []);
```
💡 Το `cfg!(mobile)` υπολογίζεται την ώρα του compile: στο APK είναι `true`, στο `.exe` `false`. Το `mobile` είναι cfg που ορίζει το Tauri για Android και iOS.

### 5. Lifecycle: η app δεν «κλείνει» όπως στο desktop
Στο desktop ο χρήστης κλείνει το παράθυρο. Στο κινητό:
- πατάει Home → η app πάει στο **background** και μπορεί να **παγώσει**,
- το σύστημα θέλει μνήμη → **σκοτώνει** την app χωρίς προειδοποίηση,
- ο χρήστης γυρνάει → η app ξεκινάει **από την αρχή**, ενώ εκείνος περιμένει να βρει την ίδια οθόνη.

Το WebView σού λέει πότε φεύγει η app από το προσκήνιο με το γνωστό event του browser:
```tsx
useEffect(() => {
  const onVisibility = () => {
    if (document.visibilityState === "hidden") {
      // αποθήκευσε ό,τι δεν έχει αποθηκευτεί ΤΩΡΑ
      localStorage.setItem("lastQuery", queryRef.current);
    } else {
      // επιστροφή: ανανέωσε δεδομένα αν χρειάζεται
    }
  };
  document.addEventListener("visibilitychange", onVisibility);
  return () => document.removeEventListener("visibilitychange", onVisibility);
}, []);
```
✅ **Καλή πρακτική:** αποθήκευε **αμέσως** κάθε αλλαγή του χρήστη (όπως κάνουμε με τα αγαπημένα στη SQLite), όχι «στο κλείσιμο». Στο κινητό το «κλείσιμο» μπορεί να μη συμβεί ποτέ.

Στη Rust, αν χρειαστείς events του κύκλου ζωής, χρησιμοποιείς `.build(...)` και `.run(|app, event| ...)` αντί για σκέτο `.run(...)` και κάνεις `match` στο `tauri::RunEvent` (έχει π.χ. `Ready`, `Resumed`, `Exit`). Είναι `#[non_exhaustive]`, άρα θέλει πάντα `_ => {}`.

### 6. Το κουμπί «πίσω» του Android
Το «πίσω» του Android πλοηγεί πίσω στο ιστορικό του WebView. Αν χρησιμοποιείς React Router, κάθε οθόνη να είναι **route** (όχι απλώς `useState` για το ποια οθόνη φαίνεται), ώστε το «πίσω» να κάνει αυτό που περιμένει ο χρήστης.

## Άσκηση (40')
Δούλεψε στο `projects/movies/movies-desktop/` (αν δεν έχεις κάνει ακόμα `android init` εκεί, δούλεψε στην άσκηση της Μέρας 2).
1. Στο `index.html` βάλε το viewport meta με `viewport-fit=cover`.
2. Στο root component βάλε class `app` με τα 4 `env(safe-area-inset-*)` paddings.
3. Μετέτρεψε τη λίστα αποτελεσμάτων σε `.movie-grid` mobile first: 2 στήλες στο κινητό, 3 από 600px, 5 από 1024px.
4. Κάνε όλα τα κουμπιά τουλάχιστον 48px ύψος και τα `input` με `font-size: 16px`.
5. Πρόσθεσε το command `is_mobile` (μην ξεχάσεις το `generate_handler!`) και, όταν είναι `true`, δείξε μια σταθερή `.bottom-bar` με «Αναζήτηση» / «Αγαπημένα».
6. Πρόσθεσε τον `visibilitychange` listener: αποθήκευσε την τελευταία αναζήτηση στο `localStorage` και επανέφερέ την στο ξεκίνημα.
7. Δοκίμασε στο desktop με DevTools σε *device mode* (Ctrl+Shift+M) και μετά σε emulator με `npm run tauri android dev`. Πάτα Home, γύρνα πίσω: η αναζήτηση είναι εκεί;
8. **Bonus:** στον emulator, *Developer options* → **Don't keep activities**. Τώρα κάθε φορά που φεύγεις η app «σκοτώνεται». Επιβιώνει η κατάστασή σου;

Τρέξιμο: `npm run tauri android dev` μέσα στο `projects/movies/movies-desktop`

## Κλείσιμο της μέρας
Τσέκαρε τη μέρα (κουτάκι παρακάτω) και κάνε `git add .`, `git commit -m "Εβδ. 9 – Μέρα 4"`, `git push`.
