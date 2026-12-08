/* ------------------------------------------------------------------ */
/*  Settings → Updates: Mandarin OS's row (item 589)                    */
/* ------------------------------------------------------------------ */
// On a Mandarin OS box, Mandarin OS's own update from here, at home or away, as its system page's Check for update
// and Update and restart (GET /api/update/os, POST /api/update/os/check and /apply, Admin/OsUpdates.cs): its version
// and its button, worded as the Bridges' rows (bridge-updates.js): Update available where a newer version was found (a
// tap asks Mandarin OS to download it, write it and start again on it), Updating… and Restarting… while it does, else
// Check for update, which asks Mandarin OS to look and says what it found for a few seconds. Under it, what Mandarin
// OS said: how far its update is, why it failed, or (older than 0.1.19, which can't be asked from here) that it is
// updated once from its system page. While the box starts again nothing answers, and the row stays as it was. The
// Android app's row is its own (SettingsUpdates.kt, core's OsUpdates), worded the same.
(function initOsUpdate() {
  const box = document.getElementById("update-os");
  if (!box || EMBED) return;   // not in the Shelf's frame (embed-flag.js)
  const AVAILABLE = "Update available", UPDATING = "Updating…", RESTARTING = "Restarting…", RETRY = "Try the update again", BY_HAND = "Update by hand once";
  const CHECK = "Check for update", UP_TO_DATE = "Up to date", FAILED = "Check failed";
  const ONCE = "Mandarin OS updates from here from 0.1.19: update it once from its system page at home";
  const UNDER_WAY = ["preparing", "downloading", "checking", "writing", "installing"];
  let held = null;   // a check's answer on the button, for its few seconds: { words, why }
  let shown = null;  // the update as last seen
  let timer = null;

  // How Mandarin OS's update stands ([o], the server's word on it).
  function said(o) {
    if (!o.asks) return BY_HAND;
    if (UNDER_WAY.includes(o.state)) return UPDATING;
    if (o.state === "restarting") return RESTARTING;
    if (o.state === "failed" && o.available) return RETRY;
    if (o.available) return AVAILABLE;
    if (o.error) return FAILED;
    return UP_TO_DATE;
  }
  const words = o => { const w = said(o); return w === UP_TO_DATE || w === FAILED ? CHECK : w; };
  function why(o) {
    const w = said(o);
    if (w === BY_HAND) return ONCE;
    if (w === UPDATING || w === RESTARTING) return o.said ? o.said + (o.progress != null ? " (" + Math.round(o.progress) + "%)" : "") : "";
    if (w === RETRY || w === FAILED) return o.error || "";
    return "";
  }

  function draw(o) {
    shown = o;
    box.textContent = "";
    box.classList.toggle("hidden", !o || !o.os);
    if (!o || !o.os) return;
    const r = document.createElement("div");
    r.className = "settings-row";
    const name = document.createElement("span");
    name.className = "settings-label"; name.setAttribute("data-parity", "settings-system.name");
    name.textContent = "Mandarin OS" + (o.version ? " v" + o.version : "");
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "settings-update-btn"; btn.setAttribute("data-parity", "settings-system.os-update");
    const w = words(o), tap = w === AVAILABLE || w === RETRY;
    btn.textContent = held ? held.words : w;
    btn.classList.toggle("is-update-ready", tap && !held);
    btn.disabled = !!held || !(tap || w === CHECK);
    btn.addEventListener("click", () => tap ? apply() : check());
    r.appendChild(name); r.appendChild(btn);
    box.appendChild(r);
    const says = held ? held.why : why(o);
    if (says) {
      const p = document.createElement("p");
      p.className = "settings-bridge-why"; p.setAttribute("data-parity", "settings-system.os-why");
      p.textContent = says;
      box.appendChild(p);
    }
  }

  async function ask(what) {
    try {
      const res = await fetch("/api/update/os/" + what, { method: "POST", headers: { "Content-Type": "application/json" }, body: "{}" });
      const j = await res.json().catch(() => ({}));
      return { ok: res.ok, error: j.error || (res.ok ? "" : "Mandarin OS couldn't be asked"), os: j.os || null };
    } catch (e) { return { ok: false, error: "Mandarin couldn't be reached", os: null }; }
  }

  // Check for update: Mandarin OS looks (a minute or two at most), then its update, or what it found for a few seconds.
  async function check() {
    held = { words: "Checking…", why: "" };
    draw(shown);
    const a = await ask("check");
    const o = a.os || shown;
    if (a.ok && o && words(o) === AVAILABLE) { held = null; draw(o); return; }
    held = { words: a.ok && o ? said(o) : FAILED, why: a.ok ? (o ? why(o) : "") : a.error };
    draw(o);
    setTimeout(() => { held = null; look(); }, 4000);
  }

  // Update available, tapped: Mandarin OS updates itself and starts again on the new version.
  async function apply() {
    held = { words: UPDATING, why: "" };
    draw(shown);
    const a = await ask("apply");
    if (!a.ok) {
      held = { words: FAILED, why: a.error };
      draw(a.os || shown);
      setTimeout(() => { held = null; look(); }, 4000);
      return;
    }
    held = null;
    soon(1500);
  }

  // The row as the server says it stands; asked again every few seconds while Mandarin OS updates, as long as it is seen.
  async function look() {
    clearTimeout(timer);
    let o;
    try { o = await (await fetch("/api/update/os", { cache: "no-store" })).json(); } catch (e) { o = null; }
    if (o && !held) draw(o);
    const under = shown && shown.os && [UPDATING, RESTARTING].includes(said(shown));
    if (under && seen()) soon(3000);
    return o;
  }
  function seen() { return !document.hidden && box.offsetParent !== null; }
  document.addEventListener("visibilitychange", () => { if (seen()) look(); });
  function soon(ms) { clearTimeout(timer); timer = setTimeout(look, ms); }

  look();
  document.querySelectorAll('.settings-nav-item[data-pane="system"]').forEach(b => b.addEventListener("click", () => look()));
})();
