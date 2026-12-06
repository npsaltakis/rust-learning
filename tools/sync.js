// Συγχρονισμός ανάμεσα σε συσκευές (api/state.php): πόσο έχεις διαβάσει, πού σταμάτησες,
// τα τσεκ των οδηγών, τα σκορ των κουίζ και η «Επανάληψη λαθών».
// - Στο άνοιγμα της σελίδας στέλνει ό,τι άλλαξε εδώ και φέρνει ό,τι άλλαξε αλλού.
// - Για κάθε κλειδί κερδίζει η πιο πρόσφατη αλλαγή (χρονοσφραγίδα από το tools/store.js).
// - Αν ήρθε κάτι νεότερο από άλλη συσκευή, η σελίδα ανανεώνεται μία φορά για να το δείξει.
// - Στο VPS θέλει το ίδιο κλειδί με τα checkboxes προόδου. Τοπικά (WAMP / ddev) όχι.
(() => {
  const P = document.documentElement.dataset.project || "course"; // κλειδί του course (data-project)
  const S = window.rnStore;
  if (!S || location.protocol === "file:") return;

  const root = document.documentElement.dataset.root ?? "";
  const KEY_NAME = P + "/api-key";
  const LAST = P + "/sync-last"; // πότε συγχρονίστηκε τελευταία φορά αυτός ο browser
  const RELOADED = "rn-sync-reloaded";

  const raw = {
    get(k) { try { return localStorage.getItem(k); } catch { return null; } },
    set(k, v) { try { localStorage.setItem(k, v); } catch {} },
  };
  const apiKey = () => raw.get(KEY_NAME) || "";

  // Οι αλλαγές από την τελευταία φορά που συγχρονίσαμε
  const pending = () => {
    const since = Number(raw.get(LAST)) || 0;
    const m = S.meta();
    const out = {};
    for (const [k, t] of Object.entries(m)) {
      if (t > since && S.syncable(k) && k !== LAST) out[k] = { v: S.get(k), t };
    }
    // Πρώτος συγχρονισμός αυτού του browser: στείλε και ό,τι είχε αποθηκευτεί πριν υπάρξουν
    // χρονοσφραγίδες (π.χ. ποσοστά διαβάσματος), με t = 1 ώστε να χάνει από κάθε νεότερη αλλαγή.
    if (!since) {
      try {
        for (let i = 0; i < localStorage.length; i++) {
          const k = localStorage.key(i);
          if (k && S.syncable(k) && !(k in out) && !(k in m)) out[k] = { v: localStorage.getItem(k), t: 1 };
        }
      } catch {}
    }
    return out;
  };

  let busy = false;
  let again = false;
  const sync = async ({ keepalive = false } = {}) => {
    if (busy) { again = true; return; }
    busy = true;
    const startedAt = Date.now();
    try {
      const changes = pending();
      const res = await fetch(`${root}api/state.php`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-RN-Key": apiKey() },
        body: JSON.stringify({ changes }),
        keepalive,
      });
      if (res.status === 401) { offerKey(); return; }
      if (!res.ok) return; // 503 (δεν έχει οριστεί κλειδί), 404 (χωρίς server PHP) κ.λπ.: σιωπηλά
      const data = await res.json();
      if (!data.ok) return;
      hideOffer();

      // Ό,τι είναι νεότερο στον server από ό,τι έχουμε εδώ
      const m = S.meta();
      let changedHere = false;
      for (const [k, e] of Object.entries(data.state || {})) {
        if (!e || typeof e.t !== "number") continue;
        // Οι μέρες μελέτης ενώνονται πάντα (ο server κάνει ένωση, η χρονοσφραγίδα δεν αρκεί)
        if (k === P + "/days") { if (S.applyRemote(k, e.v, e.t)) changedHere = true; continue; }
        if ((m[k] || 0) >= e.t) continue;
        if (S.applyRemote(k, e.v, e.t)) changedHere = true;
      }
      raw.set(LAST, String(startedAt));

      // Η σελίδα έχει ήδη ζωγραφιστεί με τα παλιά: μία ανανέωση για να δείξει τα νέα.
      // Όχι ξανά μέσα σε 10 δευτερόλεπτα, για να μη γίνει ποτέ βρόχος.
      if (changedHere && !keepalive) {
        let last = 0;
        try { last = Number(sessionStorage.getItem(RELOADED)) || 0; } catch {}
        if (Date.now() - last > 10000) {
          try { sessionStorage.setItem(RELOADED, String(Date.now())); } catch {}
          location.reload();
        }
      }
    } catch {
      // Χωρίς internet: οι αλλαγές μένουν εδώ και θα σταλούν την επόμενη φορά
    } finally {
      busy = false;
      if (again) { again = false; schedule(); }
    }
  };

  let timer = 0;
  const schedule = () => { clearTimeout(timer); timer = setTimeout(() => sync(), 3000); };

  // Κουμπί για να μπει το κλειδί, μόνο αν ο server το ζητά και δεν το έχουμε
  let offer = null;
  const offerKey = () => {
    if (offer || document.getElementById("sync-offer")) return;
    offer = document.createElement("p");
    offer.id = "sync-offer";
    offer.className = "sync-offer";
    const btn = document.createElement("button");
    btn.type = "button";
    btn.textContent = "🔄 Συγχρονισμός με τις άλλες συσκευές σου";
    btn.addEventListener("click", () => {
      const key = prompt("Κλειδί προόδου (το ίδιο με τα checkboxes):");
      if (!key) return;
      raw.set(KEY_NAME, key.trim());
      sync();
    });
    offer.append(btn);
    (document.querySelector(".copyright, .dash-foot") ?? document.body).after(offer);
  };
  const hideOffer = () => { offer?.remove(); offer = null; };

  window.addEventListener("rn-store-change", schedule);
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden" && Object.keys(pending()).length) sync({ keepalive: true });
  });
  const start = () => setTimeout(() => sync(), 150);
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start); else start();
})();
