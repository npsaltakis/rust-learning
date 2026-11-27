// Dark / light: θυμάται την επιλογή (localStorage) και βάζει κουμπί κάτω δεξιά.
(() => {
  const KEY = "theme";
  const root = document.documentElement;
  let saved = null;
  try { saved = localStorage.getItem(KEY); } catch {}
  if (saved === "dark" || saved === "light") root.dataset.theme = saved;

  const current = () =>
    root.dataset.theme ?? (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");

  document.addEventListener("DOMContentLoaded", () => {
    const btn = document.createElement("button");
    btn.className = "theme-toggle";
    const paint = () => {
      const dark = current() === "dark";
      btn.textContent = dark ? "☀️" : "🌙";
      btn.title = dark ? "Φωτεινό θέμα" : "Σκούρο θέμα";
      btn.setAttribute("aria-label", btn.title);
    };
    btn.addEventListener("click", () => {
      root.dataset.theme = current() === "dark" ? "light" : "dark";
      try { localStorage.setItem(KEY, root.dataset.theme); } catch {}
      paint();
    });
    paint();
    document.body.append(btn);
  });
})();
