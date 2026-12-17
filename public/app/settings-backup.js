/* ------------------------------------------------------------------ */
/*  Backup & restore (v0.6.14; one whole backup since item 553):       */
/*  Settings → Backup & restore. Every backup is the whole of Mandarin  */
/*  (settings, players, collection, the Qobuz and Tidal sign-ins and   */
/*  their library switches, the whole database), kept on the server:  */
/*  each day at a time set, off until switched on, into a folder        */
/*  chosen (the last 7 kept), or now. A restore puts back all a backup */
/*  holds, then the server restarts and the page reloads; this         */
/*  device's screen settings, saved with Back up now, come back here.  */
/* ------------------------------------------------------------------ */
(() => {
  const pane = document.querySelector('.settings-pane[data-pane="backup"]');
  if (!pane) return;
  const listEl   = document.getElementById("backup-list");
  const noteEl   = document.getElementById("backup-note");
  const toServer = document.getElementById("backup-to-server");
  const autoEl   = document.getElementById("backup-auto");
  const whenEl   = document.getElementById("backup-when");
  const atEl     = document.getElementById("backup-at");
  const dirEl    = document.getElementById("backup-dir");
  const ask = (q) => window.__confirmDialog ? window.__confirmDialog(q) : Promise.resolve(confirm(q));
  const toast = (m, kind) => { if (window.__showToast) window.__showToast(m, kind); };
  // This device's screen settings: what a person sets, never caches.
  const PAGE_KEYS = ["rra-ui-text", "rra-ui-title", "rra-ui-menu", "rra-ui-cols", "rra-ui-tile", "rra-ui-greeting", "rra-ui-random", "rra-zone", "rra-library-view",
    "rra-album-view", "rra-filter"];
  let info = null;
  const SEALED = "Its passphrase (it was sealed with one)";
  const fmtBytes = n => n >= 1e9 ? (n / 1e9).toFixed(1) + " GB" : n >= 1e6 ? Math.round(n / 1e6) + " MB" : Math.max(1, Math.round(n / 1e3)) + " KB";
  const fmtDate = t => new Date(t).toLocaleString([], { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
  const fmtWhen = t => new Date(t).toLocaleString([], { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
  const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  function pageSettings() {
    const out = {};
    for (const k of PAGE_KEYS) { try { const v = localStorage.getItem(k); if (v !== null) out[k] = v; } catch (e) { /* none */ } }
    return out;
  }
  function applyPage(page) {
    if (!page || typeof page !== "object") return;
    for (const k of PAGE_KEYS) {
      try { if (Object.prototype.hasOwnProperty.call(page, k)) localStorage.setItem(k, String(page[k])); else localStorage.removeItem(k); } catch (e) { /* storage refused */ }
    }
  }
  window.__backupPageSettings = pageSettings;
  window.__backupApplyPage = applyPage;

  /* The schedule as the server has it: the switch, and while it is on, its time and folder. */
  function drawSchedule(s) {
    if (!s) return;
    autoEl.checked = !!s.on;
    whenEl.classList.toggle("hidden", !s.on);
    if (document.activeElement !== atEl) atEl.value = s.at || "03:00";
    if (document.activeElement !== dirEl) dirEl.value = s.dir || "";
    dirEl.title = s.folder || "";
  }

  async function load() {
    try {
      const r = await fetch("/api/backup", { cache: "no-store" });
      if (!r.ok) return;
      info = await r.json();
    } catch (e) { return; }
    drawSchedule(info.schedule);
    renderList();
  }
  document.querySelectorAll('.settings-nav-item[data-pane="backup"]').forEach(b => b.addEventListener("click", load));

  /* A change to the schedule kept: the server's answer drawn, or what is wrong with it said. */
  async function saveSchedule(change) {
    try {
      const r = await fetch("/api/backup/schedule", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(change) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(j.error || "Couldn't keep that");
      if (info) info.schedule = j.schedule;
      drawSchedule(j.schedule);
      noteEl.textContent = j.schedule.on ? "Backs up every day at " + j.schedule.at + ", into " + j.schedule.folder + "." : "";
    } catch (err) { toast(err.message, "error"); if (info) drawSchedule(info.schedule); }
  }
  autoEl.addEventListener("change", () => saveSchedule({ on: autoEl.checked }));
  atEl.addEventListener("change", () => { if (atEl.value) saveSchedule({ at: atEl.value }); });
  dirEl.addEventListener("change", () => saveSchedule({ dir: dirEl.value.trim() }));

  /* One list, newest first: the backups, and the copies of the database kept before a restore (backup-copies.js). */
  function renderList() {
    const items = ((info && info.backups) || []).map(b => Object.assign({ where: "server" }, b)).concat(backupCopies(info))
      .sort((a, b) => (b.created || 0) - (a.created || 0));
    if (!items.length) { listEl.innerHTML = '<div class="settings-note" data-parity="settings-backup.empty">No backups yet.</div>'; return; }
    listEl.innerHTML = items.map(b => {
      if (b.where === "copy") return backupCopyItem(b, { esc, date: fmtDate, when: fmtWhen, bytes: fmtBytes });
      const title = b.kind === "auto" ? "Before restore" : b.kind === "scheduled" ? "Daily backup" : "Backup";
      const meta = [fmtDate(b.created), "v" + (b.version || "?"), fmtBytes(b.bytes || 0)].concat(b.sealed ? ["sealed"] : []);
      if (b.kind === "manual" && b.label) meta.push("from " + b.label);
      return '<div class="backup-item" data-where="server" data-id="' + esc(b.id) + '">' +
        '<div class="backup-item-head"><b data-parity="settings-backup.item-title">' + esc(title) + '</b><span data-parity="settings-backup.item-meta">' + esc(meta.filter(Boolean).join(" · ")) + '</span></div>' +
        '<div class="backup-item-actions">' +
          '<button data-parity="settings-backup.restore" class="settings-update-btn" type="button" data-act="restore">Restore…</button>' +
          '<button data-parity="settings-backup.download" class="settings-update-btn" type="button" data-act="download">Download</button>' +
          '<button data-parity="settings-backup.delete" class="settings-update-btn" type="button" data-act="delete">Delete</button>' +
        '</div>' +
        '<div class="backup-restore hidden"></div>' +
      '</div>';
    }).join("");
  }

  async function finishRestore(j) {
    if (!j || !j.ok) { toast((j && j.error) || "Restore failed", "error"); return; }
    if (j.page) applyPage(j.page);
    if (j.restarting && window.__serverAwayScreen) window.__serverAwayScreen("Restoring…", backupRestartingNote(j, ""), 1000);
    else setTimeout(() => location.reload(), 300);
  }

  /* Restore: all it holds, asked first; a sealed one (made before item 553) with its passphrase. */
  async function restore(b, panel) {
    if (b.sealed && panel.dataset.open !== "restore") {
      panel.classList.remove("hidden"); panel.dataset.open = "restore";
      panel.innerHTML = '<input type="password" data-parity="settings-backup.restore-pass" aria-label="Passphrase" class="settings-token-input backup-pass-in" autocomplete="off" placeholder="' + esc(SEALED) + '">' +
        '<button data-parity="settings-backup.go" class="settings-update-btn" type="button" data-act="go">Restore now</button>';
      return;
    }
    if (!(await ask("Restore the backup of " + fmtDate(b.created) + "? Everything it holds comes back for every device, and Mandarin restarts. A backup of how things are now is kept first."))) return;
    const pass = b.sealed ? panel.querySelector(".backup-pass-in").value : "";
    try {
      const r = await fetch("/api/backup/restore/" + encodeURIComponent(b.id), { method: "POST",
        headers: { "Content-Type": "application/json" }, body: JSON.stringify({ passphrase: pass || undefined }) });
      finishRestore(await r.json());
    } catch (err) { toast("Couldn't reach the server", "error"); }
  }

  /* Download (item 642): the password asked for first where there is one, in the card's panel; then the browser saves it. */
  async function download(b, panel) {
    if (await window.__passwordAsked()) {
      if (panel.dataset.open === "download") { panel.classList.add("hidden"); panel.innerHTML = ""; delete panel.dataset.open; return; }
      panel.classList.remove("hidden"); panel.dataset.open = "download";
      panel.innerHTML = '<input type="password" data-parity="settings-backup.download-pass" aria-label="Your password" class="settings-token-input backup-again-in" autocomplete="current-password" placeholder="Your password">' +
        '<button data-parity="settings-backup.download-go" class="settings-update-btn" type="button" data-act="download-go">Download now</button>';
      panel.querySelector("input").focus();
      return;
    }
    save(b);
  }
  async function downloadNow(b, panel, btn) {
    btn.disabled = true;
    try { await window.__passwordAgain(panel.querySelector(".backup-again-in").value); }
    catch (err) { toast(err.message, "error"); return; }
    finally { btn.disabled = false; }
    panel.classList.add("hidden"); panel.innerHTML = ""; delete panel.dataset.open;
    save(b);
  }
  function save(b) {
    const a = document.createElement("a");
    a.href = "/api/backup/download/" + encodeURIComponent(b.id); a.download = "";
    document.body.appendChild(a); a.click(); a.remove();
  }

  listEl.addEventListener("click", async (e) => {
    const btn = e.target.closest("button[data-act]");
    if (!btn) return;
    const item = btn.closest(".backup-item");
    const id = item && item.dataset.id;
    const b = ((info && info.backups) || []).map(x => Object.assign({ where: "server" }, x)).concat(backupCopies(info)).find(x => x.id === id);
    if (!b) return;
    if (btn.dataset.act === "delete") {
      if (!(await ask(b.where === "copy" ? backupCopyDeleteQuestion(b, fmtDate) : "Delete the backup of " + fmtDate(b.created) + "?"))) return;
      await fetch("/api/backup/" + encodeURIComponent(id), { method: "DELETE" }).catch(() => {});
      load();
      return;
    }
    if (btn.dataset.act === "download") { download(b, item.querySelector(".backup-restore")); return; }
    if (btn.dataset.act === "download-go") { downloadNow(b, item.querySelector(".backup-restore"), btn); return; }
    if (btn.dataset.act === "restore" || btn.dataset.act === "go") {
      if (b.where === "copy") {
        if (!(await ask(backupCopyRestoreQuestion(b, fmtDate)))) return;
        try { finishRestore(await (await fetch("/api/backup/restore/" + encodeURIComponent(id), { method: "POST", headers: { "Content-Type": "application/json" }, body: "{}" })).json()); }
        catch (err) { toast("Couldn't reach the server", "error"); }
        return;
      }
      restore(b, item.querySelector(".backup-restore"));
    }
  });

  toServer.addEventListener("click", async () => {
    toServer.disabled = true;
    noteEl.textContent = "Backing up…";
    try {
      const r = await fetch("/api/backup/save", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ page: pageSettings() }) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(j.error || "Backup failed");
      noteEl.textContent = "Backed up: " + fmtBytes(j.backup.bytes) + ", " + fmtDate(j.backup.created) + ".";
      load();
    } catch (err) { noteEl.textContent = ""; toast(err.message, "error"); }
    finally { toServer.disabled = false; }
  });
})();
