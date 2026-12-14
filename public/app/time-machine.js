/* ------------------------------------------------------------------ */
/*  Audio Time Machine on Home (bug list item 611): the strip under    */
/*  the greeting is two rows of three small tiles, Album of the day at */
/*  its right edge (home-render.js renderHomeToday). Random Album is   */
/*  the first tile, as it always was (play-unheard.js, its switch in   */
/*  Settings → Home Screen); after it the owner's Time Machine tiles   */
/*  in their order (Settings → Audio Time Machine): On This Day,       */
/*  Turning, Time Drift, A Year Ago, Spin a Year. On This Day's tap    */
/*  offers an album as Random Album's is, with why it was chosen; the  */
/*  others' (item 621) play at once and play on by their rule until    */
/*  the room is stopped or something else is played (TimeMachineRun). */
/* ------------------------------------------------------------------ */

// Each tile's drawing, a 24-unit square stroked in brass (the app draws the same paths: res/drawable/tm_*.xml).
const TM_ICONS = {
  otd: '<rect x="3.5" y="5" width="17" height="15.5" rx="2.5"/><path d="M3.5 9.5h17M8 3v4M16 3v4"/><path d="M10 15l1.6 1.6L15 13"/>',
  turning: '<path d="M4.5 20.5h15M5.5 20.5v-6.5h13v6.5"/><path d="M5.5 16.5c2 1.3 3.5 1.3 5 0s3-1.3 4.5 0 3 1.3 3.5 0"/><path d="M9 14v-3M15 14v-3"/><path d="M9 8.2c-.9-1 0-2.2 0-3.2 1 1 1.3 2.2 0 3.2zM15 8.2c-.9-1 0-2.2 0-3.2 1 1 1.3 2.2 0 3.2z"/>',
  drift: '<path d="M2.5 16c3.2 0 3.2-8 6.4-8s3.2 8 6.4 8c1.9 0 2.8-2.9 3.6-5.3"/><path d="M16.5 10.2l2.4.5.6-2.4"/>',
  ago: '<path d="M4 12a8 8 0 1 0 2.4-5.7"/><path d="M4 4v4h4"/><path d="M12 8v4.2l2.8 1.8"/>',
  spin: '<rect x="3.5" y="3.5" width="17" height="17" rx="4"/><circle cx="8.5" cy="8.5" r="1.2"/><circle cx="12" cy="12" r="1.2"/><circle cx="15.5" cy="15.5" r="1.2"/>'
};
const TM_NAMES = { otd: "On This Day", turning: "Turning", drift: "Time Drift", ago: "A Year Ago", spin: "Spin a Year" };
const TM_COUNTED = ["otd", "turning", "ago"];
// The tiles whose tap plays on (item 621); On This Day's offers one album.
const TM_PLAYS_ON = ["spin", "drift", "ago", "turning"];
// The server's last answer ({ tiles: [{ id, on, count, label, line }] }), or Home's kept copy until it comes.
let tmState = null;

/** A tile's name as Home shows it: the server's ("Turning 40"), or its own. @param {{ id: string, label?: string }} t */
function tmName(t) { return (t && t.label) || TM_NAMES[t.id] || t.id; }

/** An SVG of [paths] in the tiles' brass stroke. @param {string} paths */
function tmSvg(paths) {
  return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">' + paths + "</svg>";
}

/** A tile of the strip: its drawing, its name, and how many it has to choose from today. */
function buildTmTile(t) {
  const btn = document.createElement("button");
  btn.type = "button";
  btn.className = "tm-tile";
  btn.dataset.tile = t.id;
  btn.dataset.parity = "home.tm-tile";
  btn.setAttribute("aria-label", tmName(t));
  const icon = document.createElement("span");
  icon.className = "tm-icon";
  icon.dataset.parity = "home.tm-icon";
  icon.setAttribute("aria-hidden", "true");
  icon.innerHTML = tmSvg(TM_ICONS[t.id] || "");
  const name = document.createElement("span");
  name.className = "tm-name";
  name.dataset.parity = "home.tm-name";
  name.textContent = tmName(t);
  btn.append(icon, name);
  if (TM_COUNTED.includes(t.id) && t.count > 0) {
    const n = document.createElement("span");
    n.className = "tm-count";
    n.dataset.parity = "home.tm-count";
    n.textContent = String(t.count);
    btn.appendChild(n);
  }
  btn.addEventListener("click", () => (TM_PLAYS_ON.includes(t.id) ? playTimeMachine : pickTimeMachine)(t.id, btn));
  return btn;
}

/** Random Album, the strip's first tile: the disc turning in its sleeve, its name under it (play-unheard.js spins it). */
function buildUnheardTile() {
  const btn = document.createElement("button");
  btn.type = "button";
  btn.className = "tm-tile home-unheard-tile";
  btn.id = "home-unheard-tile";
  btn.setAttribute("aria-label", "Random Album");
  btn.dataset.parity = "home.random-album";   // the screens contract's (docs/specs/screens.json)
  const glyph = document.createElement("span");
  // A disc turning on its own centre (v0.6.0).
  glyph.className = "tm-icon unheard-disc";
  glyph.setAttribute("aria-hidden", "true");
  glyph.innerHTML = tmSvg('<circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="3.2"/><circle cx="12" cy="12" r="0.9" fill="currentColor" stroke="none"/>' +
    '<path d="M6.6 8.4A6.6 6.6 0 0 1 9.4 5.9"/><path d="M17.4 15.6A6.6 6.6 0 0 1 14.6 18.1"/>');
  const name = document.createElement("span");
  name.className = "tm-name";
  name.textContent = "Random Album";
  btn.append(glyph, name);
  // One implementation, two triggers: the request, the zone check and the spin all live in playUnheard.
  btn.addEventListener("click", () => { if (window.__playUnheard) window.__playUnheard(btn); });
  return btn;
}

/** The tiles drawn into [box]: Random Album kept as it is (its disc mid-turn), the Time Machine's after it. @param {HTMLElement} box */
function renderTmTiles(box) {
  const unheard = box.querySelector("#home-unheard-tile") || buildUnheardTile();
  const tiles = ((tmState || readHomeCache() && readHomeCache().timeMachine || {}).tiles || []).filter(t => t && t.on && TM_NAMES[t.id]);
  box.textContent = "";
  box.appendChild(unheard);
  for (const t of tiles) box.appendChild(buildTmTile(t));
  box.classList.toggle("tm-none", !tiles.length);
}

/** The tiles as the server says now (their counts turn over with the day), kept with Home's copy. */
async function loadTimeMachine() {
  try {
    const r = await fetch("/api/time-machine", { cache: "no-store" });
    if (!r.ok) return;   // a server from before item 610, or the library being read: what is drawn stays
    tmState = await r.json();
    saveHomeCache({ timeMachine: tmState });
  } catch (e) { return; }   // offline: the kept copy stays
  const box = document.getElementById("tm-tiles");
  if (box) renderTmTiles(box);
}

/** A tile tapped: the album its rule chooses, offered as Random Album's is (Play now, Play next, Queue), with why. */
async function pickTimeMachine(id, btn) {
  const zoneSel = document.getElementById("zone-select");
  if (!zoneSel || !zoneSel.value) { if (window.__showToast) window.__showToast("Select a zone first"); return; }
  if (btn.classList.contains("is-busy")) return;
  btn.classList.add("is-busy");
  try {
    const r = await fetch("/api/time-machine/pick?tile=" + encodeURIComponent(id), { cache: "no-store" });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(j.error || "Could not choose an album");
    if (!j.album) { if (window.__showToast) window.__showToast(j.said || "Nothing to choose from"); return; }
    if (window.__showPick) window.__showPick(j.album, j.line || "");
  } catch (e) {
    if (window.__showToast) window.__showToast(e.message || "Request failed", "error");
  } finally {
    btn.classList.remove("is-busy");
  }
}
/**
 * A tile that plays on tapped (item 621): its album now in the zone, and more by its rule each time the queue nears its
 * end, until the room is stopped or something else is played; Spin a Year tapped again spins another year.
 * @param {string} id @param {HTMLElement} btn
 */
async function playTimeMachine(id, btn) {
  const zoneSel = document.getElementById("zone-select");
  if (!zoneSel || !zoneSel.value) { if (window.__showToast) window.__showToast("Select a zone first"); return; }
  if (btn.classList.contains("is-busy")) return;
  btn.classList.add("is-busy");
  try {
    const r = await fetch("/api/time-machine/play", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ tile: id, zone_or_output_id: zoneSel.value })
    });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(j.error || "Could not play");
    if (!j.album) { if (window.__showToast) window.__showToast(j.said || "Nothing to play"); return; }
    if (window.__showToast) window.__showToast((j.line || TM_NAMES[id]) + " · " + j.album.title);
  } catch (e) {
    if (window.__showToast) window.__showToast(e.message || "Request failed", "error");
  } finally {
    btn.classList.remove("is-busy");
  }
}
window.__loadTimeMachine = loadTimeMachine;
window.__renderTmTiles = renderTmTiles;
