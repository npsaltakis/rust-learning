// Οδηγοί βημάτων: checkbox ανά υποβήμα, μπάρα προόδου, μηδενισμός.
// Η πρόοδος μένει στο localStorage (μέσω tools/store.js), με κλειδί από το data-guide του <html>.
(() => {
  const KEY = document.documentElement.dataset.guide;
  const boxes = [...document.querySelectorAll(".tasks input")];
  // Μέσω του rnStore (tools/store.js), ώστε τα τσεκ να συγχρονίζονται ανάμεσα σε συσκευές
  const S = window.rnStore;
  const get = (k) => { try { return S ? S.get(k) : localStorage.getItem(k); } catch { return null; } };
  const put = (k, v) => { try { S ? S.set(k, v) : localStorage.setItem(k, v); } catch {} };
  let saved = [];
  try { saved = JSON.parse(get(KEY) || "[]"); } catch {}
  boxes.forEach((b, i) => { b.checked = !!saved[i]; });

  const paint = () => {
    const done = boxes.filter((b) => b.checked).length;
    const pct = Math.round((done / boxes.length) * 100);
    document.getElementById("fill").style.width = pct + "%";
    document.getElementById("pct").textContent = pct + "%";
    document.querySelectorAll(".step").forEach((s) => {
      const own = [...s.querySelectorAll(".tasks input")];
      s.classList.toggle("done", own.length > 0 && own.every((b) => b.checked));
    });
  };
  const save = () => put(KEY, JSON.stringify(boxes.map((b) => b.checked)));

  boxes.forEach((b) => b.addEventListener("change", () => { save(); paint(); }));
  document.getElementById("reset").addEventListener("click", () => {
    if (!confirm("Να ξετσεκαριστούν όλα τα βήματα;")) return;
    boxes.forEach((b) => { b.checked = false; });
    save(); paint();
  });
  paint();
})();
