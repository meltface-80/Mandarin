// @ts-check
/*
 * Home's Qobuz and Tidal sections (item 568; Mallard's home-apps.js, its items 270 to 274; owner: "when a tap and hold on
 * one of these Qobuz tabs shows an option to add to the home screen as a carousel and automatically gets added to the
 * Home Screen settings … When on the carousel it'll act like any other album carousel and the title will be tappable
 * and open to an album grid, same style as other album grids. Same options available with long press and the overflow
 * menu options. The title of the carousel will be the same as the Qobuz tab selected"). The Android app's is the same
 * (core HomeServices.kt, HomeServices.kt, ServiceWall.kt and HomeAddPop.kt).
 *  - In a service's browser, holding one of its section pills (New Releases, Best Sellers…, Tidal's own lists) opens a
 *    popover in the zone picker's look, ABOVE the pill (under it only where there is no room above): the pill's name,
 *    and one boxed Add to Home. POST /api/home/services/add puts the section's row ("svc:<service>:<tab>") at the top
 *    of Home and of Settings → Home Screen, switched on; the server keeps it, so every device has it and a backup too.
 *  - On Home the section is a carousel like the others, under the pill's name: its first forty albums as Home's own
 *    tiles (the service's mark on each), a tap opening the album's page, a long press selecting as on every row; its
 *    title opens the album grid of all of them (home-service-wall.js).
 *  - Settings → Home Screen lists it by the pill's name ("Qobuz New Releases" only where two share one), moved and
 *    switched as the rest; switched off, the server forgets it until it is added again.
 *  - A service's album isn't the library's until it is opened: chosen to be played, the server makes the chosen ones
 *    its rows first ([opened], POST /api/home/services/open), and they go to the room as any albums (album-multi.js).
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
   * A section's row as the layout keeps it, and a section whole.
   * @typedef {{ id: string, on?: boolean, service?: string, tab?: string, title?: string }} Row
   * @typedef {{ id: string, service: string, tab: string, title: string }} Section
   */

  /** Whether row [id] is a section's. @param {unknown} id */
  const isSection = (id) => typeof id === "string" && id.startsWith(PREFIX);
  /** The row's section, whole, or null. @param {Row} r @returns {Section | null} */
  const sectionOf = (r) => (r && isSection(r.id) && r.service && SERVICES[r.service] && r.tab && r.title
    ? { id: r.id, service: r.service, tab: r.tab, title: r.title } : null);
  /** What Add to Home says once asked (core HomeServices.added). @param {string} title @param {boolean} was */
  const added = (title, was) => (was ? "“" + title + "” is on Home already" : "“" + title + "” added to Home");
  /** A name as two sections are told apart by it. @param {string} t */
  const same = (t) => t.trim().toLowerCase();
  /**
   * Each section's name in Settings → Home Screen, by its row's id (core HomeServices.names): the pill's name; where two
   * share one (Qobuz's and Tidal's New Releases), each with its service before it, as Mallard's "ListenBrainz New Releases".
   * @param {Row[]} rows @returns {Record<string, string>}
   */
  function titles(rows) {
    const secs = (rows || []).map(sectionOf).filter((s) => !!s);
    /** @type {Record<string, string>} */ const out = {};
    for (const s of /** @type {Section[]} */ (secs)) {
      const shared = secs.some((o) => o && o.id !== s.id && same(o.title) === same(s.title));
      out[s.id] = shared ? SERVICES[s.service].name + " " + s.title : s.title;
    }
    return out;
  }
  /** The address a section's albums are read from, the browser's own (core HomeServices.path). @param {string} service @param {string} tab */
  const pathOf = (service, tab) => SERVICES[service].api + (tab === "new-releases" ? "/new-releases?days=30" : "/featured?type=" + encodeURIComponent(tab));
  if (typeof document === "undefined" || !document.body) return;

  const home = document.getElementById("home-sections");
  const toast = (/** @type {string} */ m, /** @type {string} */ k = "") => { if (w.__showToast) w.__showToast(m, k || undefined); };
  const errorOf = (/** @type {unknown} */ e) => (e instanceof Error ? e.message : String(e));

  // ---- a service's album, as the page's tiles carry one ------------------------------------------------------------
  /**
   * A section's album as an album of the page's: its place an id of its own ("svc:<service>:<id>", as a phone's album is
   * "phone:…"), the service's mark, and what it is on the service ([service_album]) for opening and playing it.
   * @param {string} service @param {any} a
   */
  const albumOf = (service, a) => ({ offset: PREFIX + service + ":" + a.id, title: a.version ? a.title + " " + a.version : a.title, subtitle: a.artist || "",
    source: service, image: a.image || null, service_album: { service, id: String(a.id) } });

  /**
   * A section's albums, the whole list its browser shows; throws with the words to show. Whether the service is signed
   * in is asked first: its list answers 401 signed out, which the page takes for Mandarin signing it out (sign-out-guard.js).
   * @param {Section} sec @returns {Promise<any[]>}
   */
  async function albums(sec) {
    const st = await fetch("/api/settings/" + sec.service, { cache: "no-store" });
    const sj = await st.json().catch(() => ({}));
    if (st.ok && sj.connected === false) throw Object.assign(new Error(SERVICES[sec.service].notConnected), { signedOut: true });
    const r = await fetch(pathOf(sec.service, sec.tab), { cache: "no-store" });
    const j = await r.json().catch(() => ({}));
    if (r.status === 401 || j.connected === false) throw Object.assign(new Error(SERVICES[sec.service].notConnected), { signedOut: true });
    if (!r.ok || j.error) throw new Error(j.error || "HTTP " + r.status);
    return (Array.isArray(j.albums) ? j.albums : []).filter((/** @type {any} */ a) => a && a.id).map((/** @type {any} */ a) => albumOf(sec.service, a));
  }

  /** The album's page: its rows made by the server first, as the browser's tiles open one. @param {any} a */
  async function openOne(a) {
    try {
      const s = a.service_album;
      const r = await fetch(SERVICES[s.service].api + "/open", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ album_id: s.id }) });
      const j = await r.json().catch(() => ({}));
      if (!j.ok) throw new Error(j.error || "Couldn't open that album");
      const album = j.album || (await (await fetch("/api/album?offset=" + encodeURIComponent(j.offset))).json()).album;
      if (!album || !w.__openAlbum) throw new Error("Couldn't open that album");
      w.__openAlbum(album, { source: "home", filter: null });
    } catch (e) { toast(errorOf(e), "error"); }
  }

  /** The album as a tile of the page's (buildAlbumTile, Home's or a wall's by [key]), its cover the service's own. @param {any} a @param {(t: HTMLElement) => HTMLElement} key */
  function tile(a, key) {
    /** @type {HTMLElement} */ const t = key(w.buildAlbumTile(a, () => openOne(a)));
    const art = t.querySelector(".album-art-wrap");
    if (art && a.image) {
      art.classList.remove("no-image");
      const img = document.createElement("img");
      img.loading = "lazy"; img.alt = ""; img.src = a.image;
      img.addEventListener("error", () => { art.classList.add("no-image"); img.remove(); });
      art.appendChild(img);
    }
    return t;
  }

  /**
   * [list] as the library's albums: each of a section's made the library's rows by the server (in one ask a service),
   * the rest as they are; one the service couldn't give left out. Throws where none of a section's could be.
   * @param {any[]} list @returns {Promise<any[]>}
   */
  async function opened(list) {
    /** @type {Map<string, string[]>} */ const ask = new Map();
    for (const a of list) if (a && a.service_album) ask.set(a.service_album.service, (ask.get(a.service_album.service) || []).concat(a.service_album.id));
    /** @type {Map<string, number>} */ const got = new Map();
    for (const [service, ids] of ask) {
      const r = await fetch("/api/home/services/open", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ service, album_ids: ids }) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok || !j.ok) throw new Error(j.error || "HTTP " + r.status);
      for (const x of j.albums || []) got.set(service + ":" + x.album_id, x.offset);
    }
    const out = [];
    for (const a of list) {
      if (!a || !a.service_album) { out.push(a); continue; }
      const offset = got.get(a.service_album.service + ":" + a.service_album.id);
      if (offset != null) out.push({ offset, title: a.title, subtitle: a.subtitle, source: a.source });
    }
    if (!out.length) throw new Error("Couldn’t open those albums");
    return out;
  }

  // ---- Home's rows: a section each --------------------------------------------------------------------------------
  /** Each section shown: its row, when its albums were read, and what they were (drawn again only when they change). */
  /** @type {Map<string, { sec: Section, at: number, drawn: string, el: HTMLElement }>} */
  const shown = new Map();

  /** The section's row on Home, made once. @param {Section} sec */
  function make(sec) {
    const el = document.createElement("div");
    el.className = "home-section home-section-service";
    el.dataset.row = sec.id;
    const h = document.createElement("h2");
    h.className = "home-section-title home-section-link";
    h.setAttribute("role", "button");
    h.tabIndex = 0;
    h.dataset.parity = "home.service-title";
    const all = () => { const k = shown.get(sec.id); if (w.__homeServiceWall) w.__homeServiceWall.show(k ? k.sec : sec); };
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
    /** @type {Map<string, Section>} */ const want = new Map();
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

  /** A section's albums read and drawn as Home's tiles; what is drawn stays through a passing failure.
   *  @param {{ sec: Section, at: number, drawn: string, el: HTMLElement }} k */
  async function load(k) {
    const box = /** @type {HTMLElement|null} */ (k.el.querySelector(".home-carousel"));
    if (!box) return;
    k.at = Date.now();
    if (!box.childElementCount) note(box, "Loading…");
    let list;
    try { list = (await albums(k.sec)).slice(0, ROW); } catch (e) {
      if (/** @type {any} */ (e).signedOut) { k.drawn = ""; note(box, errorOf(e)); return; }
      k.at = 0;   // asked again on the next visit
      if (!box.querySelector(".album")) note(box, "Couldn’t load.");
      return;
    }
    const drawn = JSON.stringify(list.map((a) => [a.offset, a.title, a.image]));
    if (drawn === k.drawn && box.querySelector(".album")) return;
    k.drawn = drawn;
    if (!list.length) { note(box, "No albums found."); return; }
    box.textContent = "";
    for (const a of list) box.appendChild(tile(a, w.keyHomeTile));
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
      } catch (e) { toast(errorOf(e), "error"); }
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

  w.__homeServiceRows = { sync, refresh, titles, albums, tile, opened };
})();
