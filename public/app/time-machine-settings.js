/* ------------------------------------------------------------------ */
/*  Settings → Audio Time Machine (bug list item 611): Home's tiles    */
/*  in their order, each on or off; the years and genres every tile    */
/*  keeps to; each tile's own choices; how many albums know their      */
/*  release day. Kept on the server for every device and in backups    */
/*  (/api/settings/time-machine, TimeMachineRoutes.cs); each change is */
/*  sent as it is made, and Home's tiles drawn again with it.          */
/* ------------------------------------------------------------------ */

const TM_MARKS = [5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 60, 70, 75];
// The page's state as the server last answered ({ settings, genres, days, drift }).
let tmSettings = null;

/** The pane's state from the server, drawn. */
async function loadTmSettings() {
  try {
    const r = await fetch("/api/settings/time-machine", { cache: "no-store" });
    if (!r.ok) return;
    tmSettings = await r.json();
  } catch (e) { return; }   // what is drawn stays
  paintTmSettings();
}

/** [change] sent; the answer drawn, and Home's tiles read again. A refusal is said, and the server's state drawn back. */
async function saveTmSettings(change) {
  try {
    const r = await fetch("/api/settings/time-machine", {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(change)
    });
    const j = await r.json().catch(() => ({}));
    if (!r.ok || j.error) throw new Error(j.error || "Couldn't save");
    tmSettings = j;
    paintTmSettings();
    if (window.__loadTimeMachine) window.__loadTimeMachine();
  } catch (e) {
    settingsToast(e.message, "error");
    loadTmSettings();
  }
}

/** A select's years, newest first, with [any] ("Any") first where given. */
function fillTmYears(sel, value, any) {
  const now = new Date().getFullYear();
  const want = (any ? [["", any]] : []).concat(Array.from({ length: now - 1899 }, (_, i) => [String(now - i), String(now - i)]));
  if (sel.options.length !== want.length) {
    sel.textContent = "";
    for (const [v, t] of want) { const o = document.createElement("option"); o.value = v; o.textContent = t; sel.appendChild(o); }
  }
  sel.value = value == null ? "" : String(value);
}

/** A chip of the pane's: [on] its state, [label] what it is called aloud in that state. */
function tmChip(text, cls, key, label, onTap) {
  const c = document.createElement("button");
  c.type = "button";
  c.className = "lib-chip" + (cls ? " " + cls : "");
  c.dataset.parity = key;
  c.textContent = text;
  c.setAttribute("aria-label", label);
  c.addEventListener("click", onTap);
  return c;
}

function paintTmSettings() {
  const st = tmSettings && tmSettings.settings;
  if (!st) return;
  paintTmTileList(st.tiles || []);
  const from = document.getElementById("tm-from"), to = document.getElementById("tm-to"), driftFrom = document.getElementById("tm-drift-from");
  if (from) fillTmYears(from, st.from, "Any");
  if (to) fillTmYears(to, st.to, "Any");
  if (driftFrom) fillTmYears(driftFrom, st.driftFrom, null);
  const step = document.getElementById("tm-drift-step");
  if (step) step.value = st.driftStep;
  for (const [id, on] of [["tm-services", st.services], ["tm-widen", st.widen]]) { const el = document.getElementById(id); if (el) el.checked = !!on; }
  const now = document.getElementById("tm-drift-now");
  if (now) now.textContent = "Now at " + ((tmSettings.drift && tmSettings.drift.line) || "");
  const days = document.getElementById("tm-days");
  if (days && tmSettings.days) {
    const d = tmSettings.days;
    days.textContent = Number(d.known).toLocaleString() + " of " + Number(d.total).toLocaleString() + " albums know their release day";
  }
  // The genres, the library's most first, each crossed out where it is left out; the ones left out the library hasn't, too.
  const genres = document.getElementById("tm-genres");
  if (genres) {
    const out = (st.leaveOut || []).map(g => String(g).toLowerCase());
    const names = (tmSettings.genres || []).map(g => g.name);
    for (const g of st.leaveOut || []) if (!names.some(n => n.toLowerCase() === g.toLowerCase())) names.push(g);
    genres.textContent = "";
    for (const g of names) {
      const left = out.includes(g.toLowerCase());
      genres.appendChild(tmChip(g, left ? "is-not" : "", "settings-timemachine.genre", (left ? "Let in " : "Leave out ") + g, () => {
        const next = left ? st.leaveOut.filter(x => x.toLowerCase() !== g.toLowerCase()) : (st.leaveOut || []).concat([g]);
        saveTmSettings({ leaveOut: next });
      }));
    }
  }
  const marks = document.getElementById("tm-marks");
  if (marks) {
    marks.textContent = "";
    for (const age of TM_MARKS) {
      const on = (st.marks || []).includes(age);
      marks.appendChild(tmChip(String(age), on ? "is-on" : "", "settings-timemachine.mark", (on ? "Don't mark " : "Mark ") + age + " years", () => {
        const next = on ? st.marks.filter(m => m !== age) : (st.marks || []).concat([age]);
        if (!next.length) { settingsToast("Turning needs one birthday at least", "error"); return; }
        saveTmSettings({ marks: next });
      }));
    }
  }
}

/** The tiles, a row each: the handle that drags it, its name, its switch (Home Screen's rows' look, settings-home.js). */
function paintTmTileList(tiles) {
  const list = document.getElementById("tm-tiles-list");
  if (!list) return;
  list.textContent = "";
  for (const t of tiles) {
    const name = TM_NAMES[t.id] || t.id;
    const li = document.createElement("li");
    li.className = "home-row-item";
    li.dataset.row = t.id;
    const grip = document.createElement("span");
    grip.className = "home-row-grip";
    grip.dataset.parity = "settings-timemachine.tile-grip";
    grip.setAttribute("aria-label", "Move " + name);
    grip.textContent = "⠿";
    const label = document.createElement("span");
    label.className = "home-row-name";
    label.dataset.parity = "settings-timemachine.tile-name";
    label.textContent = name;
    const sw = document.createElement("label");
    sw.className = "switch";
    sw.dataset.parity = "settings-timemachine.tile-on";
    const cb = document.createElement("input");
    cb.type = "checkbox";
    cb.checked = t.on !== false;
    cb.setAttribute("aria-label", name + " tile");
    cb.addEventListener("change", () => saveTmSettings({ tiles: tiles.map(x => ({ id: x.id, on: x.id === t.id ? cb.checked : x.on !== false })) }));
    const track = document.createElement("span");
    track.className = "switch-track";
    const thumb = document.createElement("span");
    thumb.className = "switch-thumb";
    track.appendChild(thumb);
    sw.append(cb, track);
    li.append(grip, label, sw);
    dragTmTile(list, li, grip, tiles);
    list.appendChild(li);
  }
}

// Hold the handle, then drag: the rows either side move past the one held (never the held row itself, which would
// lose the pointer, as Home Screen's list learned), and the order the list is left in is sent.
function dragTmTile(list, li, grip, tiles) {
  let dragging = false;
  grip.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    dragging = true;
    li.classList.add("is-dragging");
    try { grip.setPointerCapture(e.pointerId); } catch (err) { /* moves still arrive while over the grip */ }
  });
  const mid = el => { const r = el.getBoundingClientRect(); return r.top + r.height / 2; };
  grip.addEventListener("pointermove", (e) => {
    if (!dragging) return;
    let prev = li.previousElementSibling, next = li.nextElementSibling;
    while (prev && e.clientY < mid(prev)) { list.insertBefore(prev, li.nextSibling); prev = li.previousElementSibling; }
    while (next && e.clientY > mid(next)) { list.insertBefore(next, li); next = li.nextElementSibling; }
  });
  const end = () => {
    if (!dragging) return;
    dragging = false;
    li.classList.remove("is-dragging");
    const order = [...list.children].map(x => x.dataset.row);
    if (order.join() === tiles.map(t => t.id).join()) return;
    saveTmSettings({ tiles: order.map(id => ({ id, on: (tiles.find(t => t.id === id) || {}).on !== false })) });
  };
  grip.addEventListener("pointerup", end);
  grip.addEventListener("pointercancel", end);
  grip.addEventListener("lostpointercapture", end);
}

(function initTmSettings() {
  const nav = document.querySelector('.settings-nav-item[data-pane="timemachine"]');
  if (nav) nav.addEventListener("click", loadTmSettings);
  const on = (id, ev, fn) => { const el = document.getElementById(id); if (el) el.addEventListener(ev, () => fn(el)); };
  const year = v => (v === "" ? null : Number(v));
  on("tm-from", "change", el => saveTmSettings({ from: year(el.value) }));
  on("tm-to", "change", el => saveTmSettings({ to: year(el.value) }));
  on("tm-services", "change", el => saveTmSettings({ services: el.checked }));
  on("tm-widen", "change", el => saveTmSettings({ widen: el.checked }));
  on("tm-drift-from", "change", el => saveTmSettings({ driftFrom: Number(el.value) }));
  on("tm-drift-step", "change", el => saveTmSettings({ driftStep: el.value }));
  on("tm-drift-restart", "click", () => saveTmSettings({ restart: true }));
  on("tm-look-up", "click", async (el) => {
    el.disabled = true;
    try {
      const r = await fetch("/api/time-machine/look-up", { method: "POST" });
      settingsToast(r.ok ? "Looking up release days on MusicBrainz" : "Couldn't start the look-up", r.ok ? undefined : "error");
    } catch (e) { settingsToast("Couldn't start the look-up", "error"); }
    finally { setTimeout(() => { el.disabled = false; loadTmSettings(); }, 4000); }
  });
})();
