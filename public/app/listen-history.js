/* ------------------------------------------------------------------ */
/*  Listening History (item 552): the side menu's History, under      */
/*  Listen later. Every track heard to its share (90% unless set),    */
/*  newest first; an album's tracks heard one after another are that   */
/*  album's one entry. Searched by title, artist and album, sorted by  */
/*  when, artist or title; tapped, played again (the album, or the    */
/*  track alone); ✕ takes an entry off. GET /api/history, POST         */
/*  /api/history/remove, /api/settings/history (HistoryRoutes.cs).      */
/* ------------------------------------------------------------------ */

let historyQuery = "", historySort = "newest", historyEntries = [], historyTimer = null;
// Which drawing of the list is the latest (item 645): an older search's answer that comes after a newer one is dropped.
let historySeq = 0;

/** When an entry was heard, as a person says it: the time today, "Yesterday 21:04", else the day. */
function historyWhen(t) {
  const d = new Date(t), now = new Date();
  const time = d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  const day = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  if (t >= day) return time;
  if (t >= day - 86400000) return "Yesterday " + time;
  return d.toLocaleDateString([], { day: "numeric", month: "short", year: d.getFullYear() === now.getFullYear() ? undefined : "numeric" }) + " " + time;
}

/** An entry's second line: an album's artist and how many of its tracks; a track's artist and album. */
function historySub(e) {
  return e.kind === "album" ? [e.artist, e.tracks + " tracks"].filter(Boolean).join(" · ") : [e.artist, e.album].filter(Boolean).join(" · ");
}

async function showListenHistory() {
  if (nativeWallOpened("listen-history")) return;   // the Android app's own screen
  enterFullWall("History", false);
  grid.dataset.wall = "listen-history";
  setBanner(null);
  grid.innerHTML = "";
  const page = document.createElement("div");
  page.className = "history-page";
  page.innerHTML =
    '<div class="history-tools">' +
      '<input type="search" class="settings-token-input history-search" data-parity="history.search" aria-label="Search the history" placeholder="Search" autocomplete="off">' +
      '<select class="history-sort" data-parity="history.sort" aria-label="Sort">' +
        '<option value="newest">Newest first</option><option value="oldest">Oldest first</option><option value="artist">Artist</option><option value="title">Title</option>' +
      '</select>' +
    '</div>' +
    '<div class="history-list"></div>' +
    '<label class="history-share" data-parity="history.share-name"><span>Counts a track once</span>' +
      '<select data-parity="history.share" aria-label="How much of a track is heard before it counts">' +
        [50, 60, 70, 75, 80, 85, 90, 95, 100].map(p => '<option value="' + p + '">' + p + "%</option>").join("") +
      '</select><span>of it has played</span></label>';
  grid.appendChild(page);
  const search = page.querySelector(".history-search"), sort = page.querySelector(".history-sort"), share = page.querySelector(".history-share select");
  search.value = historyQuery;
  sort.value = historySort;
  search.addEventListener("input", () => {
    clearTimeout(historyTimer);
    historyTimer = setTimeout(() => { historyQuery = search.value.trim(); drawHistoryList(); }, 250);
  });
  sort.addEventListener("change", () => { historySort = sort.value; drawHistoryList(); });
  share.addEventListener("change", async () => {
    try {
      const r = await fetch("/api/settings/history", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ share: Number(share.value) }) });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error || "HTTP " + r.status);
      share.value = String(j.share);
      showToast("A track counts once " + j.share + "% of it has played");
    } catch (e) { showToast("Couldn't keep that: " + e.message, "error"); }
  });
  page.querySelector(".history-list").addEventListener("click", historyClick);
  drawHistoryList();
}
window.__showListenHistory = showListenHistory;

/** The list drawn again, as searched and sorted now (the tools kept as they are). */
async function drawHistoryList() {
  const list = grid.querySelector(".history-list");
  if (!list) return;
  const seq = ++historySeq;
  let j;
  try {
    const r = await fetch("/api/history?q=" + encodeURIComponent(historyQuery) + "&sort=" + encodeURIComponent(historySort), { cache: "no-store" });
    j = await r.json();
    if (!r.ok) throw new Error(j.error || "HTTP " + r.status);
  } catch (e) {
    if (seq === historySeq && grid.dataset.wall === "listen-history") list.innerHTML = '<p class="history-empty" data-parity="history.empty">Couldn’t load: ' + escapeHtml(e.message) + "</p>";
    return;
  }
  if (seq !== historySeq || grid.dataset.wall !== "listen-history") return;   // a newer search, or another wall, since
  const share = grid.querySelector(".history-share select");
  if (share && j.share) share.value = String(j.share);
  historyEntries = j.entries || [];
  if (!historyEntries.length) {
    list.innerHTML = '<p class="history-empty" data-parity="history.empty">' + (historyQuery ? "Nothing heard matches that." :
      "Nothing yet. A track is in your history once you’ve heard " + (j.share || 90) + "% of it; an album heard through is one entry.") + "</p>";
    return;
  }
  list.innerHTML = historyEntries.map((e, i) =>
    '<div class="history-row" data-parity="history.entry" data-i="' + i + '" role="button" tabindex="0" aria-label="Play ' + escapeHtml(e.title) + ' again">' +
      (e.image_key ? '<img class="history-art" alt="" loading="lazy" decoding="async" src="/api/image/' + encodeURIComponent(e.image_key) + '?size=120">' : '<div class="history-art"></div>') +
      '<div class="history-words"><div class="history-title" data-parity="history.title">' + escapeHtml(e.title) + "</div>" +
        '<div class="history-sub" data-parity="history.sub">' + escapeHtml(historySub(e)) + "</div>" +
        '<div class="history-when" data-parity="history.when">' + escapeHtml(historyWhen(e.at)) + "</div></div>" +
      '<button type="button" class="history-remove" data-parity="history.remove" aria-label="Remove from history">✕</button>' +
    "</div>").join("");
}

/** A row tapped: played again; its ✕: taken off. */
async function historyClick(ev) {
  const row = ev.target instanceof Element ? ev.target.closest(".history-row") : null;
  const e = row && historyEntries[Number(row.dataset.i)];
  if (!e) return;
  if (ev.target.closest(".history-remove")) {
    try {
      const r = await fetch("/api/history/remove", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ids: e.ids }) });
      if (!r.ok) throw new Error("HTTP " + r.status);
      drawHistoryList();
    } catch (err) { showToast("Couldn't remove it: " + err.message, "error"); }
    return;
  }
  if (e.offset == null || (e.kind === "track" && e.track_index == null)) { showToast("That's no longer in the library", "error"); return; }
  if (!selectedZoneId) { showToast("Pick a zone first", "error"); return; }
  const body = e.kind === "album"
    ? { offset: e.offset, title: e.title, zone_or_output_id: selectedZoneId, kind: "play_now" }
    : { offset: e.offset, track: e.track_index, title: e.title, zone_or_output_id: selectedZoneId, kind: "play_now", only: true };
  try {
    const r = await fetch(e.kind === "album" ? "/api/play" : "/api/play-track", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok || j.error) throw new Error(j.error || "HTTP " + r.status);
    showToast("Playing " + e.title);
  } catch (err) { showToast("Couldn't play it: " + err.message, "error"); }
}
