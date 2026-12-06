// Σειρά ημερών στο dashboard: πόσες συνεχόμενες μέρες μελέτησες, η καλύτερη σειρά,
// και οι τελευταίες 14 μέρες. Οι μέρες καταγράφονται από το tools/store.js
// (διάβασμα ≥10% μαθήματος, κουίζ, βήμα οδηγού, «Το ολοκλήρωσα») και συγχρονίζονται.
(() => {
  const box = document.getElementById("streak");
  const S = window.rnStore;
  if (!box || !S) return;

  const fmt = (d) => d.toLocaleDateString("sv-SE");
  const shift = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
  const set = new Set(S.days());
  const now = new Date();
  const today = fmt(now);
  const yesterday = fmt(shift(now, -1));

  // Τρέχουσα σειρά: μέχρι σήμερα, ή μέχρι χθες αν δεν έχεις μελετήσει ακόμα σήμερα
  const runFrom = (start) => { let n = 0; for (let d = start; set.has(fmt(d)); d = shift(d, -1)) n++; return n; };
  const current = set.has(today) ? runFrom(now) : set.has(yesterday) ? runFrom(shift(now, -1)) : 0;

  // Καλύτερη σειρά όλων των εποχών
  let best = 0;
  for (const d of set) {
    const day = new Date(d + "T12:00:00");
    if (set.has(fmt(shift(day, 1)))) continue; // όχι τελευταία μέρα σειράς: μετράμε από το τέλος προς τα πίσω
    best = Math.max(best, runFrom(day));
  }

  const main = document.createElement("div");
  main.className = "streak-main";
  if (current > 0) {
    main.append(`🔥 ${current} ${current === 1 ? "μέρα" : "μέρες"} στη σειρά`);
    if (!set.has(today)) {
      const hint = document.createElement("span");
      hint.className = "hint";
      hint.textContent = " · μελέτησε σήμερα για να μη χαθεί";
      main.append(hint);
    }
  } else {
    main.textContent = set.size ? "Ξεκίνα σήμερα μια νέα σειρά ημερών 🔥" : "Ξεκίνα σήμερα τη σειρά ημερών σου 🔥";
  }

  const sub = document.createElement("div");
  sub.className = "streak-sub";
  if (set.size) sub.textContent = `Καλύτερη σειρά: ${best} · Σύνολο: ${set.size} ${set.size === 1 ? "μέρα" : "μέρες"} μελέτης`;

  const strip = document.createElement("div");
  strip.className = "streak-days";
  strip.setAttribute("aria-label", "Οι τελευταίες 14 μέρες");
  for (let i = 13; i >= 0; i--) {
    const d = shift(now, -i);
    const key = fmt(d);
    const dot = document.createElement("span");
    if (set.has(key)) dot.classList.add("on");
    if (i === 0) dot.classList.add("today");
    dot.title = d.toLocaleDateString("el-GR", { weekday: "short", day: "numeric", month: "short" }) + (set.has(key) ? " ✓" : "");
    strip.append(dot);
  }

  box.append(main, sub, strip);
  box.hidden = false;
})();
