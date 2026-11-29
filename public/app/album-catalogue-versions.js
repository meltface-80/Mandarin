/* An album's versions on Qobuz and Tidal the library hasn't (item 555): on the Versions tab, under the library's own
   versions, a row for each, ⊕ adding it to that service's favourites (so it is in the library, one of the album's
   versions); a version the library has from Qobuz or Tidal has ⊖, taking it off again (POST /api/{service}/favorite,
   unfavorite). An album of one version has the tab too where a service has it: its own row first, then theirs. Asked
   when the album's page is drawn (GET /api/album/versions/catalogue). The words are the Android app's (core
   AlbumVersions.kt). */

/** "Add to Qobuz favourites", "Remove from Tidal favourites". @param {boolean} add @param {string} from */
function catalogueVersionWords(add, from) { return (add ? "Add to " : "Remove from ") + from + " favourites"; }

/** ⊕ or ⊖ for a version of [service] ([id] its album there): tapped, it is added or taken off, and the page read again. */
function catalogueVersionButton(add, service, from, id, onDone) {
  const b = document.createElement("button");
  b.type = "button";
  b.className = "album-version-fav" + (add ? "" : " is-remove");
  b.dataset.parity = add ? "album.version-add" : "album.version-remove";
  b.setAttribute("aria-label", catalogueVersionWords(add, from));
  b.textContent = add ? "⊕" : "⊖";
  b.addEventListener("click", async (e) => {
    e.stopPropagation();
    b.disabled = true;
    try {
      const r = await fetch("/api/" + service + "/" + (add ? "favorite" : "unfavorite"), { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ album_id: id }) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok || j.error) throw new Error(j.error || "HTTP " + r.status);
      showToast(add ? "Added to your " + from + " favourites" : "Taken off your " + from + " favourites");
      onDone();
    } catch (err) {
      showToast("Couldn't do that: " + err.message, "error");
      b.disabled = false;
    }
  });
  return b;
}

/** A library version's ⊖ where it is from Qobuz or Tidal; none for your files'. @param {any} v */
function versionRemoveButton(v) {
  if (!v || !v.source || v.source === "local" || !v.service_id) return null;
  return catalogueVersionButton(false, v.source, v.from || v.source, v.service_id, () => {
    // Taken off, the version shown may be gone: the main one, else another, is shown in its place.
    const list = (window.__albumVersions || []).filter(x => x.offset !== v.offset);
    if (v.current && list.length) showVersion(list.find(x => x.main) || list[0]);
    else if (currentAlbum) fetchAlbumDetail(currentAlbum, { version: true }).catch(() => {});
  });
}

/** One of a service's versions as its row: its cover, its name and where it is from, its facts, ⊕ (⊖ where a favourite already). @param {any} v */
function catalogueVersionRow(v) {
  const row = document.createElement("div");
  row.className = "album-version-row is-catalogue"; row.dataset.parity = "album.version-catalogue";
  const art = document.createElement("img");
  art.className = "album-version-art"; art.alt = ""; art.loading = "lazy"; art.decoding = "async";
  if (v.image) art.src = v.image;
  const words = document.createElement("div");
  words.className = "album-version-words";
  for (const [cls, text] of [["album-version-name", v.version || v.title], ["album-version-format", [v.from, versionFormat(v.quality)].filter(Boolean).join(" · ")],
    ["album-version-facts", versionFacts({ tracks: v.tracks, seconds: v.seconds, year: v.year })]]) {
    if (!text) continue;
    const d = document.createElement("div");
    d.className = cls; d.textContent = text;
    words.appendChild(d);
  }
  row.append(art, words, catalogueVersionButton(!v.favourite, v.service, v.from, v.id, () => { if (currentAlbum) fetchAlbumDetail(currentAlbum, { version: true }).catch(() => {}); }));
  return row;
}

/** The album page's answer [j]'s own row, where it has no other version in the library: its cover, where it is from, Main and Viewing. @param {any} j */
function ownVersionRow(j) {
  const a = j.album;
  const row = document.createElement("div");
  row.className = "album-version-row is-current"; row.dataset.parity = "album.version";
  row.setAttribute("aria-current", "true");
  const art = document.createElement("img");
  art.className = "album-version-art"; art.alt = ""; art.loading = "lazy"; art.decoding = "async";
  if (a.image_key) art.src = "/api/image/" + encodeURIComponent(a.image_key) + "?size=240";
  const words = document.createElement("div");
  words.className = "album-version-words";
  const from = !a.source || a.source === "local" ? "Your files" : a.source === "qobuz" ? "Qobuz" : a.source === "tidal" ? "Tidal" : a.source;
  for (const [cls, text] of [["album-version-name", a.title], ["album-version-format", [from, versionFormat(a.quality)].filter(Boolean).join(" · ")],
    ["album-version-facts", versionFacts({ tracks: a.tracks || (j.tracks || []).length, year: a.year })]]) {
    if (!text) continue;
    const d = document.createElement("div");
    d.className = cls; d.textContent = text;
    words.appendChild(d);
  }
  const tags = document.createElement("div");
  tags.className = "album-version-tags";
  tags.innerHTML = '<span class="album-version-tag is-main">Main</span><span class="album-version-tag is-viewing">Viewing</span>';
  words.appendChild(tags);
  row.append(art, words);
  return row;
}

/**
 * The services' versions of the album on [j]'s page under the library's ([list]): asked, then drawn; the tab counting
 * them too. An answer for a page since left is dropped.
 */
async function drawCatalogueVersions(j, list) {
  const offset = j && j.album && j.album.offset;
  if (offset == null) return;
  let found = [];
  try {
    const r = await fetch("/api/album/versions/catalogue?offset=" + encodeURIComponent(offset));
    if (r.ok) found = (await r.json()).versions || [];
  } catch (e) { found = []; }   // the services not answering: the library's versions alone
  const pane = document.getElementById("album-versions-pane");
  if (!pane || !found.length || !currentAlbum || ![offset, ...list.map(v => v.offset)].includes(currentAlbum.offset)) return;
  if (list.length < 2) {
    // An album of one: its own row first, as a version is listed.
    pane.innerHTML = "";
    const head = document.createElement("div");
    head.className = "album-versions-head";
    head.innerHTML = '<span class="album-versions-count"></span><span class="album-versions-note">The library shows the main one</span>';
    head.firstElementChild.textContent = (found.length + 1) + " versions";
    pane.appendChild(head);
    pane.appendChild(ownVersionRow(j));
  } else {
    const count = pane.querySelector(".album-versions-count");
    if (count) count.textContent = (list.length + found.length) + " versions";
  }
  pane.classList.remove("hidden");
  for (const v of found) pane.appendChild(catalogueVersionRow(v));
  if (typeof setVersionsTab === "function") setVersionsTab(Math.max(list.length, 1) + found.length);
}
