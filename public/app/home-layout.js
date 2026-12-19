/* The page's core (app.js until v1.0.5), 3 of 31: Home's layout: which rows show, in what order. */
const HOME_ROWS = [
  // The Library's bookmarks (item 567, home-bookmarks.js): read on every visit, as they change from any device.
  { id: "bookmarks", title: "Bookmarks",
    load: () => { loadHomeBookmarks(); }, isFresh: () => false },
  { id: "unplayed", title: "Not played in 6 months",
    load: () => { loadHomeUnplayed(); }, isFresh: () => rowsTtlFresh() },
  { id: "later", title: "Listen later",
    load: () => { loadHomeLater(); }, isFresh: () => homeLaterLoaded },
  { id: "favourites", title: "Favourites",
    load: () => { loadHomeFavourites(); }, isFresh: () => homeFavouritesLoaded },
  { id: "history",  title: "Recently played",
    load: () => { loadHomeHistory(); }, isFresh: () => homeHistoryLoaded },
  { id: "picks",    title: "Smart Picks",
    load: () => { loadHomeSmartPicks(); }, isFresh: () => homePicksDay === localDayKey() },
  { id: "random",   title: "Random albums",
    load: () => { loadHomeRandom(); }, isFresh: () => false },
  { id: "library",  title: "Library",
    load: () => { loadHomeLibrary(); }, isFresh: () => homeLibraryKey === libSortKey() },
  { id: "genres",   title: "Browse by genre",
    load: () => { loadHomeGenres(); }, isFresh: () => homeSectionsLoaded },
];
function homeRowEl(id) {
  return homeSections ? homeSections.querySelector('[data-row="' + id + '"]') : null;
}
// The stored layout, defaulting to the table's own order with everything on.
let homeLayout = HOME_ROWS.map(r => ({ id: r.id, on: true }));

// Put the sections in the stored order and hide the ones switched off.
//
// appendChild on an element already in the DOM MOVES it — listeners, closures
// and all. Rebuilding this from an HTML string would silently drop every
// handler on every tile, which is the v1.6.52 "albums untappable after Back"
// bug (CLAUDE.md pre-flight step 4).
// Rows that legitimately hide themselves when they have nothing to show. A
// fresh install has no history and no picks, and an empty labelled shelf
// reads as a fault rather than an absence.
function rowHidesWhenEmpty(id) {
  return id === "bookmarks" || id === "unplayed" || id === "history" || id === "picks" || id === "favourites" || id === "later";
}
function rowHasAnyContent(sectionEl) {
  return !!(sectionEl && sectionEl.querySelector(".album, .pick-card, .home-genre-tile"));
}

function applyHomeLayout() {
  if (!homeSections) return;
  // The Qobuz and Tidal sections added to Home (item 568, home-services.js): their rows made, or taken away, first.
  if (window.__homeServiceRows) window.__homeServiceRows.sync(homeLayout);
  for (const row of homeLayout) {
    const el = homeRowEl(row.id);
    if (!el) continue;
    homeSections.appendChild(el);
    // toggle, not add. Only ever adding meant a row switched off stayed off
    // for the rest of the session: nothing removed the class, and the
    // renderers write into the carousel div rather than the section wrapper.
    //
    // Rows that hide themselves when empty (History, Smart Picks) get their
    // emptiness respected: re-showing a row the layout
    // enables must not un-hide one that simply has nothing in it.
    // `unavailable` beats the stored preference: the feature behind the row
    // is switched off, so there is nothing for it to show. Kept separate from
    // `on` so the user's own choice survives untouched until they turn the
    // feature back on.
    //
    // Belt and braces, honestly labelled: the one row that can currently be
    // unavailable (picks) also hides itself when empty, and with its feature
    // off it IS empty — so today this term
    // changes nothing on its own. The gate that does the work is homeRowOn(),
    // which stops the row's loader running at all. This one states the intent
    // so a future unavailable row that does not hide-when-empty is covered.
    const showable = row.on && !row.unavailable;
    el.classList.toggle("hidden",
      !showable || (showable && rowHidesWhenEmpty(row.id) && !rowHasAnyContent(el)));
  }
}
// The greeting above Home: the part of the day, and the date.
function paintGreeting() {
  const d = new Date(), h = d.getHours();
  const t = document.getElementById("home-greeting-text");
  const dt = document.getElementById("home-greeting-date");
  if (t) t.textContent = h < 12 ? "Good morning" : h < 18 ? "Good afternoon" : "Good evening";
  if (dt) {
    try { dt.textContent = d.toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long" }); }
    catch (e) { dt.textContent = ""; }
  }
}
paintGreeting();
setInterval(paintGreeting, 60 * 1000);
document.addEventListener("visibilitychange", () => { if (!document.hidden) paintGreeting(); });

async function loadHomeLayout() {
  try {
    const r = await fetch("/api/settings/home-rows");
    if (!r.ok) return;
    const j = await r.json();
    if (j && Array.isArray(j.rows) && j.rows.length) homeLayout = j.rows;
    // A row this device has that the saved layout doesn't know (an older
    // server): at the top, on — never silently missing.
    for (const r of HOME_ROWS) if (!homeLayout.some(x => x.id === r.id)) homeLayout.unshift({ id: r.id, on: true });
  } catch (e) {
    // Offline or pre-upgrade server: keep the default order. A Home screen
    // in the wrong order is recoverable; one that never renders is not.
  }
  applyHomeLayout();
}
function homeRowOn(id) {
  const r = homeLayout.find(x => x.id === id);
  // Gates the row's LOADER as well as its visibility — a row whose feature is
  // off must not fetch either, or Smart Picks keeps polling a route that is
  // now returning nothing.
  return !r || (r.on && !r.unavailable);
}

// Topbar chrome per view: Back button (off Home), Refresh button (random /
// genre grids), and the Search box (Home only, beside the hamburger).
// Grid or list for the walls is Settings → UI Settings now (v0.6.5; it was
// a button in the top bar's corner): painted onto the grid by __uiPrefs.
function applyAlbumView() {
  if (window.__uiPrefs) window.__uiPrefs.apply();
}

// `view` (whether the screen shows album tiles) is kept for the callers'
// sake; nothing in the bar depends on it since the list button went.
// The menu button is Home's alone (v0.6.24): on every other screen — the
// album grids, Listen later, Smart Picks, an artist — the brass ‹
// stands where it was. Followed from the ‹ itself, wherever it is toggled.
{
  const menuBtn = document.getElementById("menu-toggle");
  if (menuBtn && topbarBack) {
    const sync = () => menuBtn.classList.toggle("hidden", !topbarBack.classList.contains("hidden"));
    new MutationObserver(sync).observe(topbarBack, { attributes: true, attributeFilter: ["class"] });
    sync();
  }
}
function setTopbarNav(back, refresh, search, view) {
  if (topbarBack)    topbarBack.classList.toggle("hidden", !back);
  if (topbarRefresh) topbarRefresh.classList.toggle("hidden", !refresh);
  if (topbarSearch)  topbarSearch.classList.toggle("hidden", !search);
  applyAlbumView();
}
