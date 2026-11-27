// Checkboxes «ολοκληρώθηκε»: γράφουν στο PROGRAM.md μέσω του api/toggle.php (ddev).
const root = document.documentElement.dataset.root ?? "";
const DDEV_URL = "https://rust-learning.ddev.site";

document.addEventListener("change", async (e) => {
  const box = e.target.closest("input[data-lesson]");
  if (!box) return;

  if (location.protocol === "file:") {
    box.checked = !box.checked;
    alert(`Για να τσεκάρεις από τη σελίδα, άνοιξέ την μέσω server:\nσπίτι (ddev): ${DDEV_URL}\nδουλειά (WAMP): http://localhost/rust-learning/\n\n(ή άλλαξε το [ ] σε [x] στο PROGRAM.md και τρέξε npm run site)`);
    return;
  }

  box.disabled = true;
  try {
    const res = await fetch(`${root}api/toggle.php`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ path: box.dataset.lesson, done: box.checked }),
    });
    const data = await res.json();
    if (!data.ok) throw new Error(data.error);
    location.reload();
  } catch (err) {
    box.checked = !box.checked;
    box.disabled = false;
    alert(`Δεν αποθηκεύτηκε: ${err.message}`);
  }
});
