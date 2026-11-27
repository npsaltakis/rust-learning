// Κουμπί «Αντιγραφή» σε κάθε code block.
(() => {
  const copyText = async (text) => {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // file:// ή παλιός browser: παλιός τρόπος
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.append(ta);
      ta.select();
      let ok = false;
      try { ok = document.execCommand("copy"); } catch {}
      ta.remove();
      return ok;
    }
  };

  document.addEventListener("DOMContentLoaded", () => {
    document.querySelectorAll("pre > code").forEach((code) => {
      const pre = code.parentElement;
      const wrap = document.createElement("div");
      wrap.className = "code-wrap";
      pre.before(wrap);
      wrap.append(pre);

      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "copy-btn";
      btn.textContent = "Αντιγραφή";
      btn.setAttribute("aria-label", "Αντιγραφή κώδικα");
      btn.addEventListener("click", async () => {
        const ok = await copyText(code.innerText.replace(/\n$/, ""));
        btn.textContent = ok ? "✓ Αντιγράφηκε" : "Αποτυχία";
        btn.classList.toggle("copied", ok);
        clearTimeout(btn._t);
        btn._t = setTimeout(() => {
          btn.textContent = "Αντιγραφή";
          btn.classList.remove("copied");
        }, 1500);
      });
      wrap.append(btn);
    });
  });
})();
