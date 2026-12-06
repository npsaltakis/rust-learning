// Εγγραφή του service worker (sw.js στη ρίζα): εγκατάσταση στο κινητό και διάβασμα χωρίς internet.
// Δουλεύει μόνο σε https ή localhost. Σε file:// δεν κάνει τίποτα.
(() => {
  if (!("serviceWorker" in navigator) || location.protocol === "file:") return;
  const root = document.documentElement.dataset.root ?? "";
  window.addEventListener("load", () => {
    navigator.serviceWorker.register(root + "sw.js").catch(() => { /* χωρίς offline, όλα τα άλλα δουλεύουν */ });
  });
})();
