// Κουίζ εβδομάδας: έλεγχος απαντήσεων, σκορ, το καλύτερο σκορ στο dashboard,
// και η «Επανάληψη λαθών» (review/): κάθε λάθος απάντηση μπαίνει στη λίστα,
// κάθε σωστή τη βγάζει.
(() => {
  const P = document.documentElement.dataset.project || "course"; // κλειδί του course (data-project)
  const store = window.rnStore ?? {
    get: (k) => { try { return localStorage.getItem(k); } catch { return null; } },
    set: (k, v) => { try { localStorage.setItem(k, String(v)); } catch {} },
  };
  const load = (id) => {
    try { return JSON.parse(store.get("quiz:" + id)) ?? null; } catch { return null; }
  };
  const save = (id, data) => store.set("quiz:" + id, JSON.stringify(data));

  // Ιστορικό: πόσες φορές έκανες το κουίζ και τα σκορ των τελευταίων HISTORY προσπαθειών.
  // Παλιά δεδομένα (μόνο best/last) μετράνε ως μία προσπάθεια με το τελευταίο σκορ.
  const HISTORY = 10;
  const attemptsOf = (d) => (Number.isInteger(d?.count) ? d.count : d ? 1 : 0);
  const historyOf = (d) => (Array.isArray(d?.history) ? d.history.filter(Number.isInteger) : Number.isInteger(d?.last) ? [d.last] : []);

  const REVIEW = P + "/review";
  const loadReview = () => {
    try { return new Set(JSON.parse(store.get(REVIEW)) || []); } catch { return new Set(); }
  };
  const saveReview = (set) => store.set(REVIEW, JSON.stringify([...set].sort()));

  document.addEventListener("DOMContentLoaded", () => {
    // Dashboard: δείξε το καλύτερο σκορ κάθε εβδομάδας
    document.querySelectorAll("[data-quiz-score]").forEach((el) => {
      const d = load(el.dataset.quizScore);
      // Μόνο έγκυροι αριθμοί (τα δεδομένα μπορεί να ήρθαν από άλλη συσκευή)
      const best = Number(d?.best);
      const total = Number(d?.total);
      if (Number.isInteger(best) && Number.isInteger(total) && total > 0) {
        const n = attemptsOf(d);
        const hist = historyOf(d);
        el.textContent = `★ ${best}/${total}` + (n > 1 ? ` · ${n}×` : "");
        el.title = `Καλύτερο σκορ ${best}/${total}` +
          (n > 1 ? ` · ${n} προσπάθειες` : "") +
          (hist.length > 1 ? ` (${hist.join(" → ")})` : "");
        if (best === total) el.classList.add("perfect");
      }
    });

    // Dashboard: πόσες ερωτήσεις περιμένουν επανάληψη
    document.querySelectorAll("[data-review-count]").forEach((el) => {
      const n = loadReview().size;
      el.textContent = n ? `(${n})` : "(καμία)";
      el.closest("[data-review-link]")?.classList.toggle("has-review", n > 0);
    });

    const quiz = document.querySelector(".quiz");
    if (!quiz) return;
    const id = quiz.dataset.quiz;
    const isReview = quiz.hasAttribute("data-review");
    const review = loadReview();

    // Σελίδα επανάληψης: κράτα μόνο όσες απάντησες λάθος
    if (isReview) {
      quiz.querySelectorAll(":scope > .q").forEach((q) => { if (!review.has(q.dataset.qid)) q.remove(); });
      const info = document.getElementById("review-info");
      const left = quiz.querySelectorAll(":scope > .q").length;
      if (!left) {
        if (info) info.textContent = "Δεν υπάρχουν λάθη για επανάληψη. 🎉 Κάνε ένα κουίζ εβδομάδας και ό,τι απαντήσεις λάθος θα εμφανιστεί εδώ.";
        return;
      }
      if (info) info.textContent = `${left} ${left === 1 ? "ερώτηση" : "ερωτήσεις"} για επανάληψη. Όσες απαντήσεις σωστά φεύγουν από τη λίστα.`;
    }

    // Ανακάτεμα (Fisher–Yates): νέα σειρά σε κάθε φόρτωμα / «Ξανά από την αρχή»
    const shuffle = (arr) => {
      for (let i = arr.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [arr[i], arr[j]] = [arr[j], arr[i]];
      }
      return arr;
    };
    shuffle([...quiz.querySelectorAll(":scope > .q")]).forEach((q) => quiz.appendChild(q));
    // Οι απαντήσεις ανακατεύονται, εκτός από τα Σωστό/Λάθος που μένουν με τη σειρά τους
    quiz.querySelectorAll(".opts:not(.tf)").forEach((box) => {
      shuffle([...box.querySelectorAll(":scope > .opt")]).forEach((o) => box.appendChild(o));
    });

    const qs = [...quiz.querySelectorAll(".q")];
    const result = document.querySelector(".quiz-result");
    let answered = 0;
    let right = 0;

    const finish = () => {
      let html;
      if (isReview) {
        const left = loadReview().size;
        html = `<div class="score">${right} / ${qs.length}</div>` +
          `<p>${left ? `Έμειναν ${left} για επανάληψη.` : "Τέλεια! Δεν έμεινε καμία ερώτηση για επανάληψη. 🎉"}</p>`;
      } else {
        const prev = load(id);
        const best = Math.max(right, Number(prev?.best) || 0);
        const count = attemptsOf(prev) + 1;
        const history = [...historyOf(prev), right].slice(-HISTORY);
        save(id, { best, last: right, total: qs.length, count, history });
        const ratio = right / qs.length;
        const msg =
          ratio === 1 ? "Τέλεια! Τα θυμάσαι όλα. 🎉" :
          ratio >= 0.8 ? "Πολύ καλά! Ρίξε μια ματιά στις εξηγήσεις όσων έχασες." :
          ratio >= 0.5 ? "Καλά, αλλά ξαναδιάβασε τα μαθήματα όπου έκανες λάθος." :
          "Ξαναπέρνα τα μαθήματα της εβδομάδας και ξαναδοκίμασε.";
        html = `<div class="score">${right} / ${qs.length}</div><p>${msg}</p>` +
          (prev ? `<p class="muted">Καλύτερο σκορ: ${best}/${qs.length}</p>` : "") +
          (count > 1 ? `<p class="muted">Προσπάθειες: ${count}` +
            (history.length > 1 ? ` · ${count > history.length ? "… → " : ""}${history.join(" → ")}` : "") + `</p>` : "") +
          (right < qs.length ? `<p class="muted">Όσες έχασες μπήκαν στην <a href="${document.documentElement.dataset.root ?? ""}review/index.html">🔁 Επανάληψη λαθών</a>.</p>` : "");
      }
      result.innerHTML = html + `<button type="button" class="btn retry">↻ Ξανά από την αρχή</button>`;
      result.hidden = false;
      result.querySelector(".retry").addEventListener("click", () => {
        location.reload();
      });
      result.scrollIntoView({ behavior: "smooth", block: "center" });
    };

    qs.forEach((q) => {
      const opts = [...q.querySelectorAll(".opt")];
      opts.forEach((btn) => {
        btn.addEventListener("click", () => {
          if (q.classList.contains("answered")) return;
          q.classList.add("answered");
          const ok = btn.hasAttribute("data-ok");
          opts.forEach((o) => {
            o.disabled = true;
            if (o.hasAttribute("data-ok")) o.classList.add("right");
          });
          if (!ok) btn.classList.add("wrong");
          q.classList.add(ok ? "is-right" : "is-wrong");
          const expl = q.querySelector(".expl");
          expl.insertAdjacentHTML("afterbegin", `<strong>${ok ? "✅ Σωστά!" : "❌ Λάθος."}</strong> `);
          expl.hidden = false;

          // Επανάληψη: λάθος → μπαίνει στη λίστα, σωστό → βγαίνει
          const qid = q.dataset.qid;
          if (qid) {
            const set = loadReview();
            if (ok) set.delete(qid); else set.add(qid);
            saveReview(set);
          }

          answered++;
          if (ok) right++;
          if (answered === qs.length) finish();
        });
      });
    });
  });
})();
