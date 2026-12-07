// @ts-check
/*
 * Home's Qobuz and Tidal sections (item 568, owner: "Qobuz section - add to home screen (same for Tidal). Long press on
 * one of the section pills shows a popup asking to add to home screen as a carousel like all others, just like I added
 * to Mallard"; Mallard's home-apps.js, its items 270 to 274). The Android app's is the same (core HomeServices.kt,
 * HomeServices.kt and HomeAddPop.kt).
 *  - In a service's browser, holding one of its section pills (New Releases, Best Sellers…, Tidal's own lists) opens a
 *    popover in the zone picker's look, ABOVE the pill (under it only where there is no room above): the pill's name,
 *    and one boxed Add to Home. POST /api/home/services/add puts the section's row ("svc:<service>:<tab>") at the top
 *    of the owner's rows, switched on; the server keeps it, so every device has it and a backup carries it.
 *  - On Home the section is a carousel like the others, under the pill's name: its first albums (forty), each opening
 *    its album's page as the browser's tiles do; its title opens the browser on that section, the whole list.
 *  - Settings → Home Screen lists it ("Best Sellers · Qobuz", so two New Releases are told apart), moved and switched
 *    as the rest; switched off, the server forgets it until it is added again.
 * Home's layout (home-layout.js applyHomeLayout) asks [sync] for the sections' rows before it lays Home out, and each
 * visit (home-render.js refreshHomeRows) [refresh]es them; Settings → Home Screen asks their [titles].
 */
(() => {
  "use strict";
  /** @type {any} */ const w = typeof window === "undefined" ? {} : window;

  /** The start of a section's row id. */
  const PREFIX = "svc:";
  /** A carousel's albums (Mallard's forty). */
  const ROW = 40;
  /** A carousel is read again past ten minutes, as Mallard's (the services' lists change through the day, not the minute). */
  const FRESH_MS = 10 * 60 * 1000;
  /** How long a pill is held to offer Add to Home (an album tile's long press). */
  const HOLD_MS = 500;
  /** What Add to Home says. */
  const ADD = "Add to Home";
  /** @type {Record<string, { name: string, api: string, notConnected: string }>} */
  const SERVICES = {
    qobuz: { name: "Qobuz", api: "/api/qobuz", notConnected: "Connect your Qobuz account in Settings to browse Qobuz." },
    tidal: { name: "Tidal", api: "/api/tidal", notConnected: "Sign in to Tidal in Settings → Services to browse Tidal." }
  };

  /**
   * A section's row as the layout keeps it.
   * @typedef {{ id: string, on?: boolean, service?: string, tab?: string, title?: string }} Row
   */

  /** Whether row [id] is a section's. @param {unknown} id */
  const isSection = (id) => typeof id === "string" && id.startsWith(PREFIX);
  /** The row's section, whole, or null. @param {Row} r @returns {{ id: string, service: string, tab: string, title: string } | null} */
  const sectionOf = (r) => (r && isSection(r.id) && r.service && SERVICES[r.service] && r.tab && r.title
    ? { id: r.id, service: r.service, tab: r.tab, title: r.title } : null);
  /** What Add to Home says once asked (core HomeServices.added). @param {string} title @param {boolean} was */
  const added = (title, was) => (was ? "“" + title + "” is on Home already" : "“" + title + "” added to Home");
  /** A section's name in Settings → Home Screen (core HomeServices.listed). @param {string} title @param {string} service */
  const listed = (title, service) => title + " · " + (SERVICES[service] ? SERVICES[service].name : service);
  /** Each section's name in Settings → Home Screen, by its row's id. @param {Row[]} rows @returns {Record<string, string>} */
  function titles(rows) {
    /** @type {Record<string, string>} */ const out = {};
    for (const r of rows || []) { const s = sectionOf(r); if (s) out[s.id] = listed(s.title, s.service); }
    return out;
  }
  /** The address a section's albums are read from, the browser's own (core HomeServices.path). @param {string} service @param {string} tab */
  const pathOf = (service, tab) => SERVICES[service].api + (tab === "new-releases" ? "/new-releases?days=30" : "/featured?type=" + encodeURIComponent(tab));
  if (typeof document === "undefined" || !document.body) return;

  const home = document.getElementById("home-sections");
  const toast = (/** @type {string} */ m, /** @type {string} */ k = "") => { if (w.__showToast) w.__showToast(m, k || undefined); };

  // ---- Home's rows: a section each --------------------------------------------------------------------------------
  /** Each section shown: its row, when its albums were read, and what they were (drawn again only when they change). */
  /** @type {Map<string, { sec: { id: string, service: string, tab: string, title: string }, at: number, drawn: string, el: HTMLElement }>} */
  const shown = new Map();

  /** The section's row on Home, made once. @param {{ id: string, service: string, tab: string, title: string }} sec */
  function make(sec) {
    const el = document.createElement("div");
    el.className = "home-section home-section-service";
    el.dataset.row = sec.id;
    const h = document.createElement("h2");
    h.className = "home-section-title home-section-link";
    h.setAttribute("role", "button");
    h.tabIndex = 0;
    h.dataset.parity = "home.service-title";
    const all = () => { const b = w.__serviceBrowsers && w.__serviceBrowsers[sec.service]; if (b && b.openTab) b.openTab(sec.tab); };
    h.addEventListener("click", all);
    h.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); all(); } });
    const box = document.createElement("div");
    box.className = "home-carousel";
    el.append(h, box);
    if (home) home.appendChild(el);   // applyHomeLayout puts it in its place
    return el;
  }

  /** Home's layout as it now is: a row for each section in it, none for one gone; the stale ones read. @param {Row[]} layout */
  function sync(layout) {
    if (!home) return;
    const want = new Map();
    for (const r of layout || []) { const s = sectionOf(r); if (s) want.set(s.id, s); }
    for (const [id, k] of shown) if (!want.has(id)) { k.el.remove(); shown.delete(id); }
    for (const s of want.values()) {
      const k = shown.get(s.id);
      if (k) { k.sec = s; continue; }
      shown.set(s.id, { sec: s, at: 0, drawn: "", el: make(s) });
    }
    for (const k of shown.values()) {
      const h = k.el.querySelector("h2");
      if (h) h.textContent = k.sec.title;
    }
    refresh();
  }
  /** Each section read again where it is stale (a visit to Home, the layout changed). */
  function refresh() { for (const k of shown.values()) if (Date.now() - k.at > FRESH_MS) load(k); }

  /** One line where a row has no albums (home-render.js emptyRow). @param {HTMLElement} box @param {string} text */
  function note(box, text) {
    box.textContent = "";
    const d = document.createElement("div");
    d.className = "home-carousel-empty";
    d.dataset.parity = "home.row-empty";
    d.textContent = text;
    box.appendChild(d);
  }

  /** A service's album as one of Home's tiles: the browser's own tile (its tap opens the album's page), keyed as Home's.
   *  @param {string} service @param {any} a @returns {HTMLElement|null} */
  function tile(service, a) {
    const b = w.__serviceBrowsers && w.__serviceBrowsers[service];
    if (!b || !b.tile) return null;
    /** @type {HTMLElement} */ const t = b.tile(a);
    const fav = t.querySelector(".qobuz-tile-fav");
    if (fav) fav.remove();   // Home's tiles carry no favourite; the album's page has it
    t.classList.add("home-service-tile");
    t.dataset.parity = "home.album";
    const art = /** @type {HTMLElement|null} */ (t.querySelector(".album-art-wrap"));
    if (art) {
      art.dataset.parity = "home.album-art";
      const mark = document.createElement("span");
      mark.className = "album-source " + service;
      mark.title = SERVICES[service].name;
      mark.setAttribute("aria-label", SERVICES[service].name);
      mark.dataset.parity = "home.album-source";
      art.appendChild(mark);
    }
    for (const [sel, key] of [[".album-title", "home.album-title"], [".album-artist", "home.album-artist"]]) {
      const e = /** @type {HTMLElement|null} */ (t.querySelector(sel));
      if (e) e.dataset.parity = key;
    }
    return t;
  }

  /** A section's albums read and drawn; what is drawn stays through a passing failure.
   *  @param {{ sec: { id: string, service: string, tab: string, title: string }, at: number, drawn: string, el: HTMLElement }} k */
  async function load(k) {
    const box = /** @type {HTMLElement|null} */ (k.el.querySelector(".home-carousel"));
    if (!box) return;
    const { service, tab } = k.sec;
    k.at = Date.now();
    if (!box.childElementCount) note(box, "Loading…");
    let albums;
    try {
      const r = await fetch(pathOf(service, tab), { cache: "no-store" });
      const j = await r.json().catch(() => ({}));
      if (r.status === 401 || j.connected === false) { k.drawn = ""; note(box, SERVICES[service].notConnected); return; }
      if (!r.ok || j.error) throw new Error(j.error || "HTTP " + r.status);
      albums = (Array.isArray(j.albums) ? j.albums : []).filter((/** @type {any} */ a) => a && a.id).slice(0, ROW);
    } catch (e) {
      k.at = 0;   // asked again on the next visit
      if (!box.querySelector(".album")) note(box, "Couldn’t load.");
      return;
    }
    const drawn = JSON.stringify(albums.map((/** @type {any} */ a) => [a.id, a.title, a.image]));
    if (drawn === k.drawn && box.querySelector(".album")) return;
    k.drawn = drawn;
    if (!albums.length) { note(box, "No albums found."); return; }
    box.textContent = "";
    for (const a of albums) { const t = tile(service, a); if (t) box.appendChild(t); }
  }

  // ---- Add to Home, from a section pill held in a browser ----------------------------------------------------------
  const HOME_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3.5 10.5L12 3.5l8.5 7M5.5 9v11H10v-6h4v6h4.5V9"/></svg>';
  /** The popover, made once. @returns {HTMLElement} */
  function pop() {
    let p = document.getElementById("home-add-pop");
    if (p) return p;
    p = document.createElement("div");
    p.id = "home-add-pop";
    p.className = "home-add-pop hidden";
    p.setAttribute("role", "dialog");
    document.body.appendChild(p);
    const q = p;
    document.addEventListener("pointerdown", (e) => { if (!q.classList.contains("hidden") && !q.contains(/** @type {Node} */ (e.target))) q.classList.add("hidden"); }, true);
    document.addEventListener("keydown", (e) => { if (e.key === "Escape") q.classList.add("hidden"); });
    return p;
  }
  /** The section a pill is: its service (the browser it is in), its tab and its name; null for any other pill.
   *  @param {EventTarget|null} target */
  function pillOf(target) {
    const t = target instanceof Element ? /** @type {HTMLElement|null} */ (target.closest(".qobuz-tab[data-qtab]")) : null;
    const service = t && t.closest("#qobuz-tabs") ? "qobuz" : t && t.closest("#tidal-tabs") ? "tidal" : null;
    const title = t ? (t.textContent || "").trim() : "";
    return t && service && title ? { el: t, service, tab: String(t.dataset.qtab), title } : null;
  }
  /** Add to Home offered for the pill [s], above it. @param {{ el: HTMLElement, service: string, tab: string, title: string }} s */
  function offer(s) {
    const p = pop();
    p.textContent = "";
    p.setAttribute("aria-label", s.title);
    const head = document.createElement("div");
    head.className = "home-add-title";
    head.dataset.parity = "service-browser.add-home-title";
    head.textContent = s.title;
    const b = document.createElement("button");
    b.type = "button";
    b.className = "home-add-btn";
    b.dataset.parity = "service-browser.add-home";
    b.innerHTML = HOME_SVG;
    const words = document.createElement("span");
    words.textContent = ADD;
    b.appendChild(words);
    b.addEventListener("click", async () => {
      p.classList.add("hidden");
      try {
        const r = await fetch("/api/home/services/add", { method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ service: s.service, tab: s.tab, title: s.title }) });
        const j = await r.json().catch(() => ({}));
        if (!r.ok || j.error) throw new Error(j.error || "HTTP " + r.status);
        if (w.__applyHomeLayout && Array.isArray(j.rows)) w.__applyHomeLayout(j.rows);
        toast(added(s.title, j.added === false));
      } catch (e) { toast(e instanceof Error ? e.message : String(e), "error"); }
    });
    p.append(head, b);
    p.classList.remove("hidden");
    const at = s.el.getBoundingClientRect(), pw = p.offsetWidth, ph = p.offsetHeight;
    p.style.left = Math.round(Math.max(8, Math.min(window.innerWidth - pw - 8, at.left))) + "px";
    p.style.top = Math.round(at.top - ph - 6 >= 8 ? at.top - ph - 6 : at.bottom + 6) + "px";
  }

  // A pill held (its press not moved off it), or a right click on it: the offer. The click its release makes is eaten,
  // so the pill held isn't also switched to.
  /** @type {{ timer: number, x: number, y: number } | null} */ let held = null;
  let ate = false;
  const letGo = () => { if (held) { clearTimeout(held.timer); held = null; } };
  document.addEventListener("pointerdown", (e) => {
    letGo();
    ate = false;
    const s = pillOf(e.target);
    if (!s || (e.pointerType === "mouse" && e.button !== 0)) return;
    held = { x: e.clientX, y: e.clientY, timer: window.setTimeout(() => { held = null; ate = true; offer(s); }, HOLD_MS) };
  }, true);
  document.addEventListener("pointermove", (e) => { if (held && Math.hypot(e.clientX - held.x, e.clientY - held.y) > 10) letGo(); }, true);
  for (const end of ["pointerup", "pointercancel", "scroll"]) document.addEventListener(end, letGo, true);
  document.addEventListener("click", (e) => {
    if (!ate) return;
    ate = false;
    if (pillOf(e.target)) { e.preventDefault(); e.stopImmediatePropagation(); }
  }, true);
  document.addEventListener("contextmenu", (e) => {
    const s = pillOf(e.target);
    if (!s) return;
    e.preventDefault();
    const p = document.getElementById("home-add-pop");
    if (!p || p.classList.contains("hidden") || p.getAttribute("aria-label") !== s.title) { letGo(); offer(s); }
  }, true);

  w.__homeServiceRows = { sync, refresh, titles };
})();
