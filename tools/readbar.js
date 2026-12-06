// Μπάρα προόδου διαβάσματος στην κορυφή κάθε μαθήματος.
// Η έντονη γραμμή δείχνει πού βρίσκεσαι τώρα. Η αχνή δείχνει μέχρι πού έχεις φτάσει
// σε αυτό το μάθημα (μένει στο localStorage του browser, ανά σελίδα).
// Κρατά και το σημείο όπου σταμάτησες: αν ξανανοίξεις ένα μισοδιαβασμένο μάθημα,
// εμφανίζεται κουμπί «Συνέχισε από εκεί που σταμάτησες».
// Το κλειδί το διαβάζει και το dashboard (tools/readstats.js): κράτα τα δύο ίδια.
(() => {
  const P = document.documentElement.dataset.project || "course"; // κλειδί του course (data-project)
  const key = P + "/read" + location.pathname.replace(/index\.html$/, "");
  const posKey = key + "|pos";

  // Μέσω του rnStore (tools/store.js), ώστε οι αλλαγές να συγχρονίζονται ανάμεσα σε συσκευές
  const S = window.rnStore;
  const load = (k) => { try { return Number(S ? S.get(k) : localStorage.getItem(k)) || 0; } catch { return 0; } };
  const store = (k, v) => { try { S ? S.set(k, v) : localStorage.setItem(k, String(v)); } catch {} };

  let best = load(key);
  const lastPos = load(posKey); // 0–100, πού ήσουν την τελευταία φορά

  const bar = document.createElement("div");
  bar.className = "readbar";
  bar.setAttribute("role", "progressbar");
  bar.setAttribute("aria-label", "Πρόοδος διαβάσματος");
  bar.setAttribute("aria-valuemin", "0");
  bar.setAttribute("aria-valuemax", "100");
  bar.innerHTML = '<div class="readbar-best"></div><div class="readbar-now"></div><span class="readbar-pct"></span>';
  const bestEl = bar.querySelector(".readbar-best");
  const nowEl = bar.querySelector(".readbar-now");
  const pctEl = bar.querySelector(".readbar-pct");

  const maxScroll = () => document.documentElement.scrollHeight - innerHeight;
  const percent = () => {
    const max = maxScroll();
    if (max <= 0) return 100; // χωράει ολόκληρο στην οθόνη
    return Math.min(100, Math.max(0, Math.round((scrollY / max) * 100)));
  };

  // Κουμπί «Συνέχισε», μόνο αν το μάθημα είναι μισοδιαβασμένο και ανοίγει από την αρχή
  let resume = null;
  const hideResume = () => { resume?.remove(); resume = null; };
  const offerResume = () => {
    if (location.hash || lastPos < 10 || lastPos > 97 || percent() > 2) return;
    resume = document.createElement("button");
    resume.type = "button";
    resume.className = "readbar-resume";
    resume.textContent = `↓ Συνέχισε από εκεί που σταμάτησες (${lastPos}%)`;
    resume.addEventListener("click", () => {
      scrollTo({ top: (maxScroll() * lastPos) / 100, behavior: "smooth" });
      hideResume();
    });
    document.body.append(resume);
    setTimeout(hideResume, 15000);
  };

  let savedBest = best;
  let savedPos = lastPos;
  const paint = () => {
    const now = percent();
    if (now > best) best = now;
    nowEl.style.width = now + "%";
    bestEl.style.width = best + "%";
    pctEl.textContent = best >= 100 ? "✓ Διαβάστηκε" : `${now}% · έως ${best}%`;
    bar.classList.toggle("is-done", best >= 100);
    bar.setAttribute("aria-valuenow", String(now));
    if (best !== savedBest) { savedBest = best; store(key, best); }
    // Η θέση γράφεται μόνο όταν ο χρήστης έχει ξεκινήσει να κατεβαίνει,
    // ώστε ένα απλό άνοιγμα της σελίδας να μη σβήνει το προηγούμενο σημείο.
    if (now !== savedPos && (now > 2 || !resume)) { savedPos = now; store(posKey, now); }
    if (resume && now > 10) hideResume();
  };

  let queued = false;
  const onScroll = () => {
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => { queued = false; paint(); });
  };

  document.addEventListener("DOMContentLoaded", () => {
    document.body.prepend(bar);
    offerResume();
    paint();
    addEventListener("scroll", onScroll, { passive: true });
    addEventListener("resize", onScroll);
    // Οι εικόνες/τα code blocks μπορεί να αλλάξουν το ύψος μετά το φόρτωμα.
    addEventListener("load", onScroll);
  });
})();
