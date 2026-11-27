# 🦀 rust-learning

A free, hands-on path from zero Rust to **desktop apps for Windows / macOS / Linux** and **mobile apps for Android and iOS**. 12 weeks, 1 hour a day.

- **Part 1 (weeks 1–5): The language.** Ownership and borrowing, structs/enums, errors, traits and generics, testing, concurrency, async, HTTP and SQLite.
- **Part 2 (weeks 6–8): Desktop.** Native GUI with egui, apps with Tauri 2, installers, auto-updater, cross-platform CI, a look at Slint.
- **Part 3 (weeks 9–12): Android & iOS.** Tauri 2 on mobile, a shared Rust core behind native Kotlin/Swift UIs with UniFFI, Dioxus, and publishing to Google Play and the App Store.

**Stack:** Rust (edition 2024) · cargo · clap · serde · thiserror/anyhow · tokio · reqwest · rusqlite · egui/eframe · Tauri 2 + React/TypeScript · Slint · UniFFI · Jetpack Compose · SwiftUI · Dioxus · GitHub Actions

> 🇬🇷 The lessons are written in **Greek**, with English technical terms where you'll meet them at work. The code, the tooling and this documentation are in English.

Sibling courses: [php-modern](../php-modern/) and [rn-learning](../rn-learning/). Same format, same dashboard.

---

## 📅 The curriculum

| Week | Topic | What you build |
|---|---|---|
| 1 | **Basics:** `rustup`, `cargo`, variables, types, functions, control flow, strings | CLI unit converter |
| 2 | **Ownership:** move/copy/clone, borrowing, slices, structs, enums, `match`, `Option` | Terminal inventory |
| 3 | **Errors, collections, traits, generics:** `Result` and `?`, `Vec`/`HashMap`, modules, crates | CLI "Task tracker" (`clap` + `serde`) |
| 4 | **Quality:** lifetimes, closures/iterators, smart pointers, tests, clippy, `thiserror`/`anyhow` | Tests + CI for the Task tracker |
| 5 | **Concurrency and data:** threads, `Arc<Mutex>`, async/`tokio`, `reqwest`, SQLite, workspaces | `movies-core`: the shared core library |
| 6 | **Native GUI with egui:** immediate mode, layout, persistence, background work | Task tracker GUI |
| 7 | **Tauri 2:** commands, state, events, plugins, capabilities and CSP | "Movies" desktop app (React + Rust) |
| 8 | **Desktop in production:** tray/menus, bundling, signing, updater, CI, Slint | v1.0 installers for 3 OSes |
| 9 | **Tauri on mobile:** targets/NDK/Xcode, Android & iOS setup, mobile UI, mobile plugins | "Movies" on your phone |
| 10 | **Native mobile with UniFFI:** Kotlin + Jetpack Compose, Swift + SwiftUI over the same Rust core | Native Android "Movies" app |
| 11 | **Dioxus:** `rsx!`, signals, router, one codebase for desktop and mobile; choosing a framework | Notes app (desktop + Android) |
| 12 | **Publishing:** icons, binary size, Android signing/AAB, Play Console, TestFlight/App Store, logging & crash reports | Your own app, idea → store 🏁 |

Every week has 5 lessons plus a weekend project (72 in total). Each lesson is **20 minutes of theory** with examples and **40 minutes of exercise**, and ends with a commit. Every week closes with a **quiz** (true/false and multiple choice, with explanations) in `weekXX/QUIZ.md`.

The big idea of parts 2 and 3: **one Rust core (`movies-core`)**, reused by a Tauri desktop app, the same app on Android/iOS, and native Kotlin/Swift apps through UniFFI.

---

## 🚀 Quick start

| I want to… | Open |
|---|---|
| see where I am | **http://localhost/rust-learning/** (WAMP) or **https://rust-learning.ddev.site** (dashboard) |
| mark a day as done | click the checkbox on the dashboard or at the end of a lesson |
| test myself on a week | the «📝 Κουίζ εβδομάδας» link under each week on the dashboard (best score is remembered) |
| look up a term | **`glossary.html`**: searchable glossary |
| run an exercise | `cd week01/day01/exercise` then `cargo run` |

🌙 / ☀️ The button in the bottom-right corner switches between dark and light mode and remembers your choice.

## 🛠️ Setup

**For the course site** (any machine): Git, Node.js and a PHP server (WAMP/XAMPP or [DDEV](https://ddev.com)).

```powershell
git clone https://github.com/npsaltakis/rust-learning.git
cd rust-learning
npm install          # only for rebuilding the HTML pages
```
- **WAMP / XAMPP:** clone into your web root (e.g. `C:\wamp64\www\rust-learning`) and open **http://localhost/rust-learning/**.
- **DDEV:** `ddev start`, then open **https://rust-learning.ddev.site**.
- **No server** (double-click `index.html`): pages open fine, but checkboxes don't save. Change `[ ]` to `[x]` in `PROGRAM.md` and run `npm run site`.

**For the code** (installed step by step in the lessons, on the host, not in a container: GUI and mobile builds need your real OS):

| Needed from | What |
|---|---|
| Week 1 | [rustup](https://rustup.rs) + Visual Studio Build Tools (C++), VS Code + rust-analyzer |
| Week 7 | WebView2 (preinstalled on Windows 11), Node.js |
| Week 9 | Android Studio (SDK, NDK, platform tools), Android Rust targets · iOS: a Mac with Xcode |
| Week 10 | `cargo-ndk`, Android Studio with Kotlin/Compose · iOS: Xcode |
| Week 11 | `dioxus-cli` (`dx`) |
| Week 12 | Google Play developer account · Apple Developer Program (for iOS) |

💡 `.cargo/config.toml` puts every build into one shared `target/` folder at the repo root, so heavy crates (tokio, egui, tauri) compile once for the whole course.

**After editing a lesson:** `npm run site` rebuilds the HTML pages. Ticking a checkbox on the site does this automatically.

## 📂 Structure

```
rust-learning/
├── PROGRAM.md              ← the curriculum with checkboxes (source of truth for progress)
├── GLOSSARY.md             ← the glossary (→ glossary.html)
├── index.html              ← dashboard (generated)
├── week01/
│   ├── day01/
│   │   ├── README.md       ← theory + exercise
│   │   ├── index.html      ← the same lesson for the browser (generated)
│   │   └── exercise/       ← your cargo project (cargo new … --name w01d01)
│   ├── … weekend/
│   └── QUIZ.md
├── week02/ … week12/
├── projects/
│   ├── task-tracker/       ← weeks 3, 4, 6: CLI → tests/CI → workspace with an egui GUI
│   ├── movies/             ← weeks 5, 7–10: workspace (movies-core, movies-desktop, movies-ffi)
│   ├── movies-android/     ← week 10: native Kotlin / Jetpack Compose app
│   ├── movies-ios/         ← week 10: native SwiftUI app (needs a Mac)
│   └── notes-dioxus/       ← week 11: Dioxus app for desktop + Android
├── .cargo/config.toml      ← shared target/ dir
├── api/toggle.php          ← saves checkbox ticks to PROGRAM.md and rebuilds the site
└── tools/                  ← site generator (Markdown → HTML), styles, dark mode
```

## 🔁 Daily routine
```powershell
git pull
# … read the lesson, write the exercise …
git add .
git commit -m "Week 1 – Day 1"
git push
```
**Not committed:** `target/`, `node_modules/`, `.env` (TMDB API key), Android keystores (`*.keystore`, `*.jks`, `keystore.properties`) and updater private keys. Never commit signing keys: if one leaks, it has to be rotated.

## 🤝 Contributing

Found a mistake or something unclear? Open an issue or a pull request. Lesson sources are the `README.md` files inside each `weekXX/dayYY/` folder; run `npm run site` to regenerate the HTML.

## 📚 Further reading

[The Rust Book](https://doc.rust-lang.org/book/) · [Rust by Example](https://doc.rust-lang.org/rust-by-example/) · [Rustlings](https://rustlings.rust-lang.org) · [egui](https://www.egui.rs) · [Tauri 2](https://v2.tauri.app) · [Slint](https://slint.dev) · [UniFFI](https://mozilla.github.io/uniffi-rs/) · [Dioxus](https://dioxuslabs.com/learn/) · [Are we GUI yet?](https://areweguiyet.com)
