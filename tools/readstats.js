// Dashboard: δείχνει δίπλα σε κάθε μάθημα πόσο το έχεις διαβάσει (📖 45%).
// Διαβάζει ό,τι αποθηκεύει η μπάρα διαβάσματος (tools/readbar.js) στο localStorage.
// Το κλειδί πρέπει να είναι ίδιο με του readbar.js: "<slug>/read" + διαδρομή του μαθήματος.
(() => {
  const P = document.documentElement.dataset.project || "course"; // κλειδί του course (data-project)
  const base = location.pathname.replace(/index\.html$/, "");
  const read = (key) => { try { return Number(window.rnStore ? window.rnStore.get(key) : localStorage.getItem(key)) || 0; } catch { return 0; } };

  document.querySelectorAll("[data-read]").forEach((el) => {
    const lesson = el.dataset.read.replace(/index\.html$/, "");
    const pct = read(P + "/read" + base + lesson);
    if (!pct) return;
    el.textContent = pct >= 100 ? "📖 ✓" : `📖 ${pct}%`;
    el.title = pct >= 100 ? "Το διάβασες ως το τέλος" : `Το έχεις διαβάσει ως το ${pct}%`;
    el.classList.toggle("full", pct >= 100);
  });
})();
