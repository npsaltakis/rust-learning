// Αναζήτηση σε όλα τα μαθήματα, τα Σ/Κ και τους οδηγούς (dashboard).
// Φορτώνει το search-index.json μόνο την πρώτη φορά που πατάς στο κουτί.
// Τα αποτελέσματα φτιάχνονται με DOM (textContent), ποτέ με innerHTML από την αναζήτηση.
(() => {
  const input = document.getElementById("site-search");
  const list = document.getElementById("search-results");
  const status = document.getElementById("search-status");
  if (!input || !list) return;

  // Ίδια κανονικοποίηση με το λεξικό: χωρίς τόνους, πεζά, ς → σ
  const norm = (s) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/ς/g, "σ");

  let docs = null;
  let loading = null;
  const load = () => {
    if (docs) return Promise.resolve(docs);
    if (!loading) {
      status.textContent = "Φόρτωση…";
      loading = fetch((document.documentElement.dataset.root ?? "") + "search-index.json")
        .then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); })
        .then((d) => {
          docs = d.map((doc) => ({ ...doc, nt: norm(doc.t), nx: norm(doc.x) }));
          status.textContent = "";
          return docs;
        })
        .catch(() => { status.textContent = "Η αναζήτηση δεν φόρτωσε. Τρέξε npm run site;"; loading = null; return []; });
    }
    return loading;
  };

  const count = (hay, needle) => {
    let n = 0;
    for (let i = hay.indexOf(needle); i !== -1 && n < 50; i = hay.indexOf(needle, i + needle.length)) n++;
    return n;
  };

  // Απόσπασμα γύρω από το πρώτο ταίριασμα, με <mark> στα σημεία που ταιριάζουν
  const snippet = (doc, terms) => {
    const first = Math.min(...terms.map((t) => doc.nx.indexOf(t)).filter((i) => i >= 0));
    const start = Number.isFinite(first) ? Math.max(0, first - 60) : 0;
    const end = Math.min(doc.x.length, start + 200);
    // Οι θέσεις στο norm() κείμενο αντιστοιχούν στο αρχικό, γιατί η κανονικοποίηση δεν αλλάζει μήκος
    // για ελληνικά/λατινικά με τόνους (τα συνδυαστικά σημάδια αφαιρούνται από τη μορφή NFD).
    const frag = document.createDocumentFragment();
    if (start > 0) frag.append("…");
    const text = doc.x.slice(start, end);
    const ntext = norm(text);
    let i = 0;
    while (i < text.length) {
      let hit = null;
      for (const t of terms) if (ntext.startsWith(t, i) && (!hit || t.length > hit.length)) hit = t;
      if (hit) {
        const m = document.createElement("mark");
        m.textContent = text.slice(i, i + hit.length);
        frag.append(m);
        i += hit.length;
      } else {
        let j = i + 1;
        while (j < text.length && !terms.some((t) => ntext.startsWith(t, j))) j++;
        frag.append(text.slice(i, j));
        i = j;
      }
    }
    if (end < doc.x.length) frag.append("…");
    return frag;
  };

  const render = (q) => {
    list.replaceChildren();
    const terms = norm(q).split(/\s+/).filter((t) => t.length >= 2);
    if (!terms.length || !docs) { status.textContent = ""; return; }
    const hits = [];
    for (const doc of docs) {
      let score = 0;
      let ok = true;
      for (const t of terms) {
        const inTitle = doc.nt.includes(t);
        const n = count(doc.nx, t);
        if (!inTitle && !n) { ok = false; break; }
        score += (inTitle ? 20 : 0) + Math.min(n, 10);
      }
      if (ok) hits.push({ doc, score });
    }
    hits.sort((a, b) => b.score - a.score || a.doc.w - b.doc.w);
    status.textContent = hits.length ? `${hits.length} ${hits.length === 1 ? "αποτέλεσμα" : "αποτελέσματα"}` : "Δεν βρέθηκε τίποτα. Δοκίμασε και το 📖 Λεξικό.";
    for (const { doc } of hits.slice(0, 15)) {
      const li = document.createElement("li");
      const a = document.createElement("a");
      a.href = (document.documentElement.dataset.root ?? "") + doc.u;
      const week = document.createElement("span");
      week.className = "search-week";
      week.textContent = `Εβδ. ${doc.w}`;
      const title = document.createElement("span");
      title.className = "search-title";
      title.textContent = doc.t;
      a.append(week, " ", title);
      const p = document.createElement("p");
      p.className = "search-snippet";
      p.append(snippet(doc, terms));
      li.append(a, p);
      list.append(li);
    }
  };

  let timer = 0;
  input.addEventListener("focus", load, { once: true });
  input.addEventListener("input", () => {
    clearTimeout(timer);
    timer = setTimeout(async () => { await load(); render(input.value); }, 120);
  });
  input.addEventListener("keydown", (e) => {
    if (e.key === "Escape") { input.value = ""; render(""); }
  });

  // index.html?q=useMemo ανοίγει απευθείας με την αναζήτηση (π.χ. για σελιδοδείκτη)
  const initial = new URLSearchParams(location.search).get("q");
  if (initial) {
    input.value = initial.slice(0, 100);
    load().then(() => render(input.value));
  }
})();
