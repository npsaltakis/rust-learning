// Checkboxes «ολοκληρώθηκε»: γράφουν την πρόοδο μέσω του api/toggle.php.
// Στο VPS το API θέλει κλειδί (header X-RN-Key). Τοπικά (WAMP / ddev) όχι.
const root = document.documentElement.dataset.root ?? "";
const PROJECT = document.documentElement.dataset.project || "course"; // κλειδί του course (data-project)
const DDEV_URL = `https://${PROJECT}.ddev.site`;
const KEY_NAME = PROJECT + "/api-key";

const readKey = () => { try { return localStorage.getItem(KEY_NAME) || ""; } catch { return ""; } };
const saveKey = (v) => { try { v ? localStorage.setItem(KEY_NAME, v) : localStorage.removeItem(KEY_NAME); } catch {} };

document.addEventListener("change", async (e) => {
  const box = e.target.closest("input[data-lesson]");
  if (!box) return;

  if (location.protocol === "file:") {
    box.checked = !box.checked;
    alert(`Για να τσεκάρεις από τη σελίδα, άνοιξέ την μέσω server:\nσπίτι (ddev): ${DDEV_URL}\nδουλειά (WAMP): http://localhost/<slug>/`);
    return;
  }

  box.disabled = true;
  try {
    const send = () =>
      fetch(`${root}api/toggle.php`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-RN-Key": readKey() },
        body: JSON.stringify({ path: box.dataset.lesson, done: box.checked }),
      });
    let res = await send();
    // Στο VPS το API θέλει κλειδί: το ζητάμε μία φορά και το θυμόμαστε σε αυτόν τον browser.
    if (res.status === 401) {
      const key = prompt("Κλειδί προόδου (το ζητάμε μόνο μία φορά σε αυτόν τον browser):");
      if (!key) throw new Error("Χρειάζεται κλειδί για να αποθηκευτεί η πρόοδος.");
      saveKey(key.trim());
      res = await send();
      if (res.status === 401) saveKey("");
    }
    const data = await res.json();
    if (!data.ok) throw new Error(data.error);
    window.rnStore?.markDay(); // μετράει στη «Σειρά ημερών»
    location.reload();
  } catch (err) {
    box.checked = !box.checked;
    box.disabled = false;
    alert(`Δεν αποθηκεύτηκε: ${err.message}`);
  }
});
