"use strict";
/*
 * The streaming service's mark on every cover of a Qobuz or Tidal album (item 565, "service logos everywhere like
 * Mallard"), against a fake Qobuz on loopback and the fake Sonos household:
 *   - the server: zone-state's now_playing says the service a track streams from ("qobuz"), and nothing for a file of
 *     the library;
 *   - the page, at a phone's size: the mini player's cover wears the mark in a tile's proportion (22 of 120, 6 in) at its
 *     top right, Now playing's the album page's (28 of 275, 8 in) from the picture's own top right; the album page's
 *     sleeve wears it at its top right in that proportion (it was at the bottom left), a library album's none; a
 *     service's album tile wears the tiles' chip, its + under it at the bottom right; a Smart Pick's tile wears it.
 * Skipped where ffmpeg, or a Chromium or Chrome, is not found.
 */
const ports = require("./ports");
const test = require("node:test");
const assert = require("node:assert");
const path = require("path");
const { haveFfmpeg, makeLibrary } = require("./fixtures");
const { FakeHousehold } = require("./fake-sonos");
const { FakeQobuz } = require("./fake-qobuz");
const { signIn } = require("./auth-helper");
const { Browser, findBrowser } = require("./browser-harness");

const skip = !haveFfmpeg() && "ffmpeg is not installed";
const PORT = ports.port(), B = "http://127.0.0.1:" + PORT;
const sleep = ms => new Promise(r => setTimeout(r, ms));
async function until(fn, ms = 20000) {
  const t0 = Date.now();
  for (;;) {
    const v = await Promise.resolve().then(fn).catch(() => null);
    if (v) return v;
    if (Date.now() - t0 > ms) throw new Error("timed out waiting");
    await sleep(100);
  }
}

// In the page: where each mark is against its cover, as fractions of the cover's side.
const LOOK = `(async () => {
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const until = async (fn, ms = 20000) => { const t0 = Date.now(); while (!fn()) { if (Date.now() - t0 > ms) return false; await sleep(50); } return true; };
  const $ = s => document.querySelector(s);
  const shown = e => !!e && e.getClientRects().length > 0 && getComputedStyle(e).display !== "none";
  // [mark] against the picture [pic] ({ left, top, right, width, height }): its side, inset from the top and from the right, in fractions of the picture's shorter side.
  const against = (mark, pic) => {
    if (!shown(mark)) return null;
    const m = mark.getBoundingClientRect(), s = Math.min(pic.width, pic.height);
    return { chip: m.width / s, square: Math.abs(m.width - m.height) < 0.6, top: (m.top - pic.top) / s, right: (pic.right - m.right) / s,
      source: mark.dataset.source || [...mark.classList].find(c => c === "qobuz" || c === "tidal") || null };
  };
  const box = e => e.getBoundingClientRect();
  const out = {};
  await until(() => /Q Song/.test(($("#mt-title") || {}).textContent || "") && shown($("#mt-art")));
  await until(() => shown($('[data-parity~="mini-player.source"]')), 5000);
  out.mini = against($('[data-parity~="mini-player.source"]'), box($("#mt-art")));
  out.debug = { title: ($("#mt-title") || {}).textContent, art: shown($("#mt-art")), marks: [...document.querySelectorAll(".cover-mark")].map(m => m.outerHTML), fn: typeof window.__placeCoverMark };
  // Now playing, from the mini player.
  for (let i = 0; i < 6 && !shown($("#np-screen")); i++) { $(".mt-info").click(); await until(() => shown($("#np-screen")), 2500); }
  await until(() => shown($('[data-parity~="now-playing.source"]')), 8000);
  await sleep(600);
  const img = $("#modal-img"), ib = box(img);
  // The picture the <img> shows: its box, or the picture fitted in it.
  let pic = { left: ib.left, top: ib.top, right: ib.right, width: ib.width, height: ib.height };
  if (getComputedStyle(img).objectFit === "contain" && img.naturalWidth) {
    const k = Math.min(ib.width / img.naturalWidth, ib.height / img.naturalHeight), w = img.naturalWidth * k, h = img.naturalHeight * k;
    pic = { left: ib.left + (ib.width - w) / 2, top: ib.top + (ib.height - h) / 2, right: ib.left + (ib.width + w) / 2, width: w, height: h };
  }
  out.np = against($('[data-parity~="now-playing.source"]'), pic);
  // Back out of Now playing, then an album's own page: the Qobuz album's, then one of the library's.
  const close = $("#modal-close-btn"); if (close) close.click();
  await until(() => !shown($("#album-modal")) || !$("#album-modal").classList.contains("np-mode"), 5000);
  await sleep(300);
  const open = async (title) => {
    const tile = [...document.querySelectorAll("#home-library .album")].find(t => (t.getAttribute("aria-label") || "").startsWith(title + " by"));
    if (!tile) return "no tile for " + title;
    tile.click();
    await until(() => shown($("#album-modal")) && !$("#album-modal").classList.contains("np-mode") && ($("#modal-title") || {}).textContent === title, 8000);
    await sleep(1500);
    const r = { page: against($("#modal-source"), box($(".modal-art"))), npMarkShown: shown($('[data-parity~="now-playing.source"]')) };
    $("#modal-close-btn").click();
    await until(() => !shown($("#album-modal")), 5000);
    await sleep(300);
    return r;
  };
  out.qAlbum = await open("Q Album");
  out.ownAlbum = await open("Album One");
  // A Qobuz album as the browser's tile, at a tile's size; and a Smart Pick of Qobuz's, as Home draws it.
  const grid = document.createElement("div"); grid.style.width = "140px"; document.body.appendChild(grid);
  const tile = window.__serviceBrowsers.qobuz.tile({ id: "1004", title: "Whitney", artist: "Whitney Houston", image: null, favourited: false });
  grid.appendChild(tile);
  await sleep(100);
  const art = box(tile.querySelector(".album-art-wrap")), fav = box(tile.querySelector(".qobuz-tile-fav"));
  out.tile = against(tile.querySelector(".album-source"), art);
  out.tileKey = tile.querySelector(".album-source") && tile.querySelector(".album-source").dataset.parity;
  out.favBottomRight = fav.bottom > art.top + art.height / 2 && fav.right > art.left + art.width / 2;
  const pick = smartPickCard({ artist: "Whitney Houston", album: "Whitney", image: null, service: "qobuz" }, false);
  grid.appendChild(pick);
  const pm = pick.querySelector(".album-source");
  out.pick = pm ? { source: [...pm.classList].find(c => c === "qobuz"), key: pm.dataset.parity } : null;
  return out;
})()`;

test("Qobuz's mark on every cover of its albums: Now playing, the mini player, the album page, its tiles (item 565)", { skip, timeout: 240000 }, async (t) => {
  const lib = makeLibrary();
  const cdFiles = [1, 2, 3].map(i => path.join(lib.music, "Artist A", "Album One", `0${i} Song ${i}.flac`));
  const qobuz = new FakeQobuz({ art: path.join(lib.music, "Artist A", "Album One", "cover.jpg"), albums: [
    { id: 1001, title: "Q Album", artist: "Q Artist", year: 2021, rate: 44100, bits: 16, tracks: cdFiles.map((f, i) => ({ id: 5001 + i, title: "Q Song " + (i + 1), file: f, duration: 30 })) },
    { id: 1004, title: "Whitney", artist: "Whitney Houston", year: 1987, rate: 44100, bits: 16, tracks: [{ id: 8001, title: "W 1", file: cdFiles[1], duration: 3 }] }
  ] });
  await qobuz.start();
  t.after(() => qobuz.stop());
  qobuz.favourites.add("1001");
  const house = new FakeHousehold();
  await house.start();
  t.after(() => house.stop());
  const { createServer } = require("./server");
  const srv = createServer({ port: PORT, musicDir: lib.music, dataDir: lib.data, serverIp: "127.0.0.1", sonosHosts: [ports.host(0)],
    upnpMulticast: false, identify: false, qobuzBaseUrl: qobuz.base, qobuzSyncDelayMs: 100000 });
  await srv.start();
  t.after(() => srv.stop());
  const token = await signIn(B);
  const H = { Authorization: "Bearer " + token, "Content-Type": "application/json" };
  const api = async (p, body, method) => {
    const r = await fetch(B + "/api/" + p, body || method ? { method: method || "POST", headers: H, body: JSON.stringify(body || {}) } : { headers: H });
    return Object.assign({ status: r.status }, await r.json().catch(() => ({})));
  };
  await until(async () => (await api("status")).index_count === 3);
  const kitchen = await until(async () => (await api("zones")).zones.find(z => z.display_name === "Kitchen"));
  assert.equal((await api("settings/qobuz/signin", { username: "tester@example.com", password: "pw" })).status, 200);
  await api("settings/qobuz", { import: true });
  const albums = await until(async () => { const a = (await api("library/albums?sort=album")).albums; return a.some(x => x.title === "Q Album") && a; }, 30000);
  const q1 = albums.find(a => a.title === "Q Album"), own = albums.find(a => a.title === "Album One");
  const nowPlaying = async (line3) => until(async () => { const z = (await api("zone-state?zone=" + kitchen.zone_id)).zone; return z && z.now_playing && z.now_playing.line3 === line3 && z.now_playing; });

  // The server: a file of the library says no service; a Qobuz track says Qobuz.
  assert.equal((await api("play", { offset: own.offset, zone_or_output_id: kitchen.zone_id, kind: "play_now" })).ok, true);
  const file = await nowPlaying("Album One");
  assert.equal(file.source, undefined, "a file of the library: no service " + JSON.stringify(file));
  assert.equal((await api("play", { offset: q1.offset, zone_or_output_id: kitchen.zone_id, kind: "play_now" })).ok, true);
  const streamed = await nowPlaying("Q Album");
  assert.equal(streamed.source, "qobuz", "a Qobuz track: its service " + JSON.stringify(streamed));

  if (!findBrowser() && !process.env.CI) { t.diagnostic("no Chromium or Chrome: the page not looked at"); return; }
  const b = await Browser.launch({ width: 390, height: 844, mouse: false });
  try {
    const page = await b.page(B + "/", { cookies: [{ name: "musicd_session", value: token, url: B }], init: `localStorage.setItem("rra-zone", ${JSON.stringify(kitchen.zone_id)});` });
    const r = await page.eval(LOOK);
    assert.deepEqual(page.errors, []);
    const near = (got, want, what) => assert.ok(got != null && Math.abs(got - want) < 0.012, `${what}: ${got} (want ${want.toFixed(4)})`);
    // The mini player: a tile's proportion, at its cover's top right.
    assert.ok(r.mini, "the mini player's cover wears the mark " + JSON.stringify(r.debug));
    assert.equal(r.mini.source, "qobuz");
    near(r.mini.chip, 22 / 120, "mini player chip"); near(r.mini.top, 6 / 120, "mini player inset from the top"); near(r.mini.right, 6 / 120, "from the right");
    // Now playing: the album page's, from the picture's own corner.
    assert.ok(r.np, "Now playing's cover wears the mark");
    assert.equal(r.np.source, "qobuz");
    near(r.np.chip, 28 / 275, "Now playing chip"); near(r.np.top, 8 / 275, "Now playing inset from the top"); near(r.np.right, 8 / 275, "from the right");
    // The album page: the Qobuz album's sleeve at its top right, the page's proportion; the library's none; Now playing's own not over it.
    assert.ok(r.qAlbum.page, "the Qobuz album's sleeve wears the mark " + JSON.stringify(r.qAlbum));
    assert.equal(r.qAlbum.page.source, "qobuz");
    near(r.qAlbum.page.chip, 28 / 275, "album page chip"); near(r.qAlbum.page.top, 8 / 275, "album page inset from the top"); near(r.qAlbum.page.right, 8 / 275, "from the right");
    assert.equal(r.qAlbum.npMarkShown, false, "Now playing's mark is not on an album's page");
    assert.equal(r.ownAlbum.page, null, "a file of the library wears none");
    // A Qobuz album as the browser's (and the search's) tile: the tiles' chip at the top right, keyed; the + at the bottom right.
    assert.ok(r.tile, "the service's tile wears the mark");
    assert.equal(r.tile.source, "qobuz");
    assert.ok(r.tile.top > 0 && r.tile.top < 0.08 && r.tile.right > 0 && r.tile.right < 0.08, "at its top right " + JSON.stringify(r.tile));
    assert.equal(r.tileKey, "service-browser.album-source");
    assert.equal(r.favBottomRight, true, "its + moved under the mark, to the bottom right");
    assert.deepEqual(r.pick, { source: "qobuz", key: "home.pick-source" }, "a Smart Pick of Qobuz's wears it");
  } finally { await b.close(); }
});
