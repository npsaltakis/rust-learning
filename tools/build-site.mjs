// Φτιάχνει HTML σελίδες από τα .md, για να ανοίγουν στον browser.
//   index.html                 ← από το PROGRAM.md (με την πρόοδο)
//   weekXX/dayYY/index.html    ← από το README.md κάθε μέρας
// Τρέξιμο: npm run site
import { readFile, writeFile, readdir, copyFile, mkdir } from "node:fs/promises";
import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { Marked } from "marked";
import { markedHighlight } from "marked-highlight";
import hljs from "highlight.js";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

const marked = new Marked(
  markedHighlight({
    emptyLangClass: "hljs",
    langPrefix: "hljs language-",
    highlight(code, lang) {
      const language = hljs.getLanguage(lang) ? lang : "plaintext";
      return hljs.highlight(code, { language }).value;
    },
  }),
  { gfm: true }
);

// Σύνδεσμοι .md → .html, φάκελοι μέρας → index.html
const fixLinks = (html) =>
  html.replace(/href="([^"#:]+?)"/g, (match, href) => {
    if (href.endsWith("README.md")) return `href="${href.replace(/README\.md$/, "index.html")}"`;
    if (href.endsWith("PROGRAM.md")) return `href="${href.replace(/PROGRAM\.md$/, "index.html")}"`;
    if (/(^|\/)(week\d\d\/(day\d\d|weekend))\/?$/.test(href)) return `href="${href.replace(/\/?$/, "/index.html")}"`;
    return match;
  });

// Checkbox «ολοκληρώθηκε» για ένα μάθημα (το χειρίζεται το tools/progress.js)
const doneBox = (md, done, text = "") =>
  `<label class="done-box${done ? " is-done" : ""}" title="Ολοκληρώθηκε"><input type="checkbox" data-lesson="${md}"${done ? " checked" : ""}>${text}</label>`;

const page = ({ title, body, nav, rootRel, box }) => `<!doctype html>
<html lang="el" data-root="${rootRel}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title}</title>
<link rel="stylesheet" href="${rootRel}tools/site.css">
<script src="${rootRel}tools/theme.js"></script>
<script src="${rootRel}tools/progress.js" defer></script>
<script src="${rootRel}tools/copy.js" defer></script>
<script src="${rootRel}tools/quiz.js" defer></script>
</head>
<body>
<header class="top">${nav}</header>
<main>${body}<div class="lesson-done">${box}</div></main>
<footer class="bottom">${nav}</footer>
</body>
</html>
`;

const titleOf = (md) => (md.match(/^#\s+(.+)$/m)?.[1] ?? "Μάθημα").replace(/`/g, "");

// Χρώματα για τον κώδικα (αντίγραφο, ώστε οι σελίδες να δουλεύουν και χωρίς npm install)
await copyFile(path.join(root, "node_modules/highlight.js/styles/github-dark.css"), path.join(root, "tools/hljs.css"));

// ───────────── Το PROGRAM.md: εβδομάδες, μέρες και τι έχει τσεκαριστεί ─────────────
const program = await readFile(path.join(root, "PROGRAM.md"), "utf8");

const weeks = [];
for (const line of program.split(/\r?\n/)) {
  const w = line.match(/^## Εβδ\. (\d+): (.+)$/);
  if (w) {
    weeks.push({ n: Number(w[1]), title: w[2].trim(), items: [] });
    continue;
  }
  const it = line.match(/^- \[([ xX])\] \[(.+)\]\(([^)]+)\)\s*$/);
  if (it && weeks.length) {
    if (/QUIZ\.md$/.test(it[3])) {
      weeks.at(-1).quiz = { done: it[1] !== " ", md: it[3] };
      continue;
    }
    const href = it[3].replace(/README\.md$/, "index.html");
    weeks.at(-1).items.push({ done: it[1] !== " ", label: it[2], md: it[3], href, exists: existsSync(path.join(root, it[3])) });
  }
}
const doneByMd = new Map(weeks.flatMap((w) => [...w.items, ...(w.quiz ? [w.quiz] : [])].map((i) => [i.md, i.done])));

// Όλες οι μέρες με τη σειρά
const days = [];
for (const week of (await readdir(root)).filter((d) => /^week\d\d$/.test(d)).sort()) {
  const subs = (await readdir(path.join(root, week))).filter((d) => /^(day\d\d|weekend)$/.test(d)).sort();
  for (const sub of subs) {
    const md = path.join(root, week, sub, "README.md");
    if (existsSync(md)) days.push({ dir: `${week}/${sub}`, md });
  }
  const quizMd = path.join(root, week, "QUIZ.md");
  if (existsSync(quizMd)) days.push({ dir: `${week}/quiz`, md: quizMd, quiz: week });
}

// ───────────── Κουίζ εβδομάδας: weekXX/QUIZ.md → weekXX/quiz/index.html ─────────────
// Μορφή:  ## Ερώτηση   (προαιρετικά κείμενο/κώδικας από κάτω)
//         - [ ] λάθος απάντηση
//         - [x] σωστή απάντηση
//         > εξήγηση
// Σταθερό κλειδί για τα σκορ στο localStorage (όχι το όνομα του φακέλου, για να μη χάνονται σε άλλο clone).
const project = "rust-learning";
const parseQuiz = (text, file) => {
  const qs = [];
  let q = null;
  let fence = false;
  for (const line of text.split(/\r?\n/)) {
    if (/^\s*```/.test(line)) fence = !fence;
    if (!fence) {
      const h = line.match(/^##\s+(.+)$/);
      if (h) { q = { title: h[1].trim(), body: [], opts: [], expl: [] }; qs.push(q); continue; }
      const o = line.match(/^- \[([ xX])\]\s+(.+)$/);
      if (o && q) { q.opts.push({ ok: o[1] !== " ", text: o[2].trim() }); continue; }
      const e = line.match(/^>\s?(.*)$/);
      if (e && q && q.opts.length) { q.expl.push(e[1]); continue; }
    }
    if (q && !q.opts.length) q.body.push(line);
  }
  for (const [i, x] of qs.entries()) {
    const right = x.opts.filter((o) => o.ok).length;
    if (x.opts.length < 2 || right !== 1) throw new Error(`${file}: η ερώτηση ${i + 1} θέλει ≥2 απαντήσεις και ακριβώς 1 σωστή`);
  }
  return qs;
};
const quizBody = async (text, week, file) => {
  const qs = parseQuiz(text, file);
  const title = text.match(/^#\s+(.+)$/m)?.[1] ?? "Κουίζ";
  const items = [];
  for (const q of qs) {
    const tf = q.opts.length === 2 && q.opts.every((o) => /^(Σωστό|Λάθος)$/.test(o.text));
    const body = q.body.join("\n").trim();
    // Σταθερό «ανακάτεμα» (ίδια σειρά σε κάθε build), για να μην είναι η σωστή πάντα στην ίδια θέση
    let seed = [...q.title].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);
    const rnd = () => ((seed = (seed * 1103515245 + 12345) >>> 0) / 2 ** 32);
    const order = tf ? q.opts : q.opts.map((o) => [rnd(), o]).sort((a, b) => a[0] - b[0]).map(([, o]) => o);
    const opts = order
      .map((o) => `<button type="button" class="opt"${o.ok ? ' data-ok="1"' : ""}>${marked.parseInline(o.text)}</button>`)
      .join("");
    items.push(`<li class="q"><div class="q-title"><span class="q-tag">${tf ? "Σ/Λ" : "Πολλαπλής"}</span> ${marked.parseInline(q.title)}</div>${body ? await marked.parse(body) : ""}<div class="opts${tf ? " tf" : ""}">${opts}</div><div class="expl" hidden>${await marked.parse(q.expl.join("\n").trim() || "")}</div></li>`);
  }
  return {
    title,
    count: qs.length,
    html: `<h1>${marked.parseInline(title)}</h1>
<p class="muted">${qs.length} ερωτήσεις, Σωστό/Λάθος και πολλαπλής επιλογής. Διάλεξε μια απάντηση για να δεις αν είναι σωστή και γιατί. Δεν μετράει στην πρόοδο, είναι για να δεις τι θυμάσαι.</p>
<ol class="quiz" data-quiz="${project}/${week}">${items.join("\n")}</ol>`,
  };
};

let count = 0;
let quizCount = 0;
for (const [i, day] of days.entries()) {
  const text = await readFile(day.md, "utf8");
  const prev = days[i - 1];
  const next = days[i + 1];
  const rootRel = "../../";
  const nav = [
    prev ? `<a href="${rootRel}${prev.dir}/index.html">← Προηγούμενη</a>` : `<span></span>`,
    `<span class="nav-mid"><a href="${rootRel}index.html">📋 Πρόγραμμα</a> · <a href="${rootRel}glossary.html">📖 Λεξικό</a></span>`,
    next ? `<a href="${rootRel}${next.dir}/index.html">Επόμενη →</a>` : `<span></span>`,
  ].join("");
  if (day.quiz) {
    const qz = await quizBody(text, day.quiz, day.md);
    await mkdir(path.join(root, day.dir), { recursive: true });
    const qMd = `${day.quiz}/QUIZ.md`;
    const qDone = doneByMd.get(qMd) ?? false;
    const result = `<div class="quiz-result" hidden></div>` + (doneByMd.has(qMd) ? doneBox(qMd, qDone, qDone ? " Ολοκληρώθηκε ✅" : " Το ολοκλήρωσα") : "");
    await writeFile(path.join(root, day.dir, "index.html"), page({ title: qz.title.replace(/`/g, ""), body: fixLinks(qz.html), nav, rootRel, box: result }));
    quizCount++;
    continue;
  }
  const body = fixLinks(await marked.parse(text));
  const mdRel = `${day.dir}/README.md`;
  const isDone = doneByMd.get(mdRel) ?? false;
  const box = doneByMd.has(mdRel) ? doneBox(mdRel, isDone, isDone ? " Ολοκληρώθηκε ✅" : " Το ολοκλήρωσα") : "";
  await writeFile(path.join(root, day.dir, "index.html"), page({ title: titleOf(text), body, nav, rootRel, box }));
  count++;
}

// ───────────── Αρχική: dashboard με την πορεία ─────────────
const all = weeks.flatMap((w) => w.items.map((i) => ({ ...i, week: w.n })));
const done = all.filter((i) => i.done).length;
const total = all.length;
const pct = total ? Math.round((done / total) * 100) : 0;
const next = all.find((i) => !i.done);
const currentWeek = next?.week ?? weeks.at(-1)?.n ?? 1;
const doneWeeks = weeks.filter((w) => w.items.length && w.items.every((i) => i.done)).length;

// Φάσεις του προγράμματος
const phases = [
  { name: "Βασικά Rust", from: 1, to: 1, icon: "🦀" },
  { name: "Ownership & borrowing", from: 2, to: 2, icon: "🔑" },
  { name: "Errors, traits, generics", from: 3, to: 3, icon: "🧩" },
  { name: "Ποιότητα & προχωρημένα", from: 4, to: 4, icon: "🧪" },
  { name: "Concurrency, async, δεδομένα", from: 5, to: 5, icon: "⚡" },
  { name: "Native GUI με egui", from: 6, to: 6, icon: "🖼️" },
  { name: "Tauri desktop", from: 7, to: 7, icon: "🖥️" },
  { name: "Desktop σε production", from: 8, to: 8, icon: "📦" },
  { name: "Tauri mobile", from: 9, to: 9, icon: "📱" },
  { name: "Native mobile με UniFFI", from: 10, to: 10, icon: "🔗" },
  { name: "Dioxus παντού", from: 11, to: 11, icon: "🧬" },
  { name: "Δημοσίευση στα stores", from: 12, to: 12, icon: "🚀" },
];
const inRange = (p) => all.filter((i) => i.week >= p.from && i.week <= p.to);

// Εκτίμηση τέλους: 6 μαθήματα την εβδομάδα
const weeksLeft = Math.ceil((total - done) / 6);
const finish = new Date(Date.now() + weeksLeft * 7 * 24 * 3600 * 1000);
const fmtDate = (d) => d.toLocaleDateString("el-GR", { day: "numeric", month: "long", year: "numeric" });

const inline = (s) => marked.parseInline(s);
const parts = [
  { name: "Μέρος 1 · Η γλώσσα", from: 1, to: 5 },
  { name: "Μέρος 2 · Desktop", from: 6, to: 8 },
  { name: "Μέρος 3 · Android & iOS", from: 9, to: 12 },
];
const partOf = (n) => parts.find((p) => n >= p.from && n <= p.to) ?? parts.at(-1);
const R = 54;
const C = 2 * Math.PI * R;
const ring = `<svg class="ring" viewBox="0 0 120 120" aria-label="${pct}%">
  <circle cx="60" cy="60" r="${R}" class="ring-bg"/>
  <circle cx="60" cy="60" r="${R}" class="ring-fg" stroke-dasharray="${C}" stroke-dashoffset="${C * (1 - pct / 100)}"/>
  <text x="60" y="58" class="ring-pct">${pct}%</text>
  <text x="60" y="78" class="ring-sub">${done} / ${total}</text>
</svg>`;

const hero = next
  ? `<section class="hero">
  ${ring}
  <div class="hero-text">
    <div class="eyebrow">Είσαι εδώ · Εβδομάδα ${next.week} από ${weeks.length} · ${partOf(next.week).name}</div>
    <h2>${inline(next.label)}</h2>
    <p class="muted">${inline(weeks.find((w) => w.n === next.week).title)}</p>
    ${next.exists ? `<a class="btn" href="${next.href}">▶ Συνέχισε το μάθημα</a>` : `<span class="btn disabled">Το μάθημα γράφεται…</span>`}
  </div>
</section>`
  : `<section class="hero">${ring}<div class="hero-text"><h2>🎉 Τελείωσες όλο το πρόγραμμα!</h2></div></section>`;

const stats = `<section class="stats">
  <div class="stat"><b>${done}</b><span>μαθήματα έγιναν</span></div>
  <div class="stat"><b>${total - done}</b><span>μένουν</span></div>
  <div class="stat"><b>${doneWeeks}<small>/${weeks.length}</small></b><span>εβδομάδες ολοκληρώθηκαν</span></div>
  <div class="stat"><b>${done === total ? "✓" : fmtDate(finish)}</b><span>εκτίμηση τέλους (6 μαθήματα/εβδ.)</span></div>
</section>`;

const timeline = `<section>
  <h2 class="section-title">Η διαδρομή</h2>
  <div class="phases">
    ${phases
      .map((p) => {
        const items = inRange(p);
        const d = items.filter((i) => i.done).length;
        const ppct = items.length ? Math.round((d / items.length) * 100) : 0;
        const state = ppct === 100 ? "done" : currentWeek >= p.from && currentWeek <= p.to ? "current" : "";
        return `<div class="phase ${state}">
      <div class="phase-icon">${p.icon}</div>
      <div class="phase-body">
        <div class="phase-name">${p.name}</div>
        <div class="phase-weeks">Εβδ. ${p.from === p.to ? p.from : `${p.from}–${p.to}`}</div>
        <div class="mini-bar"><div style="width:${ppct}%"></div></div>
      </div>
    </div>`;
      })
      .join("\n")}
  </div>
</section>`;

const weekCard = (w) => {
  const d = w.items.filter((i) => i.done).length;
  const wpct = w.items.length ? Math.round((d / w.items.length) * 100) : 0;
  const state = wpct === 100 ? "done" : w.n === currentWeek ? "current" : "";
  const dots = w.items.map((i) => `<span class="dot ${i.done ? "on" : next && i.href === next.href ? "now" : ""}"></span>`).join("");
  const list = w.items
    .map((i) => {
      const cls = i.done ? "done" : next && i.href === next.href ? "now" : "";
      const mark = doneBox(i.md, i.done) + (cls === "now" ? " ▶️" : "");
      const label = inline(i.label);
      return `<li class="${cls}">${mark} ${i.exists ? `<a href="${i.href}">${label}</a>` : `<span class="muted">${label}</span>`}</li>`;
    })
    .join("");
  const wk = `week${String(w.n).padStart(2, "0")}`;
  const quizLi = existsSync(path.join(root, wk, "QUIZ.md"))
    ? `<li class="quiz-li${w.quiz?.done ? " done" : ""}">${w.quiz ? doneBox(w.quiz.md, w.quiz.done) + " " : ""}📝 <a href="${wk}/quiz/index.html">Κουίζ εβδομάδας</a> <span class="quiz-score" data-quiz-score="${project}/${wk}"></span></li>`
    : "";
  return `<details class="week ${state}"${w.n === currentWeek ? " open" : ""}>
  <summary>
    <span class="week-n">${w.n}</span>
    <span class="week-title">${inline(w.title)}</span>
    <span class="dots">${dots}</span>
  </summary>
  <ul>${list}${quizLi}</ul>
</details>`;
};

const weeksHtml = `<section>
  ${parts.map((p) => `<h2 class="section-title">${p.name}</h2>
  <div class="weeks">${weeks.filter((w) => w.n >= p.from && w.n <= p.to).map(weekCard).join("\n")}</div>`).join("\n  ")}
</section>`;

const dashboard = `<!doctype html>
<html lang="el" data-root="">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Rust · Η πορεία μου</title>
<link rel="stylesheet" href="tools/site.css">
<script src="tools/theme.js"></script>
<link rel="stylesheet" href="tools/dashboard.css">
<script src="tools/progress.js" defer></script>
<script src="tools/quiz.js" defer></script>
</head>
<body class="dash">
<header class="dash-head">
  <h1>🦀 Rust · Η πορεία μου</h1>
  <p class="muted">1 ώρα τη μέρα · ${weeks.length} εβδομάδες · ενημερώθηκε ${fmtDate(new Date())} · <a href="glossary.html">📖 Λεξικό όρων</a></p>
</header>
${hero}
${stats}
${timeline}
${weeksHtml}
<footer class="dash-foot muted">Τσέκαρε τα κουτάκια μέσω server (<code>http://localhost/rust-learning/</code> ή <code>https://rust-learning.ddev.site</code>). Χωρίς server: άλλαξε το <code>[ ]</code> σε <code>[x]</code> στο <code>PROGRAM.md</code> και τρέξε <code>npm run site</code>.</footer>
</body>
</html>
`;
await writeFile(path.join(root, "index.html"), dashboard);

// ───────────── Λεξικό: glossary.html από το GLOSSARY.md, με αναζήτηση ─────────────
const glossaryMd = await readFile(path.join(root, "GLOSSARY.md"), "utf8");
const cats = [];
let term = null;
for (const line of glossaryMd.split(/\r?\n/)) {
  const c = line.match(/^## (.+)$/);
  const t = line.match(/^### (.+)$/);
  if (c) { cats.push({ name: c[1].trim(), terms: [] }); term = null; continue; }
  if (t && cats.length) { term = { name: t[1].trim(), body: [] }; cats.at(-1).terms.push(term); continue; }
  if (term) term.body.push(line);
}
const norm = (s) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
const slug = (s) => norm(s).replace(/[^a-z0-9Ͱ-Ͽ]+/g, "-").replace(/^-|-$/g, "");
const termCount = cats.reduce((n, c) => n + c.terms.length, 0);

const catHtml = [];
for (const c of cats) {
  const cards = [];
  for (const t of c.terms) {
    const bodyMd = t.body.join("\n").trim();
    const body = fixLinks(await marked.parse(bodyMd));
    const search = norm(`${t.name} ${bodyMd}`).replace(/"/g, "");
    cards.push(`<article class="term" id="${slug(t.name)}" data-search="${search}"><h3>${inline(t.name)}</h3>${body}</article>`);
  }
  catHtml.push(`<section class="cat" id="${slug(c.name)}"><h2>${c.name}</h2>${cards.join("\n")}</section>`);
}

const glossary = `<!doctype html>
<html lang="el">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Λεξικό όρων · Rust</title>
<link rel="stylesheet" href="tools/site.css">
<script src="tools/theme.js"></script>
<link rel="stylesheet" href="tools/glossary.css">
</head>
<body>
<header class="top"><a href="index.html">← Πρόγραμμα</a><span>📖 Λεξικό</span><span></span></header>
<main class="glossary">
  <h1>📖 Λεξικό όρων</h1>
  <input id="q" type="search" placeholder="Αναζήτηση… (π.χ. ownership, lifetime, trait, Tauri)" autofocus autocomplete="off">
  <nav class="chips">${cats.map((c) => `<a href="#${slug(c.name)}">${c.name}</a>`).join("")}</nav>
  <p id="count" class="muted">${termCount} όροι</p>
  ${catHtml.join("\n")}
  <p id="empty" class="muted" hidden>Δεν βρέθηκε τίποτα. Ρώτα με και το προσθέτουμε!</p>
</main>
<script>
const norm = (s) => s.normalize("NFD").replace(/[\\u0300-\\u036f]/g, "").toLowerCase();
const q = document.getElementById("q");
const terms = [...document.querySelectorAll(".term")];
const filter = () => {
  const words = norm(q.value.trim()).split(/\\s+/).filter(Boolean);
  let shown = 0;
  for (const t of terms) {
    const ok = words.every((w) => t.dataset.search.includes(w));
    t.hidden = !ok;
    if (ok) shown++;
  }
  for (const s of document.querySelectorAll(".cat")) s.hidden = !s.querySelector(".term:not([hidden])");
  document.getElementById("count").textContent = words.length ? shown + " από ${termCount} όρους" : "${termCount} όροι";
  document.getElementById("empty").hidden = shown > 0;
  history.replaceState(null, "", q.value ? "#q=" + encodeURIComponent(q.value) : location.pathname);
};
q.addEventListener("input", filter);
if (location.hash.startsWith("#q=")) { q.value = decodeURIComponent(location.hash.slice(3)); filter(); }
document.addEventListener("keydown", (e) => {
  if (e.key === "/" && document.activeElement !== q) { e.preventDefault(); q.focus(); }
  if (e.key === "Escape") { q.value = ""; filter(); }
});
</script>
</body>
</html>
`;
await writeFile(path.join(root, "glossary.html"), glossary);

console.log(`📖 Λεξικό: ${termCount} όροι`);
console.log(`📝 Κουίζ: ${quizCount}`);
console.log(`✅ ${count} μαθήματα + dashboard (πρόοδος ${done}/${total}, επόμενο: ${next?.label ?? "—"})`);
