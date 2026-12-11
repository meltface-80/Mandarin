/* The page's core (app.js until v1.0.5), 23 of 31: the album view closed, and the album editor. */
function closeModal() {
  // Track selection belongs to the album that is closing. Leaving it set
  // would arm the next album's rows with someone else's picks.
  exitTrackSelectMode();
  modal.classList.add("hidden");
  modal.classList.remove("np-mode", "tab-album", "tab-queue");
  document.body.style.overflow = "";
  currentAlbum = null;
  window.__currentAlbum = null;
  try { sessionStorage.removeItem("rra-modal"); } catch (e) { /* sessionStorage optional */ }
  if (typeof window.__refreshTransport === "function") window.__refreshTransport();
}
modal.addEventListener("click", (e) => {
  if (!(e.target.closest && e.target.closest("[data-close]"))) return;
  // On Now playing a close — the backdrop round a reduced card, say — is the
  // same as its Back: it returns to the album it replaced, if there was one.
  if (modal.classList.contains("np-mode")) leaveNowPlaying();
  else closeModal();
});

// np-mode's top-left Back (v0.6.1; it was Home, which always went Home):
// back to the screen before the mini player was tapped — the album that was
// open, or the screen under the modal, which closing leaves exactly as it was.
function leaveNowPlaying() {
  const back = npReturn;
  npReturn = null;
  closeModal();
  if (!back) return;
  // Reopened as if from its tile, so previous / next, the swipe and the
  // arrow keys still walk the list it came from.
  albumNav.pending = back.nav || null;
  try { openAlbum(back.album, back.opts); }
  finally { albumNav.pending = null; }
  // And scrolled back to where it was, once the track list is long enough
  // to hold that position again (it loads after the panel opens).
  const want = back.scrollTop || 0;
  if (want > 0) {
    const bodyEl = modal.querySelector(".modal-body");
    let tries = 0;
    const settle = () => {
      // Stop if the panel was closed or something else was opened meanwhile.
      if (!bodyEl || modal.classList.contains("hidden") || currentAlbum !== back.album) return;
      if (bodyEl.scrollHeight - bodyEl.clientHeight >= want) { bodyEl.scrollTop = want; return; }
      if (++tries < 20) setTimeout(settle, 100);
    };
    setTimeout(settle, 50);
  }
}

// THE PHONE'S BACK BUTTON (Android app): one step back, the way the page's
// own buttons go — a dialog, a pop-up, the menu, the share sheet, the album
// or Now playing, then from any wall to Home (which is how the Random row
// turns over, as the PWA's Back does). Only on Home does the app leave.
// Overlays that keep their own history (Qobuz, Tidal, Pitchfork…) are
// stepped back through it. Returns true when it did something.
const visibleEl = (sel) => { const el = document.querySelector(sel); return el && !el.classList.contains("hidden") ? el : null; };
window.__pageBack = () => {
  const confirmOv = visibleEl("#confirm-overlay");
  if (confirmOv) { const no = document.getElementById("confirm-no"); if (no) no.click(); return true; }
  // The sheets with a close of their own, topmost first: the album editor, a lib sheet (Focus, Sort, Group zones,
  // Device power). Without this, Back on Home with one open answered "nothing to close", and the Android app left the
  // screen (bug list item 54, the sheets opened over a native screen).
  const editor = visibleEl("#album-edit-overlay");
  if (editor) { const c = editor.querySelector("[data-ae-close]"); if (c) c.click(); else editor.classList.add("hidden"); return true; }
  const sheet = document.querySelector(".lib-sheet-backdrop");
  if (sheet) { const c = sheet.querySelector(".lib-sheet-head .icon-btn"); if (c) c.click(); else sheet.remove(); return true; }
  const st = history.state;
  if (st && typeof st === "object" && Object.keys(st).length) { history.back(); return true; }
  for (const sel of ["#mt-zone-popover", "#mt-vol-popover"]) {
    const pop = visibleEl(sel);
    if (pop) { pop.classList.add("hidden"); return true; }
  }
  const menu = visibleEl("#menu-overlay");
  if (menu) { const c = menu.querySelector("[data-menu-close]"); if (c) c.click(); else menu.classList.add("hidden"); return true; }
  const share = visibleEl("#share-overlay");
  if (share) { const c = share.querySelector("[data-share-close]"); if (c) c.click(); return true; }
  if (!modal.classList.contains("hidden")) {
    if (modal.classList.contains("np-mode")) leaveNowPlaying(); else closeModal();
    return true;
  }
  // The artist view: back to the album it was opened from (v0.6.0-RC11).
  if (window.__artistViewActive && window.__artistViewActive()) { window.__exitArtistView(); return true; }
  if ((homeView && homeView.classList.contains("hidden")) || !grid.classList.contains("hidden")) { showHome(); return true; }
  return false;
};
const modalHomeBtn = document.getElementById("modal-home-btn");
if (modalHomeBtn) modalHomeBtn.addEventListener("click", leaveNowPlaying);
document.addEventListener("keydown", (e) => {
  if (e.key !== "Escape" || modal.classList.contains("hidden")) return;
  if (modal.classList.contains("np-mode")) leaveNowPlaying();
  else closeModal();
});

// The album view's corner button names what it does at each size: a back
// chevron while the album view fills the screen, an × from 720px up, where it
// is a card over the page (the glyph swaps in CSS at the same width).
// Now playing's corner button goes BACK (‹), as the app's does.
{
  const watch = (mq, fn) => {
    fn();
    if (!mq) return;
    if (mq.addEventListener) mq.addEventListener("change", fn);
    else if (mq.addListener) mq.addListener(fn);   // older Safari
  };
  const name = (btn, word) => { if (btn) { btn.setAttribute("aria-label", word); btn.title = word; } };
  const closeBtn = document.getElementById("modal-close-btn");
  const card = window.matchMedia ? window.matchMedia("(min-width: 720px)") : null;
  watch(card, () => name(closeBtn, card && card.matches ? "Close" : "Back"));
  name(modalHomeBtn, "Back");   // a desktop's "Close" went with the desktop (item 616)
}

// ---- Edit album ---------------------------------------------------------
// Title, artist and year corrections plus a cover for an album without one.
// Nothing is written to the music (it's mounted read-only): the server keeps
// the edits in its database and lays them over the scan. An album with no
// cover of its own is searched for straight away; a sure match (same tracks,
// artist and title) is picked for you, anything less is offered to choose
// from, with a box for pasting an image address found elsewhere.
const aeEl = document.getElementById("album-edit-overlay");
const ae = aeEl && {
  img: document.getElementById("ae-cover-img"),
  status: document.getElementById("ae-cover-status"),
  find: document.getElementById("ae-find"),
  remove: document.getElementById("ae-art-remove"),
  undo: document.getElementById("ae-art-undo"),
  search: document.getElementById("ae-search"),
  sStatus: document.getElementById("ae-search-status"),
  cands: document.getElementById("ae-candidates"),
  url: document.getElementById("ae-url"),
  urlUse: document.getElementById("ae-url-use"),
  urlErr: document.getElementById("ae-url-err"),
  title: document.getElementById("ae-title"),
  artist: document.getElementById("ae-artist"),
  year: document.getElementById("ae-year"),
  err: document.getElementById("ae-err"),
  save: document.getElementById("ae-save"),
  reset: document.getElementById("ae-reset"),
  mStatus: document.getElementById("ae-match-status"),
  mEditions: document.getElementById("ae-match-editions"),
  mReasons: document.getElementById("ae-match-reasons"),
  mFind: document.getElementById("ae-match-find"),
  folder: document.getElementById("ae-folder"),
  mBox: document.getElementById("ae-match"),
  mSearchStatus: document.getElementById("ae-match-search-status"),
  mCands: document.getElementById("ae-match-cands"),
  barcode: document.getElementById("ae-barcode"),
  barcodeUse: document.getElementById("ae-barcode-use"),
  barcodeErr: document.getElementById("ae-barcode-err")
};
let aeState = null;   // { album, data, pick: {url, source, label} | "remove" | null, searchSeq }

// Every picture on screen that still shows an album's old cover address
// takes the new one — tiles in other rows included.
function swapAlbumArt(oldKey, newKey) {
  if (!oldKey || !newKey || oldKey === newKey) return;
  const from = encodeURIComponent(oldKey), to = encodeURIComponent(newKey);
  document.querySelectorAll("img").forEach(im => {
    const src = im.getAttribute("src") || "";
    if (src.indexOf(from) >= 0) im.src = src.replace(from, to);
  });
}

function aeImageSrc(key, size) { return `/api/image/${encodeURIComponent(key)}?size=${size || 300}`; }

function aeCoverStatus() {
  const d = aeState.data, pick = aeState.pick;
  ae.undo.classList.toggle("hidden", !pick);
  ae.remove.classList.toggle("hidden", !(d.art.found && !pick));
  if (pick === "remove") {
    ae.img.src = aeImageSrc(d.image_key, 300);
    ae.status.innerHTML = "The found cover will be removed when you save.";
    return;
  }
  if (pick) {
    ae.img.src = pick.thumb || pick.url;
    ae.status.innerHTML = `<strong>New cover</strong> from ${escapeHtml(pick.source)} — save to use it.`;
    return;
  }
  ae.img.src = aeImageSrc(d.image_key, 300);
  // One found by itself (item 409) says so: its source auto:itunes, auto:deezer or auto:caa.
  const auto = { "auto:itunes": "Apple Music", "auto:deezer": "Deezer", "auto:caa": "MusicBrainz" }[d.art.source];
  if (d.art.found) ae.status.innerHTML = `<strong>Found cover</strong>${auto ? " automatically, on " + auto : d.art.source && !/^https?:/.test(d.art.source) ? " from " + escapeHtml(d.art.source) : ""}.`;
  else if (d.art.own) ae.status.textContent = "Cover from the album's files.";
  else ae.status.innerHTML = "<strong>No cover.</strong> This album's folder and tracks have no artwork.";
}

function aeWas(field) {
  const box = aeEl.querySelector(`[data-ae-was="${field}"]`);
  const d = aeState.data;
  const scanned = d.scanned[field] == null ? "" : String(d.scanned[field]);
  const now = ae[field].value.trim();
  box.innerHTML = "";
  if (now === scanned) return;
  box.appendChild(document.createTextNode(`From the files: ${scanned || "(none)"} · `));
  const b = document.createElement("button");
  b.type = "button"; b.textContent = "Put back"; b.setAttribute("data-parity", "album-edit.put-back");
  b.addEventListener("click", () => { ae[field].value = scanned; aeWas(field); });
  box.appendChild(b);
}

function aePick(c, el) {
  aeState.pick = c;
  ae.cands.querySelectorAll(".ae-cand").forEach(x => x.classList.toggle("is-picked", x === el));
  aeCoverStatus();
}

function aeMatchLine(c) {
  const m = c.match || {};
  if (m.tracks != null) {
    return m.tracks >= 0.999 ? "All tracks match" : `${Math.round(m.tracks * 100)}% tracks match`;
  }
  return [c.year, c.tracks ? c.tracks + " tracks" : ""].filter(Boolean).join(" · ");
}

function aeRenderCandidates(list, sure) {
  ae.cands.innerHTML = "";
  for (const c of list) {
    const b = document.createElement("button");
    b.type = "button"; b.className = "ae-cand";
    b.title = `${c.title} — ${c.artist} (${c.source})`; b.setAttribute("aria-label", b.title); b.setAttribute("data-parity", "album-edit.candidate");
    const box = document.createElement("div"); box.className = "ae-cand-img";
    const im = document.createElement("img"); im.loading = "lazy"; im.alt = ""; im.src = c.thumb || c.url;
    // A dead image (the archive sometimes has none after all) drops out.
    im.addEventListener("error", () => b.remove());
    box.appendChild(im);
    if (sure && c === sure) { const t = document.createElement("span"); t.className = "ae-cand-best"; t.textContent = "Match"; box.appendChild(t); }
    const t1 = document.createElement("div"); t1.className = "ae-cand-t"; t1.textContent = c.title || "—";
    const t2 = document.createElement("div"); t2.className = "ae-cand-s"; t2.textContent = c.source;
    const t3 = document.createElement("div"); t3.className = "ae-cand-s"; t3.textContent = aeMatchLine(c);
    b.append(box, t1, t2, t3);
    b.addEventListener("click", () => aePick(c, b));
    ae.cands.appendChild(b);
    if (sure && c === sure) aePick(c, b);
  }
}

async function aeSearch(auto) {
  const seq = aeState.searchSeq = (aeState.searchSeq || 0) + 1;
  ae.search.classList.remove("hidden");
  ae.cands.innerHTML = "";
  ae.sStatus.textContent = "Searching Apple Music, Deezer and MusicBrainz…";
  ae.find.disabled = true;
  try {
    const r = await fetch(`/api/album/art-search?offset=${aeState.album.offset}`);
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(j.error || `HTTP ${r.status}`);
    if (!aeState || seq !== aeState.searchSeq) return;
    const list = j.candidates || [];
    if (j.sure) {
      ae.sStatus.innerHTML = `<strong>Found it</strong> on ${escapeHtml(j.sure.source)} — same tracks, artist and title. Save to use it, or pick another.`;
    } else if (list.length) {
      ae.sStatus.innerHTML = "<strong>Not sure which one is right.</strong> Pick the cover that matches, or paste an image address below.";
    } else {
      ae.sStatus.innerHTML = "<strong>Nothing found.</strong> Paste an image address below — from a record shop, Discogs or a search engine (copy image address).";
    }
    aeRenderCandidates(list, j.sure || null);
  } catch (e) {
    if (!aeState || seq !== aeState.searchSeq) return;
    ae.sStatus.textContent = `The search didn't work (${e.message}). You can still paste an image address below.`;
  } finally {
    if (aeState && seq === aeState.searchSeq) ae.find.disabled = false;
  }
}
