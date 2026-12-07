/* ------------------------------------------------------------------ */
/*  The Library's Bookmarks (item 567; Mallard's public/bookmarks.js   */
/*  and marks-screen.js, bug-list items 82, 153): a bookmark saves the */
/*  Library's view (its Focus and its Sort) under a name and opens it  */
/*  again in one tap. The ribbon after Focus and Sort, and the side    */
/*  menu's Bookmarks, open the Bookmarks screen: "Bookmark this view"  */
/*  at its top, then each bookmark with the first four albums its view */
/*  shows, Rename and Delete beside it. The server keeps them for every */
/*  device (/api/bookmarks, BookmarkRoutes.cs); the app draws the same  */
/*  (BookmarksScreen.kt, core Bookmarks.kt).                           */
/* ------------------------------------------------------------------ */

// Where the screen's Back goes: the Library it was opened from, else Home (null).
let bookmarksBack = null;
// The list as last drawn: the screen comes back as it was, then is read again.
let bookmarksShown = null;
// Each view's covers by its query, for this visit of the screen: a redraw after Rename asks nothing again.
const bookmarkCovers = new Map();

/** A view's facets and how much it narrows: every value chosen, left-out ones too, and the listening when not Any. */
function bookmarkFocusCount(v) {
  let n = 0;
  for (const id of LIB_FACET_IDS) if (Array.isArray(v[id])) n += v[id].length;
  return n + (v.played && v.played !== "any" ? 1 : 0);
}

/** What a view says in a line (core Bookmarks.summary): its sort and way, and how many Focus choices it holds ("Release date ↓ · 3 in Focus"). */
function bookmarkSummary(v) {
  if (!v) return "";
  const o = LIB_SORT_OPTIONS.find(x => x.id === v.sort) || LIB_SORT_OPTIONS[0];
  const n = bookmarkFocusCount(v);
  return o.label + (libSortHasDir(o.id) ? (v.dir === "desc" ? " ↓" : " ↑") : "") + (n ? " · " + n + " in Focus" : "");
}

/** A Home tile's name (core Bookmarks.tile): the name and its way, ↑ or ↓; none for a random one, nor when the name says it already. */
function bookmarkTileName(b) {
  const name = String((b && b.name) || "").trim(), v = (b && b.view) || {};
  return v.sort === "random" || /[↑↓]/.test(name) ? name : name + (v.dir === "desc" ? " ↓" : " ↑");
}

/** The Library's view now, as a bookmark keeps it: its order and its Focus, never the name filter. */
function bookmarkViewNow() {
  const v = { sort: libView.sort, dir: libView.dir, seed: libView.seed, played: libView.played };
  for (const id of LIB_FACET_IDS) v[id] = (libView[id] || []).slice();
  return v;
}

/** The query a view asks the wall with (libViewQuery's order; core LibraryView.query). */
function bookmarkQuery(v) {
  const p = new URLSearchParams();
  p.set("sort", v.sort || "album");
  p.set("dir", v.dir === "desc" ? "desc" : "asc");
  if (v.sort === "random") p.set("seed", String(v.seed || 1));
  for (const id of LIB_FACET_IDS) for (const x of (Array.isArray(v[id]) ? v[id] : [])) p.append(id, String(x));
  if (v.played && v.played !== "any") p.set("played", v.played);
  return p.toString();
}

/** The first four albums a view shows that have a cover, asked of the Library wall itself (what a tap opens); kept in [kept] by its query. */
function bookmarkCoversOf(v, kept = bookmarkCovers) {
  const q = bookmarkQuery(v);
  if (!kept.has(q)) {
    kept.set(q, fetch("/api/library/albums?offset=0&count=4&" + q)
      .then(r => (r.ok ? r.json() : null))
      .then(j => ((j && j.albums) || []).map(a => a && a.image_key).filter(Boolean).slice(0, 4))
      .catch(() => { kept.delete(q); return []; }));
  }
  return kept.get(q);
}

/** A 2 × 2 of covers [keys] (one alone fills it; none leaves the ground), keyed [key]. */
function bookmarkArt(keys, key) {
  const box = document.createElement("div");
  box.className = "marks-art" + (keys.length === 1 ? " is-one" : "");
  box.setAttribute("aria-hidden", "true");
  box.dataset.parity = key;
  for (const k of keys) {
    const img = document.createElement("img");
    img.alt = ""; img.loading = "lazy"; img.decoding = "async";
    img.src = "/api/image/" + encodeURIComponent(k) + "?size=240";
    box.appendChild(img);
  }
  return box;
}

/** The Library opened as the bookmark saved it, its view kept as the Library's own. */
function openBookmarkView(v) {
  if (!v) return;
  libView.sort = LIB_SORT_OPTIONS.some(o => o.id === v.sort) ? v.sort : "album";
  libView.dir = v.dir === "desc" || v.dir === "asc" ? v.dir : libSortDefaultDir(libView.sort);
  libView.seed = Number.isFinite(v.seed) && v.seed > 0 ? v.seed : 1;
  libView.played = LIB_PLAYED_OPTIONS.some(p => p.id === v.played) ? v.played : "any";
  for (const id of LIB_FACET_IDS) libView[id] = Array.isArray(v[id]) ? v[id].map(String) : [];
  libView.prefix = "";
  saveLibView();
  showLibraryWall();
}

async function bookmarkPost(path, body) {
  const r = await fetch(path, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error || "HTTP " + r.status);
  return j;
}

/** The Bookmarks screen; [back], where its Back goes (the Library, from its button), else Home. */
function showBookmarks(back) {
  bookmarksBack = typeof back === "function" ? back : null;
  enterFullWall("Bookmarks", false);
  grid.dataset.wall = "bookmarks";
  setBanner(null);
  grid.innerHTML = "";
  bookmarkCovers.clear();
  const page = document.createElement("div");
  page.className = "marks-page";
  const add = document.createElement("button");
  add.type = "button"; add.className = "bm-add";
  add.dataset.parity = "bookmarks.add";
  add.setAttribute("aria-label", "Bookmark this view");
  const addName = document.createElement("span");
  addName.className = "bm-add-name"; addName.textContent = "Bookmark this view";
  const addSub = document.createElement("span");
  addSub.className = "bm-sub"; addSub.dataset.parity = "bookmarks.add-sub";
  addSub.textContent = bookmarkSummary(bookmarkViewNow());
  add.append(addName, addSub);
  add.addEventListener("click", async () => {
    const v = bookmarkViewNow();
    const name = window.prompt("Name this bookmark", bookmarkSummary(v));
    if (name === null || !name.trim()) return;
    try { await bookmarkPost("/api/bookmarks", { name: name.trim(), view: v }); showToast("Bookmarked “" + name.trim() + "”"); drawBookmarks(); }
    catch (e) { showToast(e.message, "error"); }
  });
  const rows = document.createElement("div");
  rows.className = "bm-list";
  page.append(add, rows);
  grid.appendChild(page);
  if (bookmarksShown) paintBookmarks(rows, bookmarksShown);
  drawBookmarks();
}
window.__showBookmarks = showBookmarks;

/** The rows read again, and drawn when they changed. */
async function drawBookmarks() {
  const rows = grid.querySelector(".marks-page .bm-list");
  if (!rows) return;
  let got;
  try {
    const r = await fetch("/api/bookmarks", { cache: "no-store" });
    if (!r.ok) throw new Error("HTTP " + r.status);
    got = (await r.json()).bookmarks || [];
  } catch (e) {
    if (!bookmarksShown && rows.isConnected) paintBookmarkNote(rows, "Couldn't read your bookmarks: " + e.message);
    return;
  }
  if (!rows.isConnected || grid.dataset.wall !== "bookmarks") return;
  if (bookmarksShown && JSON.stringify(bookmarksShown) === JSON.stringify(got) && rows.childElementCount) return;
  bookmarksShown = got;
  paintBookmarks(rows, got);
}

function paintBookmarkNote(rows, text) {
  rows.textContent = "";
  const p = document.createElement("p");
  p.className = "bm-empty"; p.dataset.parity = "bookmarks.empty"; p.textContent = text;
  rows.appendChild(p);
}

/** Each bookmark: its 2 × 2, its name and line (a tap opens the Library on it), then Rename and Delete. */
function paintBookmarks(rows, list) {
  if (!list.length) { paintBookmarkNote(rows, "No bookmarks yet. Set the Library's Focus and Sort, then bookmark it here to come back to it in one tap."); return; }
  rows.textContent = "";
  for (const b of list) {
    const row = document.createElement("div");
    row.className = "bm-row marks-row";
    const go = document.createElement("button");
    go.type = "button"; go.className = "bm-open";
    go.dataset.parity = "bookmarks.row";
    go.setAttribute("aria-label", b.name);
    const words = document.createElement("span");
    words.className = "bm-words";
    const name = document.createElement("span");
    name.className = "bm-name"; name.dataset.parity = "bookmarks.row-name"; name.textContent = b.name;
    const sub = document.createElement("span");
    sub.className = "bm-sub"; sub.dataset.parity = "bookmarks.row-sub"; sub.textContent = bookmarkSummary(b.view);
    words.append(name, sub);
    const art = bookmarkArt([], "bookmarks.row-art");
    bookmarkCoversOf(b.view).then(keys => art.replaceWith(bookmarkArt(keys, "bookmarks.row-art")));
    go.append(art, words);
    go.addEventListener("click", () => openBookmarkView(b.view));
    const ren = document.createElement("button");
    ren.type = "button"; ren.className = "bm-act"; ren.dataset.parity = "bookmarks.rename"; ren.textContent = "Rename";
    ren.addEventListener("click", async () => {
      const n = window.prompt("Rename this bookmark", b.name);
      if (n === null || !n.trim() || n.trim() === b.name) return;
      try { await bookmarkPost("/api/bookmarks", { id: b.id, name: n.trim(), view: b.view }); drawBookmarks(); } catch (e) { showToast(e.message, "error"); }
    });
    const del = document.createElement("button");
    del.type = "button"; del.className = "bm-act is-del"; del.dataset.parity = "bookmarks.delete"; del.textContent = "Delete";
    del.addEventListener("click", async () => {
      if (!await confirmDialog("Delete the bookmark “" + b.name + "”? The albums stay where they are.")) return;
      try { await bookmarkPost("/api/bookmarks/delete", { id: b.id }); drawBookmarks(); } catch (e) { showToast(e.message, "error"); }
    });
    row.append(go, ren, del);
    rows.appendChild(row);
  }
}

/** The ribbon after Focus and Sort (renderLibraryControls): the Bookmarks screen, its Back to the Library as it was. */
function buildLibBookmarksButton() {
  const b = document.createElement("button");
  b.type = "button";
  b.className = "lib-ctl lib-ctl-bookmarks";
  b.dataset.parity = "library.bookmarks";
  b.setAttribute("aria-label", "Bookmarks");
  b.title = "Bookmarks";
  b.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 3h12v18l-6-4-6 4z"/></svg>';
  b.addEventListener("click", () => showBookmarks(showLibraryWall));
  return b;
}

// Back on the Bookmarks screen opened from the Library: the Library, as it was (the artist view's way, ahead of Home's).
{
  const back = document.getElementById("topbar-back");
  if (back) back.addEventListener("click", (e) => {
    if (grid.dataset.wall !== "bookmarks" || !bookmarksBack) return;
    e.stopImmediatePropagation();
    const go = bookmarksBack;
    bookmarksBack = null;
    go();
  }, true);
}
