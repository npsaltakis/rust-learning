# Εβδ. 10 – Σαββατοκύριακο: `movies-core` σε native Android app 📲

**Χρόνος:** 1 ώρα.

Ενώνεις τα κομμάτια της εβδομάδας σε μια ολοκληρωμένη native app: **Αναζήτηση**, **Αγαπημένα** και **Ρυθμίσεις**, με Jetpack Compose μπροστά και το ίδιο `movies-core` (μέσω `movies-ffi`) πίσω. Είναι η ίδια λογική που τρέχει στο Tauri desktop και στο Tauri Android: γραμμένη μία φορά.

## Τι φτιάχνεις
Το `projects/movies-android/` με:
- **Αναζήτηση:** πεδίο, λίστα αποτελεσμάτων, ☆/★ για αγαπημένα (Μέρα 4).
- **Αγαπημένα:** λίστα από τη SQLite της Rust, ταξινόμηση με `SortOrder`, αφαίρεση.
- **Ρυθμίσεις:** ο χρήστης βάζει το δικό του TMDB key, αποθηκεύεται τοπικά, και η app το δίνει στη Rust.
- Κάτω μπάρα πλοήγησης (`NavigationBar`) ανάμεσα στις τρεις οθόνες.

## Βήματα

### 1. Η Rust είναι έτοιμη;
```powershell
cd projects/movies-android
.\build-rust.ps1
```
Το `movies-ffi` πρέπει να έχει όσα έφτιαξες τη Μέρα 2: `search`, `add_favorite`, `remove_favorite`, `is_favorite`, `list_favorites(order)`, `set_api_key`. Αν λείπει κάτι, το προσθέτεις **στη Rust** και ξανατρέχεις το script. Η Kotlin δεν γράφει ποτέ SQL ούτε HTTP.

### 2. Το key από τις ρυθμίσεις
Το key αποθηκεύεται στα `SharedPreferences` της app (ιδιωτικός φάκελος, σβήνεται με την απεγκατάσταση) και δίνεται στη Rust στο ξεκίνημα:
```kotlin
class MoviesApplication : Application() {
    private val prefs by lazy { getSharedPreferences("settings", MODE_PRIVATE) }

    val core: MoviesApp by lazy {
        MoviesApp(
            filesDir.resolve("movies.db").absolutePath,
            prefs.getString("tmdb_api_key", null),
        )
    }

    fun saveApiKey(key: String) {
        prefs.edit().putString("tmdb_api_key", key.trim()).apply()
        core.setApiKey(key.trim())
    }

    fun hasApiKey(): Boolean = !prefs.getString("tmdb_api_key", null).isNullOrBlank()
}
```
⚠️ Ίδιος κανόνας με την εβδ. 9: **κανένα** προσωπικό key μέσα στο APK ή στο git. Το `BuildConfig` key της Μέρας 4 αφαιρείται τώρα.

### 3. Ο ViewModel των αγαπημένων
```kotlin
class FavoritesViewModel(application: Application) : AndroidViewModel(application) {
    private val core = (application as MoviesApplication).core

    private val _favorites = MutableStateFlow<List<FfiMovie>>(emptyList())
    val favorites: StateFlow<List<FfiMovie>> = _favorites.asStateFlow()

    private val _order = MutableStateFlow(SortOrder.TITLE)
    val order: StateFlow<SortOrder> = _order.asStateFlow()

    fun refresh() {
        viewModelScope.launch {
            _favorites.value = withContext(Dispatchers.IO) { core.listFavorites(_order.value) }
        }
    }

    fun setOrder(order: SortOrder) {
        _order.value = order
        refresh()
    }

    fun remove(movie: FfiMovie) {
        viewModelScope.launch {
            withContext(Dispatchers.IO) { core.removeFavorite(movie.id) }
            refresh()
        }
    }
}
```
Κάλεσε `refresh()` με `LaunchedEffect(Unit) { vm.refresh() }` όταν ανοίγει η οθόνη, ώστε να φαίνονται όσα πρόσθεσες από την Αναζήτηση. Το `listFavorites` μπορεί να πετάξει `FfiException`: τύλιξέ το σε `try/catch` όπως στη Μέρα 4.

### 4. Πλοήγηση χωρίς extra βιβλιοθήκη
```kotlin
enum class Tab(val label: String) { SEARCH("Αναζήτηση"), FAVORITES("Αγαπημένα"), SETTINGS("Ρυθμίσεις") }

@Composable
fun MoviesRoot(startTab: Tab) {
    var tab by rememberSaveable { mutableStateOf(startTab) }
    Scaffold(
        bottomBar = {
            NavigationBar {
                Tab.entries.forEach { t ->
                    NavigationBarItem(
                        selected = tab == t,
                        onClick = { tab = t },
                        icon = { Text(if (t == Tab.SEARCH) "🔍" else if (t == Tab.FAVORITES) "★" else "⚙") },
                        label = { Text(t.label) },
                    )
                }
            }
        },
    ) { innerPadding ->
        val m = Modifier.padding(innerPadding)
        when (tab) {
            Tab.SEARCH -> SearchScreen(modifier = m)
            Tab.FAVORITES -> FavoritesScreen(modifier = m)
            Tab.SETTINGS -> SettingsScreen(modifier = m)
        }
    }
}
```
Στη `MainActivity`: `MoviesRoot(if ((application as MoviesApplication).hasApiKey()) Tab.SEARCH else Tab.SETTINGS)`. Χωρίς key, ο χρήστης ξεκινάει από τις Ρυθμίσεις.

### 5. Ρυθμίσεις
`SettingsScreen` με `OutlinedTextField` (`visualTransformation = PasswordVisualTransformation()`), κουμπί «Αποθήκευση» που καλεί `saveApiKey`, και ένα κείμενο «Δωρεάν key από το themoviedb.org → Settings → API».

## Κριτήρια επιτυχίας
- [ ] `.\build-rust.ps1` χτίζει τα `.so` (arm64-v8a, x86_64) και ξαναπαράγει το `movies_ffi.kt` χωρίς λάθη
- [ ] Η app ανοίγει στις Ρυθμίσεις όταν δεν υπάρχει key και στην Αναζήτηση όταν υπάρχει
- [ ] Αναζήτηση «Matrix» δείχνει αποτελέσματα, με «φορτώνει...» όσο περιμένει
- [ ] ☆ → ★ προσθέτει στα αγαπημένα· η οθόνη Αγαπημένα τα δείχνει, με ταξινόμηση τίτλος/βαθμολογία/έτος
- [ ] Τα αγαπημένα **επιβιώνουν** κλείσιμο της app και επανεκκίνηση του emulator
- [ ] Καμία κλήση στη Rust στο main thread (όλες σε `withContext(Dispatchers.IO)`)
- [ ] Περιστροφή της συσκευής δεν χάνει αποτελέσματα ούτε την καρτέλα
- [ ] Κανένα key στο git (`git grep -i tmdb` για έλεγχο), `jniLibs/` και `uniffi/` στο `.gitignore`
- [ ] Καμία γραμμή SQL ή HTTP στην Kotlin: όλη η λογική στο `movies-core`

## Bonus
- Αφίσες: το `poster_path` του TMDB γίνεται URL με το base των εικόνων του TMDB. Φόρτωσέ τες με τη βιβλιοθήκη **Coil** (`AsyncImage`).
- Βάλε το `cargo ndk` να τρέχει από το Gradle πριν από κάθε build (υπάρχει και plugin της Mozilla, `rust-android-gradle`), ώστε να μη ξεχνάς το script.
- Σύγκρινε μέγεθος APK: Tauri app της εβδ. 9 vs native app. Πού οφείλεται η διαφορά;
- Με Mac: ίδιες τρεις οθόνες σε SwiftUI πάνω στο XCFramework της Μέρας 5.

## Κλείσιμο της εβδομάδας
Τσέκαρε το Σαββατοκύριακο (κουτάκι παρακάτω) και κάνε `git add .`, `git commit -m "Εβδ. 10 – Σ/Κ"`, `git push`. Μετά λύσε το κουίζ της εβδομάδας: οι ερωτήσεις για Objects και threads είναι αυτές που σώζουν από crashes στην πράξη.
