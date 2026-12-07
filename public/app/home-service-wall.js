// @ts-check
/*
 * A Qobuz or Tidal section's wall (item 568; Mallard's home-apps.js wall and HomeAppWall.kt, its item 270: "the title
 * will be tappable and open to an album grid, same style as other album grids. Same options available with long press
 * and the overflow menu options"): a section's title on Home opens every album of it (the whole list its browser
 * shows, not only the carousel's forty) in the album grid the other walls use (enterFullWall, keyWallTile), under the
 * pill's name, Back to Home. A tile opens its album's page; a long press selects, as on every wall, and the select ⋯
 * plays, plays next or queues the picks (album-multi.js, the server making them the library's rows first). The bar's
 * own ⋯ on this wall plays them all, adds them all to the queue, or starts selecting. A service's album isn't the
 * library's: no Listen later, no Merge, no Favourite here (its page has the service's favourite). The app's is
 * ServiceWall.kt.
 */
(() => {
  "use strict";
  /** @type {any} */ const w = typeof window === "undefined" ? {} : window;
  if (typeof document === "undefined" || !document.body) return;
  const grid = document.getElementById("album-grid");
  const toast = (/** @type {string} */ m, /** @type {string} */ k = "") => { if (w.__showToast) w.__showToast(m, k || undefined); };

  /** The wall showing: its section and its albums (the page's), or none. @type {{ sec: any, albums: any[] } | null} */
  let wall = null;
  let seq = 0;
  /** Whether the wall is still the grid's (another screen taking the grid ends it). */
  const active = () => !!wall && !!grid && !grid.classList.contains("hidden") && !!grid.querySelector(".service-wall-mark");

  // ---- the bar's ⋯: Play all, Add all to queue, Select albums --------------------------------------------------------
  const WORDS = [["play_now", "Play all", "wall.play-all"], ["queue", "Add all to queue", "wall.queue-all"], ["select", "Select albums", "wall.select-albums"]];
  const wrap = document.createElement("div");
  wrap.className = "sel-menu-wrap service-wall-menu hidden";
  const btn = document.createElement("button");
  btn.type = "button";
  btn.className = "icon-btn";
  btn.dataset.parity = "wall.page-menu";
  btn.setAttribute("aria-label", "Actions for these albums");
  btn.setAttribute("aria-haspopup", "true");
  btn.setAttribute("aria-expanded", "false");
  btn.innerHTML = '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><circle cx="12" cy="12" r="9"/>' +
    '<circle cx="7.6" cy="12" r="1.15" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="1.15" fill="currentColor" stroke="none"/><circle cx="16.4" cy="12" r="1.15" fill="currentColor" stroke="none"/></svg>';
  const menu = document.createElement("div");
  menu.className = "sel-menu hidden";
  menu.setAttribute("role", "menu");
  const close = () => { menu.classList.add("hidden"); btn.setAttribute("aria-expanded", "false"); };
  for (const [act, label, key] of WORDS) {
    const b = document.createElement("button");
    b.type = "button"; b.className = "sel-menu-item"; b.setAttribute("role", "menuitem");
    b.dataset.parity = key; b.textContent = label;
    b.addEventListener("click", (e) => { e.stopPropagation(); close(); pageAct(act); });
    menu.appendChild(b);
  }
  btn.addEventListener("click", (e) => { e.stopPropagation(); const open = menu.classList.contains("hidden"); menu.classList.toggle("hidden", !open); btn.setAttribute("aria-expanded", String(open)); });
  document.addEventListener("click", (e) => { if (!menu.classList.contains("hidden") && !wrap.contains(/** @type {Node} */ (e.target))) close(); });
  wrap.append(btn, menu);
  const selWrap = document.getElementById("select-menu-wrap");
  if (selWrap && selWrap.parentNode) selWrap.parentNode.insertBefore(wrap, selWrap);

  /** The bar's ⋯ shown on the wall while nothing is picked (the picks have their own ⋯). */
  function paint() {
    const on = active() && !!wall && wall.albums.length > 0 && (!selWrap || selWrap.classList.contains("hidden"));
    wrap.classList.toggle("hidden", !on);
    if (!on) close();
    if (!active()) wall = null;
  }
  if (grid) new MutationObserver(paint).observe(grid, { childList: true, attributes: true, attributeFilter: ["class"] });
  if (selWrap) new MutationObserver(paint).observe(selWrap, { attributes: true, attributeFilter: ["class"] });

  /** Play all, Add all to queue (each made the library's rows first, then to the room as any albums), or Select albums. @param {string} act */
  async function pageAct(act) {
    if (!wall) return;
    if (act === "select") { if (w.__enterAlbumSelectMode) w.__enterAlbumSelectMode(); return; }
    const zone = w.__selectedZoneId ? w.__selectedZoneId() : null;
    if (!zone) { toast("Pick a zone first", "error"); return; }
    const all = wall.albums.slice();
    try {
      const list = await w.__homeServiceRows.opened(all);
      const r = await fetch("/api/play-multi", { method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ offsets: list.map((a) => a.offset), items: list.map((a) => ({ offset: a.offset, title: a.title || "", subtitle: a.subtitle || "" })), zone_or_output_id: zone, kind: act }) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(j.error || "HTTP " + r.status);
      const verb = act === "play_now" ? "Playing" : "Queued";
      toast(w.multiOutcome(verb, j, list.length, null) + " → " + w.zoneName(zone));
    } catch (e) { toast(e instanceof Error ? e.message : String(e), "error"); }
  }

  // ---- the wall ------------------------------------------------------------------------------------------------------
  /** Section [sec]'s wall: every album of it as the walls' tiles, under its name. @param {{ id: string, service: string, tab: string, title: string }} sec */
  async function show(sec) {
    if (!grid || !w.enterFullWall) return;
    w.enterFullWall(sec.title, true);
    const mine = ++seq;
    wall = { sec, albums: [] };
    const mark = document.createElement("div");
    mark.className = "service-wall-mark hidden";
    grid.appendChild(mark);
    let albums;
    try { albums = await w.__homeServiceRows.albums(sec); } catch (e) {
      if (mine !== seq || !active()) return;
      grid.textContent = ""; grid.appendChild(mark);
      w.setBanner((/** @type {any} */ (e).signedOut ? "" : "Couldn’t load: ") + (e instanceof Error ? e.message : String(e)), true);
      return;
    }
    if (mine !== seq || !active() || !wall) return;
    wall.albums = albums;
    grid.textContent = "";
    grid.appendChild(mark);
    if (!albums.length) { w.setBanner("No albums found.", false); paint(); return; }
    w.setBanner(null);
    const frag = document.createDocumentFragment();
    for (const a of albums) frag.appendChild(w.__homeServiceRows.tile(a, w.keyWallTile));
    grid.appendChild(frag);
    paint();
  }

  w.__homeServiceWall = { show, active };
})();
