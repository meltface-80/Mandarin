/* ------------------------------------------------------------------ */
/*  Self-update: poll status, show a toast, install on tap            */
/* ------------------------------------------------------------------ */
(function initUpdater() {
  const toast    = document.getElementById("update-toast");
  const textEl   = document.getElementById("update-text");
  const actions  = document.getElementById("update-actions");
  const btnNow   = document.getElementById("update-now");
  const btnLater = document.getElementById("update-later");
  const notesEl  = document.getElementById("update-notes");
  if (!toast || !btnNow || EMBED) return;   // not in the Shelf's frame (embed-flag.js)

  const PHASE = {
    checking:   "Preparing\u2026",
    downloading:"Downloading\u2026",
    extracting: "Unpacking\u2026",
    preparing:  "Fetching the C# server\u2026",
    restarting: "Restarting\u2026"
  };
  const DISMISS_KEY = "rra-update-dismissed";
  let applying = false;
  let pollTimer = null, giveUp = null;
  // What the banner is offering right now.
  let offer = { server: false, sig: "" };

  const dismissedVer = () => { try { return sessionStorage.getItem(DISMISS_KEY) || ""; } catch (e) { return ""; } };
  const setDismissed = (v) => { try { sessionStorage.setItem(DISMISS_KEY, v); } catch (e) { /* storage is optional (private browsing, over quota) */ } };
  const show = (msg) => { textEl.textContent = msg; toast.classList.add("open"); };
  const hide = () => { toast.classList.remove("open"); if (notesEl) notesEl.classList.add("hidden"); };

  function showNotes(notes) {
    if (!notesEl || !notes) { if (notesEl) notesEl.classList.add("hidden"); return; }
    notesEl.textContent = notes;
    notesEl.classList.remove("hidden");
  }

  function showProgress(phase) {
    applying = true;
    window.__musicdUpdating = true;   // the empty-screen notice keeps quiet meanwhile
    actions.classList.add("busy");
    toast.classList.remove("is-error");
    if (notesEl) notesEl.classList.add("hidden");
    show(PHASE[phase] || "Updating\u2026");
  }


  async function check() {
    if (applying) return;
    let s = null;
    try {
      const r = await fetch("/api/update/status", { cache: "no-store" });
      if (r.ok) s = await r.json();
    } catch (e) { /* offline; try again next tick */ }
    if (s) {
      const ph = s.apply && s.apply.phase;
      if (ph === "downloading" || ph === "extracting" || ph === "preparing" || ph === "restarting") {
        showProgress(ph); startPoll(s.latest); return;
      }
    }
    const server = !!(s && s.available && s.latest);
    const sig = server ? "s" + s.latest : "";
    if (server && sig !== dismissedVer()) {
      offer = { server, sig };
      actions.classList.remove("busy"); btnNow.disabled = false;
      toast.classList.remove("is-error");
      show("v" + s.latest + " available (you have v" + s.current + ")");
      showNotes(s.notes);
      btnNow.querySelector("span").textContent = "Update";
    } else {
      hide();
    }
  }

  function startPoll(targetVer) {
    if (pollTimer) clearInterval(pollTimer);
    clearTimeout(giveUp);   // an earlier try's three minutes are not this one's
    let wasDown = false;
    pollTimer = setInterval(async () => {
      try {
        const r = await fetch("/api/update/status", { cache: "no-store" });
        if (!r.ok) throw new Error("bad");
        const s = await r.json();
        // Back on the new version — seen as the version itself, not only as a
        // failed fetch while it restarted (a quick restart can fall between
        // two polls, which left the banner on "Restarting…" for good).
        if ((targetVer && s.current === targetVer) || (wasDown && !s.available)) {
          clearInterval(pollTimer);
          location.reload(); return;
        }
        const ph = s.apply && s.apply.phase;
        if (ph === "error") {
          clearInterval(pollTimer); applying = false;
          actions.classList.remove("busy"); btnNow.disabled = false;
          toast.classList.add("is-error");
          show("Update failed: " + ((s.apply && s.apply.error) || "unknown") + ". Tap Update to retry.");
          return;
        }
        if (PHASE[ph]) show(PHASE[ph]);
      } catch (e) {
        wasDown = true;                 // server is restarting
        show(PHASE.restarting);
      }
    }, 1500);
    giveUp = setTimeout(() => {
      if (pollTimer && applying) {
        clearInterval(pollTimer);
        // Update can be tapped again: before, the page stayed "applying" until it was reloaded.
        applying = false; actions.classList.remove("busy"); btnNow.disabled = false;
        show("Update is taking a while \u2014 if the app doesn't come back on its own, " + (window.__mandarinInstall === "mandarin-os"
          ? "restart the Mandarin OS computer." : "start Mandarin again."));
      }
    }, 180000);
  }

  btnNow.addEventListener("click", async () => {
    if (applying) return;
    if (!offer.server) { hide(); return; }
    btnNow.disabled = true;
    showProgress("checking");
    try {
      const r = await fetch("/api/update/apply", { method: "POST", headers: { "Content-Type": "application/json" }, body: "{}" });
      const s = await r.json().catch(() => null);
      if (!r.ok) {
        applying = false; actions.classList.remove("busy"); btnNow.disabled = false;
        toast.classList.add("is-error");
        show("Couldn't start update: " + ((s && s.error) || ("HTTP " + r.status)));
        return;
      }
      startPoll(s && s.status && s.status.latest);
    } catch (e) {
      startPoll(null);                  // request cut off by restart — keep polling
    }
  });

  btnLater.addEventListener("click", () => {
    if (offer.sig) setDismissed(offer.sig);
    hide();
  });

  // Settings' "Check for updates" flow hands off here after its own check:
  // applying through the banner keeps a single implementation of the
  // download/unpack/restart progress UI (the banner sits behind the Settings
  // sheet, so the caller closes Settings first). Clearing the "Later"
  // dismissal lets the banner's error/retry states show normally afterwards.
  window.__applyUpdateNow = () => {
    setDismissed("");
    offer = { server: true, sig: "" };
    btnNow.click();
  };

  window.__afterStart(check);   // a notice, not the first screen
  setInterval(() => { if (!document.hidden) check(); }, 15 * 60 * 1000);
})();
