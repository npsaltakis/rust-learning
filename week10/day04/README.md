# Εβδ. 10 – Μέρα 4: Jetpack Compose που καλεί Rust 🧪

Το `.so` φορτώνεται, η Kotlin βλέπει το `MoviesApp`. Σήμερα φτιάχνουμε πραγματική οθόνη: πεδίο αναζήτησης, λίστα αποτελεσμάτων, «φορτώνει...» και μηνύματα λάθους, με **Jetpack Compose**. Αν ξέρεις React, θα νιώσεις σαν στο σπίτι σου. Το καινούργιο είναι ένα: η Rust δεν πρέπει **ποτέ** να τρέχει στο main thread.

**Χρόνος:** Θεωρία 20' · Άσκηση 40'

## Θεωρία (20')

### 1. Compose για όποιον ξέρει React
| React | Jetpack Compose |
|---|---|
| function component | `@Composable fun` |
| JSX | κλήσεις συναρτήσεων: `Column { Text("...") }` |
| `useState` | `remember { mutableStateOf(...) }` |
| custom hook / store (Zustand) | `ViewModel` + `StateFlow` |
| `props` | παράμετροι της συνάρτησης |
| `map` σε λίστα | `LazyColumn { items(list) { ... } }` |
| `style` / CSS | `Modifier.padding(16.dp).fillMaxWidth()` |

### 2. Γιατί όχι στο main thread
Το `search()` της Rust κάνει `block_on`: **μπλοκάρει** το thread μέχρι να απαντήσει το TMDB. Αν αυτό είναι το main (UI) thread:
- η οθόνη παγώνει, δεν ζωγραφίζεται τίποτα,
- μετά από ~5 δευτερόλεπτα το Android δείχνει **ANR** («Η εφαρμογή δεν αποκρίνεται»).

Η λύση στην Kotlin είναι οι **coroutines**: `withContext(Dispatchers.IO) { ... }` τρέχει το μπλοκ σε ένα thread pool για «αργές» δουλειές (δίκτυο, δίσκο) και επιστρέφει το αποτέλεσμα στο main thread. Σαν `await fetch(...)`, μόνο που εδώ διαλέγεις ρητά το thread.

✅ **Καλή πρακτική:** **κάθε** κλήση στη Rust που αγγίζει δίκτυο ή βάση πάει σε `Dispatchers.IO`. Το `MoviesApp` είναι `Send + Sync` (Μέρα 2), άρα επιτρέπεται να το καλείς από οποιοδήποτε thread.

### 3. Ένα `MoviesApp` για όλη την app
Η βάση πρέπει να ανοίγει **μία** φορά. Το κρατάμε στο `Application`, που ζει όσο η διεργασία:
```kotlin
class MoviesApplication : Application() {
    val core: MoviesApp by lazy {
        MoviesApp(filesDir.resolve("movies.db").absolutePath, null)
    }
}
```
```xml
<!-- AndroidManifest.xml -->
<application
    android:name=".MoviesApplication"
    ... >
```

### 4. Ο ViewModel
Ο **ViewModel** κρατάει την κατάσταση της οθόνης και **επιβιώνει** την περιστροφή της συσκευής (που στο Android ξαναφτιάχνει την Activity). Πρόσθεσε τη βιβλιοθήκη `androidx.lifecycle:lifecycle-viewmodel-compose` στο `app/build.gradle.kts` (το Android Studio προτείνει την τρέχουσα έκδοση με Alt+Enter, ή βάλ' την στο `libs.versions.toml`).
```kotlin
data class SearchUiState(
    val query: String = "",
    val results: List<FfiMovie> = emptyList(),
    val loading: Boolean = false,
    val error: String? = null,
)

class SearchViewModel(application: Application) : AndroidViewModel(application) {
    private val core = (application as MoviesApplication).core

    private val _state = MutableStateFlow(SearchUiState())
    val state: StateFlow<SearchUiState> = _state.asStateFlow()

    fun onQueryChange(q: String) = _state.update { it.copy(query = q) }

    fun search() {
        val q = _state.value.query.trim()
        if (q.isEmpty()) return
        _state.update { it.copy(loading = true, error = null) }
        viewModelScope.launch {
            try {
                val movies = withContext(Dispatchers.IO) { core.search(q) }   // Rust, εκτός main thread
                _state.update { it.copy(results = movies, loading = false) }
            } catch (e: FfiException.MissingApiKey) {
                _state.update { it.copy(loading = false, error = "Βάλε TMDB API key στις Ρυθμίσεις") }
            } catch (e: FfiException.Core) {
                _state.update { it.copy(loading = false, error = e.reason) }
            }
        }
    }
}
```
- `viewModelScope`: οι coroutines ακυρώνονται όταν φύγει η οθόνη (σαν το cleanup του `useEffect`).
- `copy(...)`: immutable ενημέρωση, όπως το `{ ...state, loading: true }` στο React.
- Τα exceptions του UniFFI είναι κανονικά Kotlin exceptions: `try/catch` όπως παντού.

### 5. Η οθόνη
```kotlin
@Composable
fun SearchScreen(modifier: Modifier = Modifier, vm: SearchViewModel = viewModel()) {
    val state by vm.state.collectAsState()

    Column(modifier.fillMaxSize().padding(16.dp)) {
        Row(verticalAlignment = Alignment.CenterVertically) {
            OutlinedTextField(
                value = state.query,
                onValueChange = vm::onQueryChange,
                label = { Text("Ταινία") },
                singleLine = true,
                modifier = Modifier.weight(1f),
            )
            Spacer(Modifier.width(8.dp))
            Button(onClick = vm::search, enabled = !state.loading) { Text("Αναζήτηση") }
        }
        if (state.loading) {
            LinearProgressIndicator(Modifier.fillMaxWidth().padding(top = 8.dp))
        }
        state.error?.let { Text(it, color = MaterialTheme.colorScheme.error) }
        LazyColumn(Modifier.fillMaxSize()) {
            items(state.results, key = { it.id }) { movie -> MovieRow(movie) }
        }
    }
}

@Composable
fun MovieRow(movie: FfiMovie) {
    Column(Modifier.fillMaxWidth().padding(vertical = 8.dp)) {
        Text(movie.title, style = MaterialTheme.typography.titleMedium)
        Text("${movie.releaseDate?.take(4) ?: "—"} · ★ ${"%.1f".format(movie.voteAverage)}")
    }
}
```
Το `viewModel()` (από το `androidx.lifecycle.viewmodel.compose`) φτιάχνει τον ViewModel την πρώτη φορά και τον ξαναδίνει μετά την περιστροφή.

### 6. Edge-to-edge: τα «safe areas» της Compose
Το template καλεί `enableEdgeToEdge()` και βάζει `Scaffold`. Το `innerPadding` του `Scaffold` είναι το αντίστοιχο του `env(safe-area-inset-*)` της εβδ. 9:
```kotlin
Scaffold(modifier = Modifier.fillMaxSize()) { innerPadding ->
    SearchScreen(modifier = Modifier.padding(innerPadding))
}
```

## Άσκηση (40')
Στο `projects/movies-android/`:
1. Φτιάξε το `MoviesApplication` και δήλωσέ το στο manifest με `android:name`.
2. Πρόσθεσε το `lifecycle-viewmodel-compose` και κάνε Gradle sync.
3. Γράψε `SearchUiState` και `SearchViewModel` σε αρχείο `SearchViewModel.kt`.
4. Γράψε `SearchScreen` και `MovieRow` στο `SearchScreen.kt` και κάλεσε το `SearchScreen` μέσα στο `Scaffold` της `MainActivity`.
5. Προσωρινά, για δοκιμή: στο `MoviesApplication` πέρασε ένα key από `BuildConfig` (ενότητα «Bonus» παρακάτω) ή κάλεσε `core.setApiKey(...)` από ένα πεδίο. **Όχι** key γραμμένο μέσα σε `.kt` αρχείο που πάει στο git.
6. Τρέξε στον emulator, ψάξε «Matrix». Γύρνα τον emulator οριζόντια: τα αποτελέσματα μένουν;
7. Δοκίμασε επίτηδες το λάθος: βγάλε το `withContext(Dispatchers.IO)` και ψάξε. Τι βλέπεις (πάγωμα, ANR σε αργό δίκτυο); Ξαναβάλ' το.
8. Πρόσθεσε σε κάθε `MovieRow` ένα `IconButton` ☆/★ που καλεί `addFavorite`/`removeFavorite` μέσω του ViewModel (πάλι σε `Dispatchers.IO`).
9. **Bonus:** για δοκιμές, διάβασε το key από το `local.properties` (που **δεν** μπαίνει στο git) και πέρασέ το σε `buildConfigField` με `buildFeatures { buildConfig = true }`. Θυμήσου την εβδ. 9: αυτό ενσωματώνει το key στο APK, άρα μόνο για τον εαυτό σου.

Τρέξιμο: `.\build-rust.ps1` και *Run* στο Android Studio, μέσα στο `projects/movies-android`

## Κλείσιμο της μέρας
Τσέκαρε τη μέρα (κουτάκι παρακάτω) και κάνε `git add .`, `git commit -m "Εβδ. 10 – Μέρα 4"`, `git push`.
