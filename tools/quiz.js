// Κουίζ εβδομάδας: έλεγχος απαντήσεων, σκορ, και το καλύτερο σκορ στο dashboard.
(() => {
  const load = (id) => {
    try { return JSON.parse(localStorage.getItem("quiz:" + id)) ?? null; } catch { return null; }
  };
  const save = (id, data) => {
    try { localStorage.setItem("quiz:" + id, JSON.stringify(data)); } catch {}
  };

  document.addEventListener("DOMContentLoaded", () => {
    // Dashboard: δείξε το καλύτερο σκορ κάθε εβδομάδας
    document.querySelectorAll("[data-quiz-score]").forEach((el) => {
      const d = load(el.dataset.quizScore);
      if (d) {
        el.textContent = `★ ${d.best}/${d.total}`;
        el.title = `Καλύτερο σκορ ${d.best}/${d.total}`;
        if (d.best === d.total) el.classList.add("perfect");
      }
    });

    const quiz = document.querySelector(".quiz");
    if (!quiz) return;
    const id = quiz.dataset.quiz;
    const qs = [...quiz.querySelectorAll(".q")];
    const result = document.querySelector(".quiz-result");
    let answered = 0;
    let right = 0;

    const finish = () => {
      const prev = load(id);
      const best = Math.max(right, prev?.best ?? 0);
      save(id, { best, last: right, total: qs.length });
      const ratio = right / qs.length;
      const msg =
        ratio === 1 ? "Τέλεια! Τα θυμάσαι όλα. 🎉" :
        ratio >= 0.8 ? "Πολύ καλά! Ρίξε μια ματιά στις εξηγήσεις όσων έχασες." :
        ratio >= 0.5 ? "Καλά, αλλά ξαναδιάβασε τα μαθήματα όπου έκανες λάθος." :
        "Ξαναπέρνα τα μαθήματα της εβδομάδας και ξαναδοκίμασε.";
      result.innerHTML = `<div class="score">${right} / ${qs.length}</div><p>${msg}</p>` +
        (prev ? `<p class="muted">Καλύτερο σκορ: ${best}/${qs.length}</p>` : "") +
        `<button type="button" class="btn retry">↻ Ξανά από την αρχή</button>`;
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
          answered++;
          if (ok) right++;
          if (answered === qs.length) finish();
        });
      });
    });
  });
})();
