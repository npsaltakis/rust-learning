// Κοινή αποθήκευση για όλα τα scripts του site (localStorage + χρονοσφραγίδες).
// Κάθε αλλαγή σε κλειδί που συγχρονίζεται γράφει και πότε έγινε (<slug>/sync-meta),
// ώστε το sync.js να ξέρει ποια τιμή είναι η πιο πρόσφατη ανάμεσα σε συσκευές.
// Φορτώνει πρώτο (χωρίς defer), γιατί το χρησιμοποιούν το readbar.js, το quiz.js κ.ά.
(() => {
  const P = document.documentElement.dataset.project || "course"; // κλειδί του course (data-project)
  const META = P + "/sync-meta";
  const NEVER_SYNC = new Set([P + "/api-key", P + "/sync-last", META, "theme"]);

  const raw = {
    get(k) { try { return localStorage.getItem(k); } catch { return null; } },
    set(k, v) { try { localStorage.setItem(k, v); return true; } catch { return false; } },
    del(k) { try { localStorage.removeItem(k); } catch {} },
  };

  // Συγχρονίζονται: πρόοδος διαβάσματος, θέση, οδηγοί, επανάληψη (<slug>/…) και σκορ κουίζ αυτού του course (quiz:<slug>/…)
  const syncable = (k) => typeof k === "string" && !NEVER_SYNC.has(k) && (k.startsWith(P + "/") || k.startsWith("quiz:" + P + "/"));

  const meta = () => { try { return JSON.parse(raw.get(META)) || {}; } catch { return {}; } };
  const setMeta = (m) => raw.set(META, JSON.stringify(m));

  const touch = (k, t = Date.now()) => {
    if (!syncable(k)) return;
    const m = meta();
    m[k] = t;
    setMeta(m);
    window.dispatchEvent(new CustomEvent("rn-store-change", { detail: { key: k } }));
  };

  // ── Μέρες μελέτης (για τη «Σειρά ημερών» στο dashboard) ──
  // Λίστα ημερομηνιών (YYYY-MM-DD, τοπική ώρα) όπου έκανες κάτι: διάβασες ≥10% ενός μαθήματος,
  // έκανες κουίζ, τσέκαρες βήμα οδηγού ή «Το ολοκλήρωσα».
  const DAYS = P + "/days";
  const MAX_DAYS = 800;
  const today = () => new Date().toLocaleDateString("sv-SE"); // «2026-12-01»
  const parseDays = (s) => {
    try {
      const a = JSON.parse(s);
      return Array.isArray(a) ? a.filter((d) => typeof d === "string" && /^\d{4}-\d{2}-\d{2}$/.test(d)) : [];
    } catch { return []; }
  };
  const days = () => parseDays(raw.get(DAYS));
  const unionDays = (...lists) => [...new Set(lists.flat())].sort().slice(-MAX_DAYS);
  const markDay = () => {
    const list = days();
    const d = today();
    if (list.includes(d)) return;
    raw.set(DAYS, JSON.stringify(unionDays(list, [d])));
    touch(DAYS);
  };
  const isActivity = (k, s) =>
    k.startsWith("quiz:") ||
    /\/weekend\/guide$/.test(k) ||
    (k.startsWith(P + "/read/") && Number(s) >= 10);

  window.rnStore = {
    get: (k) => raw.get(k),
    set(k, v) {
      const s = String(v);
      if (raw.get(k) === s) return;
      raw.set(k, s);
      touch(k);
      if (isActivity(k, s)) markDay();
    },
    remove(k) {
      if (raw.get(k) === null) return;
      raw.del(k);
      touch(k);
    },
    // Για το sync.js: γράφει τιμή που ήρθε από τον server, με τη δική της χρονοσφραγίδα,
    // χωρίς να τη στείλει πίσω. Επιστρέφει true αν άλλαξε κάτι εδώ.
    applyRemote(k, v, t) {
      if (!syncable(k)) return false;
      if (k === DAYS) {
        // Οι μέρες ΕΝΩΝΟΝΤΑΙ (όχι «κερδίζει η πιο πρόσφατη»), αλλιώς μια μέρα από το κινητό
        // θα μπορούσε να σβηστεί από τον υπολογιστή.
        const local = days();
        const remote = parseDays(v);
        const merged = unionDays(local, remote);
        raw.set(DAYS, JSON.stringify(merged));
        const m = meta();
        m[k] = t;
        setMeta(m);
        if (merged.length !== remote.length) touch(DAYS); // ο server δεν τις έχει όλες: στείλ' τες
        return merged.length !== local.length;
      }
      if (v === null) raw.del(k); else raw.set(k, String(v));
      const m = meta();
      m[k] = t;
      setMeta(m);
      return true;
    },
    markDay,
    days,
    today,
    syncable,
    meta,
  };
})();
