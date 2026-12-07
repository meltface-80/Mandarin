/* ------------------------------------------------------------------ */
/*  Home's Bookmarks row (item 567; Mallard's home-bookmarks.js, bug-  */
/*  list items 183, 203): each of the Library's bookmarks as a tile, a */
/*  2 × 2 of the first four albums its view shows (one alone fills the */
/*  tile), its name and its way under it (bookmarkTileName). A tap     */
/*  opens the Library as the bookmark saved it; the title opens the    */
/*  Bookmarks screen. Hidden while there are none; the first of the    */
/*  owner's rows, moved and switched as the others (HOME_ROWS).        */
/* ------------------------------------------------------------------ */

// Each view's covers by its query, kept five minutes: a visit soon after asks nothing again, and new albums show within minutes.
const homeBookmarkCovers = new Map();
let homeBookmarkCoversAt = 0;
// What the row shows (the bookmarks and their covers): drawn again only when it changes.
let homeBookmarksDrawn = "";

async function loadHomeBookmarks() {
  const el = document.getElementById("home-bookmarks");
  const sec = el && el.closest(".home-section");
  if (!el || !sec) return;
  if (Date.now() - homeBookmarkCoversAt > 5 * 60 * 1000) { homeBookmarkCovers.clear(); homeBookmarkCoversAt = Date.now(); }
  let list, covers;
  try {
    const r = await fetch("/api/bookmarks", { cache: "no-store" });
    if (!r.ok) return;   // a passing failure: what's drawn stays
    list = ((await r.json()).bookmarks || []).filter(b => b && String(b.name || "").trim());
    covers = await Promise.all(list.map(b => bookmarkCoversOf(b.view, homeBookmarkCovers)));
  } catch (e) { return; }
  const drawn = JSON.stringify([list, covers]);
  if (drawn !== homeBookmarksDrawn || el.childElementCount !== list.length) {
    homeBookmarksDrawn = drawn;
    el.textContent = "";
    list.forEach((b, i) => el.appendChild(homeBookmarkTile(b, covers[i])));
  }
  sec.classList.toggle("hidden", !list.length || !homeRowOn("bookmarks"));
}

/** A bookmark's tile: its 2 × 2 in the album tile's sleeve, its name and way under it. */
function homeBookmarkTile(b, keys) {
  const t = document.createElement("button");
  t.type = "button";
  t.className = "album home-bookmark-tile";
  t.dataset.parity = "home.bookmark";
  t.setAttribute("aria-label", b.name);
  const wrap = document.createElement("div");
  wrap.className = "album-art-wrap" + (keys.length ? "" : " no-image");
  wrap.appendChild(bookmarkArt(keys, "home.bookmark-art"));
  const meta = document.createElement("div");
  meta.className = "album-meta";
  const name = document.createElement("div");
  name.className = "album-title";
  name.dataset.parity = "home.bookmark-name";
  name.textContent = bookmarkTileName(b);
  meta.appendChild(name);
  t.append(wrap, meta);
  t.addEventListener("click", () => openBookmarkView(b.view));
  return t;
}

// The row's title: every bookmark, the Bookmarks screen (its Back to Home).
wireSectionHeader("home-bookmarks-title", () => showBookmarks());
