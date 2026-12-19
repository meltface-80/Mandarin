/* The page's core (app.js until v1.0.5), 2 of 31: the album filter, the look, the album count, and Home's rows: their elements. */
// ----- Album filter (genre / tag) -----
// null, or { type: "genre"|"tag", value: "<title>" }. Offsets in album
// picks are positions *within the filtered list*, so the same filter must
// accompany every /api/album and /api/play call.
let activeFilter = null;
try {
  const f = JSON.parse(localStorage.getItem("rra-filter") || "null");
  if (f && f.type && f.value) activeFilter = f;
} catch (e) { /* corrupt localStorage entry — start with no filter */ }
function filterQSOf(f) {
  if (!f) return "";
  return "&filter_type=" + encodeURIComponent(f.type) +
         "&filter_value=" + encodeURIComponent(f.value) +
         (f.parent ? "&filter_parent=" + encodeURIComponent(f.parent) : "");
}
function filterQS() { return filterQSOf(activeFilter); }

// ----- The look -----
// One theme since v0.5.19: Mandarin (dark). <html> carries
// data-theme="dark" data-palette="hifi" from the markup; the earlier
// picker, its stored choice (rra-theme-v2) and Mandarin Light are gone.
// The browser chrome colour is the top bar's, which is --bg: read it back
// off the applied palette rather than keeping a second hex.
(function applyLook() {
  document.documentElement.dataset.theme   = "dark";
  document.documentElement.dataset.palette = "hifi";
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) {
    const bg = getComputedStyle(document.documentElement).getPropertyValue("--bg").trim();
    if (bg) meta.setAttribute("content", bg);
  }
})();

// ----- Sizing -----
// Returns a fixed album count that exactly fills the responsive grid:
//   Phone portrait   → 3 cols × measured rows (min 3×3 = 9, capped at 96)
//   Tablet portrait  → 5×4  = 20
//   Tablet landscape → 7×3  = 21
//   Desktop          → 9×5  = 45

// Measure the phone wall: return { rows, art } — the largest square art size
// that lets `rows` rows fit the visible content box without scrolling. When
// the wall is width-limited, art is the natural third-of-width (no shrink);
// when height-limited, art shrinks so the target rows still fit. Falls back
// to 3 rows if 4 can't fit at a reasonable size.
function computeAlbumCount() {
  const w = window.innerWidth;
  const h = window.innerHeight;
  const isLandscape = w > h;
  const minDim = Math.min(w, h);  // smallest dimension identifies phones vs tablets

  // Phone (narrowest side < 768 px): 3 columns of natural third-of-width
  // artwork, the same as every other wall, and it scrolls.
  if (minDim < 768) return PHONE_WALL_COUNT;

  // Desktop (width ≥ 1200 px), tablet (768–1199 px): a screenful of rows at
  // the column count UI Settings has given the grid (v0.6.5).
  const cols = window.__uiPrefs ? window.__uiPrefs.cols() : (w >= 1200 ? 9 : isLandscape ? 7 : 5);
  if (w >= 1200) return cols * 5;       // 9×5 by default
  return cols * (isLandscape ? 3 : 4);  // 7×3 or 5×4 by default
}

// The random wall again, when UI Settings changes its columns: the same
// guards as a resize, without the phone-only limit (every size has a count).
window.__refreshWallCount = () => {
  if (unplayedWallActive || libraryWallActive) return;
  if (window.__artistViewActive && window.__artistViewActive()) return;
  if (homeView && !homeView.classList.contains("hidden")) return;
  if (window.__searchActive && window.__searchActive()) return;
  if (grid.classList.contains("hidden")) return;
  if (computeAlbumCount() !== albumCount) loadRandom();
};

// A viewport change (Safari chrome collapsing, iPad split view) can change how
// many albums are worth holding. Debounced, and only for the RANDOM wall — it
// must not fire while Home, an active search, the labels browser, the artist
// view or the "Not played" grid are showing, because loadRandom() would
// silently replace their content with something else entirely.
let _wallResizeTimer = null;
window.addEventListener("resize", () => {
  clearTimeout(_wallResizeTimer);
  _wallResizeTimer = setTimeout(() => {
    if (unplayedWallActive || libraryWallActive) return;
    // The artist view owns the grid too — without this, a phone rotation (or
    // Safari collapsing its toolbar mid-scroll) replaced the discography with
    // a random wall while the header still said the artist's name.
    if (window.__artistViewActive && window.__artistViewActive()) return;
    if (homeView && !homeView.classList.contains("hidden")) return;
    if (window.__searchActive && window.__searchActive()) return;
    if (Math.min(window.innerWidth, window.innerHeight) >= 768) return;
    const next = computeAlbumCount();
    // Nothing to rescale any more — the tiles are a plain third of the width
    // at every size. Only a genuinely different count is worth a refetch.
    if (next !== albumCount) loadRandom();
  }, 250);
});

// ----- Home landing view -----
const homeView     = document.getElementById("home-view");
const homeSections = document.getElementById("home-sections");
const homeUnplayed = document.getElementById("home-unplayed");
const homeToday    = document.getElementById("home-today");
const homeRandom   = document.getElementById("home-random");
const homeLibrary  = document.getElementById("home-library");
const homePicks    = document.getElementById("home-picks");
const homeHistory  = document.getElementById("home-history");
const homeGenres   = document.getElementById("home-genres");
const topbarBack   = document.getElementById("topbar-back");
const topbarRefresh = document.getElementById("topbar-refresh");
const topbarSearch  = document.getElementById("topbar-search");
let homeSectionsLoaded = false;
// The ORDER the Library row currently holds, or "" for nothing loaded yet.
//
// This was a boolean — "the row has tiles, never load it again", on the
// reasoning that the library only changes when the library changes. But the
// row's order is the wall's Sort setting, and that changes whenever the user
// says so: with a boolean the row stayed "fresh" for the session and a new
// sort never reached Home. Keyed by the order instead, so choosing a new one
// makes the row stale exactly like new content would.
let homeLibraryKey = "";
// Smart Picks are built once a day on the server. The row is retried on each
// Home visit until it populates (the first build runs in the background and
// can take a minute), then left alone — the set does not change again today.
let homePicksDay = "";
let homeHistoryLoaded = false;  // set once the recently-played row populates
let homeFavouritesLoaded = false;
const homeFavourites = document.getElementById("home-favourites");
let homeLaterLoaded = false;
const homeLater = document.getElementById("home-later");

// ---------------------------------------------------------------------------
// The Home rows, as one table.
//
// Every row's identity, its title, the node it lives in, how to load it and
// when it is stale, in one place. The Home screen loops it, the Home Screen
// settings page renders from it, and the server validates against the same
// id list — so a row cannot exist in one of those and not the others. Same
// reasoning as the theme table.
//
// `load` is called when the row is enabled and `isFresh()` says otherwise.
// A DISABLED row is never loaded, which is the whole point: hiding a row has
// to stop the work behind it, not just the paint.
// ---------------------------------------------------------------------------
