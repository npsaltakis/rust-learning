// Service worker: εγκατάσταση στο κινητό και διάβασμα χωρίς internet.
// Το tools/build-site.mjs φτιάχνει από αυτό το sw.js στη ρίζα, βάζοντας την έκδοση και τις
// λίστες σελίδων / αρχείων στις τρεις γραμμές const παρακάτω. Μην επεξεργάζεσαι το sw.js, άλλαξε ΑΥΤΟ.
//
// Στρατηγική:
// - Σελίδες HTML και search-index.json: πρώτα από το δίκτυο (για να βλέπεις πάντα την τελευταία
//   έκδοση), και αν δεν υπάρχει internet από την cache.
// - CSS / JS / εικονίδια με ?v=: από την cache (το ?v= αλλάζει όταν αλλάξει το αρχείο).
// - api/*.php και ό,τι δεν είναι GET: ποτέ από την cache.
// - Στην εγκατάσταση κατεβαίνουν μία φορά όλες οι σελίδες που λείπουν, για διάβασμα offline.
const VERSION = "__VERSION__";
const PAGES = __PAGES__;
const ASSETS = __ASSETS__;
const PAGE_CACHE = "rn-pages"; // ίδιο σε κάθε έκδοση: δεν ξανακατεβαίνουν όλα σε κάθε αλλαγή
const ASSET_CACHE = `rn-assets-${VERSION}`;

const scopeUrl = (p) => new URL(p, self.registration.scope).href;

self.addEventListener("install", (event) => {
  event.waitUntil((async () => {
    const assets = await caches.open(ASSET_CACHE);
    await assets.addAll(ASSETS.map(scopeUrl));
    // Σελίδες: μόνο όσες δεν υπάρχουν ήδη στην cache
    const pages = await caches.open(PAGE_CACHE);
    for (const p of PAGES) {
      const url = scopeUrl(p);
      if (await pages.match(url)) continue;
      try {
        const res = await fetch(url, { cache: "no-cache" });
        if (res.ok) await pages.put(url, res);
      } catch { /* offline στην εγκατάσταση: θα μπει όταν την ανοίξεις */ }
    }
    await self.skipWaiting();
  })());
});

self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    for (const name of await caches.keys()) {
      if (name.startsWith("rn-assets-") && name !== ASSET_CACHE) await caches.delete(name);
    }
    // Σελίδες που δεν υπάρχουν πια στο site
    const pages = await caches.open(PAGE_CACHE);
    const keep = new Set(PAGES.map(scopeUrl));
    for (const req of await pages.keys()) if (!keep.has(req.url.split("#")[0])) await pages.delete(req);
    await self.clients.claim();
  })());
});

const isPage = (url) => url.pathname.endsWith(".html") || url.pathname.endsWith("/") || url.pathname.endsWith("search-index.json");

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.includes("/api/")) return; // πρόοδος / συγχρονισμός: πάντα από τον server

  if (isPage(url)) {
    event.respondWith((async () => {
      const key = url.href.split("#")[0].split("?")[0];
      const pages = await caches.open(PAGE_CACHE);
      try {
        const res = await fetch(req);
        if (res.ok) pages.put(key, res.clone());
        return res;
      } catch {
        const cached = (await pages.match(key)) || (url.pathname.endsWith("/") && (await pages.match(key + "index.html")));
        if (cached) return cached;
        return new Response(
          `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Χωρίς σύνδεση</title>` +
          `<body style="font:17px system-ui,sans-serif;max-width:560px;margin:40px auto;padding:0 16px">` +
          `<h1>📴 Χωρίς σύνδεση</h1><p>Αυτή η σελίδα δεν έχει αποθηκευτεί ακόμα για διάβασμα χωρίς internet.</p>` +
          `<p><a href="${scopeUrl("index.html")}">← Στο πρόγραμμα</a></p></body>`,
          { status: 503, headers: { "Content-Type": "text/html; charset=utf-8" } },
        );
      }
    })());
    return;
  }

  // CSS / JS / εικονίδια: από την cache, αλλιώς από το δίκτυο (και μπαίνουν στην cache)
  event.respondWith((async () => {
    const assets = await caches.open(ASSET_CACHE);
    const cached = await assets.match(req);
    if (cached) return cached;
    const res = await fetch(req);
    if (res.ok && url.pathname.includes("/tools/")) assets.put(req, res.clone());
    return res;
  })());
});
