# Εβδ. 12 – Μέρα 4: iOS release: certificates, provisioning, TestFlight, App Store 🍏

Το iOS είναι πιο αυστηρό από το Android: κάθε build πρέπει να είναι υπογεγραμμένο με πιστοποιητικό της Apple, να «ταιριάζει» με ένα provisioning profile, και κάθε κυκλοφορία περνάει από ανθρώπινο review. Χρειάζεσαι **Mac με Xcode**. Αν δεν έχεις, διάβασε τη θεωρία και κάνε την εναλλακτική άσκηση στο τέλος.

**Χρόνος:** Θεωρία 20' · Άσκηση 40'

## Θεωρία (20')

### 1. Apple Developer Program
- Εγγραφή στο [developer.apple.com/programs](https://developer.apple.com/programs/) με Apple Account που έχει 2FA.
- **Ετήσια συνδρομή**: ήταν 99 USD τον χρόνο για πολλά χρόνια, αλλά **έλεγξε το τρέχον ποσό** για την Ελλάδα στη σελίδα εγγραφής. Αν λήξει, η app αφαιρείται από το store.
- **Individual** ή **Organization**. Ο οργανισμός θέλει D-U-N-S, νομική υπόσταση και ιστοσελίδα. Ο πωλητής που βλέπει ο χρήστης είναι το όνομά σου ή της εταιρείας.
- Χωρίς πληρωμένο πρόγραμμα μπορείς να τρέξεις την app σε **δικό σου** iPhone από το Xcode (Personal Team), αλλά όχι TestFlight ή App Store.

### 2. Τα κομμάτια της υπογραφής
| Κομμάτι | Τι είναι | Αναλογία |
|---|---|---|
| **Certificate** (Apple Development / Apple Distribution) | κλειδί + πιστοποιητικό που λέει «αυτός είναι ο developer Χ» | το upload key του Android |
| **App ID** (Bundle Identifier) | το μοναδικό id της app, π.χ. `com.example.movies` | το `applicationId` |
| **Capabilities** | push, iCloud, Sign in with Apple κλπ., δηλωμένα στο App ID | τα permissions + Play features |
| **Provisioning profile** | «συμβόλαιο» που δένει certificate + App ID + (για development) συγκεκριμένες συσκευές | δεν υπάρχει στο Android |

Τύποι profile: **Development** (σε δηλωμένες συσκευές), **Ad Hoc** (έως 100 συσκευές ανά τύπο, χωρίς store), **App Store** (για TestFlight και App Store).

💡 Στο Xcode, με **Automatically manage signing** και επιλεγμένο Team, το Xcode φτιάχνει και ανανεώνει μόνο του certificates και profiles. Ξεκίνα έτσι. Χειροκίνητη διαχείριση χρειάζεται συνήθως μόνο σε CI.

⚠️ Το private key του Distribution certificate είναι όπως το Android keystore: **ποτέ** σε git. Στο CI μπαίνει ως secret (`.p12` σε base64 + κωδικός).

### 3. App Store Connect
Στο [appstoreconnect.apple.com](https://appstoreconnect.apple.com) φτιάχνεις το **app record**: όνομα, primary language, bundle ID, SKU. Εκεί ζουν:
- οι εκδόσεις και τα builds,
- το **TestFlight**,
- τα metadata (περιγραφή, keywords, screenshots για κάθε μέγεθος οθόνης),
- τα **App Privacy** labels («nutrition labels»): τι δεδομένα συλλέγεις, όπως το Data safety του Play,
- η τιμή και οι χώρες διάθεσης.

### 4. Build και upload
**Tauri** (από την εβδ. 9, σε Mac):
```bash
npm run tauri ios build -- --export-method app-store-connect
```
Το IPA βγαίνει στο `src-tauri/gen/apple/build/arm64/<όνομα>.ipa`. Upload με την εφαρμογή **Transporter** της Apple ή από τη γραμμή εντολών με API key του App Store Connect:
```bash
xcrun altool --upload-app --type ios --file "src-tauri/gen/apple/build/arm64/Movies.ipa" \
  --apiKey $APPLE_API_KEY_ID --apiIssuer $APPLE_API_ISSUER
```
(Το αρχείο `AuthKey_<id>.p8` μπαίνει π.χ. στο `~/.appstoreconnect/private_keys/`, όχι στο repo.)

**Native SwiftUI app** (εβδ. 10): στο Xcode, Product → **Archive** → Organizer → **Distribute App** → App Store Connect.

Το `CFBundleVersion` (build number) πρέπει να μεγαλώνει σε κάθε upload, όπως το `versionCode`. Στο Tauri βγαίνει από το `version` του `tauri.conf.json` ή ορίζεται με `bundle > iOS > bundleVersion`.

### 5. TestFlight
| | Internal testers | External testers |
|---|---|---|
| Ποιοι | μέλη της ομάδας σου στο App Store Connect (έως 100) | οποιοσδήποτε με email ή δημόσιο link (έως 10.000) |
| Review | όχι | ναι, σύντομο beta review για το πρώτο build |
| Διάρκεια build | 90 ημέρες | 90 ημέρες |

Οι testers εγκαθιστούν την εφαρμογή **TestFlight** και μετά τη δική σου app.

### 6. App Review και guidelines
Διάβασε τις [App Review Guidelines](https://developer.apple.com/app-store/review/guidelines/) πριν το πρώτο submit. Συνηθισμένες απορρίψεις:
- **Minimum functionality**: «απλώς ένα website σε WebView» απορρίπτεται. Μια Tauri/Dioxus app πρέπει να προσφέρει πραγματική λειτουργικότητα app.
- **Privacy**: λείπει privacy policy, ή ζητάς permission χωρίς καθαρή εξήγηση (`NSCameraUsageDescription` κλπ. στο `Info.plist`).
- **Login**: αν η app θέλει λογαριασμό, δίνεις demo λογαριασμό στους reviewers και, αν επιτρέπεις δημιουργία λογαριασμού, πρέπει να επιτρέπεις και **διαγραφή** του μέσα από την app.
- **Crashes** ή «placeholder» κείμενα.
- **Λήψη εκτελέσιμου κώδικα** που αλλάζει τη λειτουργία της app μετά το review: δεν επιτρέπεται.

Επίσης: **privacy manifest** (`PrivacyInfo.xcprivacy`) για apps και SDK που χρησιμοποιούν ορισμένα APIs, και δήλωση **export compliance** για την κρυπτογράφηση (το HTTPS συνήθως καλύπτεται από εξαίρεση, αλλά πρέπει να το δηλώσεις). Ψάξε τις τρέχουσες απαιτήσεις στα docs της Apple, αλλάζουν.

✅ **Καλή πρακτική:** στείλε για review μια έκδοση με **λίγες** δυνατότητες που δουλεύουν τέλεια, και πρόσθετε μετά. Κάθε απόρριψη σού κοστίζει μέρες.

## Άσκηση (40')
**Με Mac:**
1. Άνοιξε το `src-tauri/gen/apple/*.xcodeproj` των «Ταινιών», διάλεξε Team και ενεργοποίησε Automatically manage signing.
2. Βεβαιώσου ότι το Bundle Identifier ταιριάζει με το identifier του `tauri.conf.json`.
3. Τρέξε την app σε πραγματικό iPhone (Development profile).
4. Αν έχεις πληρωμένο πρόγραμμα: φτιάξε app record στο App Store Connect, `npm run tauri ios build -- --export-method app-store-connect`, ανέβασε με Transporter.
5. Πρόσθεσε τον εαυτό σου ως internal tester στο TestFlight και εγκατέστησε την app.

**Χωρίς Mac (εναλλακτική):** γράψε `week12/day04/IOS-PLAN.md`:
1. Ποιον λογαριασμό θα χρησιμοποιούσες (individual ή organization) και τι χρειάζεσαι (D-U-N-S, κόστος, Mac ή cloud Mac / CI με macOS runner).
2. Τον πίνακα «κομμάτια υπογραφής» με τις τιμές για τις «Ταινίες» (bundle ID, capabilities, τύπος profile).
3. Τα App Privacy labels για τις «Ταινίες», σε αντιστοιχία με τη Data safety της Μέρας 3.
4. Τρία πιθανά σημεία απόρριψης από τις guidelines για τη δική σου app και πώς τα αποφεύγεις.
5. Ένα checklist upload (build number, screenshots, privacy policy URL, demo account αν χρειάζεται).
6. **Bonus:** δες πώς το `tauri-action` στο GitHub Actions χτίζει iOS σε macOS runner (εβδ. 8 Μ4) και ποια secrets θα χρειαζόταν.

Τρέξιμο: `npm run tauri ios build -- --export-method app-store-connect` (μόνο σε Mac)

## Κλείσιμο της μέρας
Τσέκαρε τη μέρα (κουτάκι παρακάτω) και κάνε `git add .`, `git commit -m "Εβδ. 12 – Μέρα 4"`, `git push`.
