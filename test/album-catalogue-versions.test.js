"use strict";
/*
 * An album's versions on Qobuz the library hasn't (item 555, LibraryRoutes.CatalogueVersions.cs): the same album by the
 * same act, its title without its version's words ("Album One (Deluxe Edition)" is "Album One"); another album of the
 * act's, or one of its title by another act, left out. ⊕ (POST /api/qobuz/favorite) makes one a favourite, so it is in
 * the library, one of the album's versions, and the Versions tab lists it there instead; ⊖ (unfavorite) takes it off.
 */
const ports = require("./ports");
const test = require("node:test");
const assert = require("node:assert");
const path = require("path");
const { haveFfmpeg, makeLibrary } = require("./fixtures");
const { FakeQobuz } = require("./fake-qobuz");
const { signIn } = require("./auth-helper");
const { createServer, built } = require("./server");
const { Browser, findBrowser } = require("./browser-harness");

const skip = built() || (!haveFfmpeg() && "ffmpeg is not installed");
const PORT = ports.port(), B = "http://127.0.0.1:" + PORT;
async function until(fn, ms = 30000, what = "") {
  const t0 = Date.now();
  for (;;) {
    const v = await Promise.resolve().then(fn).catch(() => null);
    if (v) return v;
    if (Date.now() - t0 > ms) throw new Error("timed out waiting" + (what ? " for " + what : ""));
    await new Promise(r => setTimeout(r, 150));
  }
}

test("an album's versions on Qobuz: the same album, ⊕ adds one to the library's versions, ⊖ takes it off", { skip, timeout: 120000 }, async () => {
  const lib = makeLibrary();
  const file = path.join(lib.music, "Artist A", "Album One", "01 Song 1.flac");
  const al = (id, title, artist, tracks = 3) => ({ id, title, artist, year: 2001, rate: 96000, bits: 24,
    tracks: Array.from({ length: tracks }, (_, i) => ({ id: id * 10 + i, title: "Song " + (i + 1), file, duration: 3 })) });
  const qobuz = new FakeQobuz({ albums: [al(3001, "Album One (Deluxe Edition)", "Artist A", 5), al(3002, "Album One", "Artist A"),
    al(3003, "Another One", "Artist A"), al(3004, "Album One", "Someone Else")] });
  await qobuz.start();
  const srv = createServer({ port: PORT, musicDir: lib.music, dataDir: lib.data, serverIp: "127.0.0.1", upnpMulticast: false, identify: false,
    qobuzBaseUrl: qobuz.base, qobuzSyncDelayMs: 100000 });
  try {
    await srv.start();
    const H = { Authorization: "Bearer " + await signIn(B), "Content-Type": "application/json" };
    const api = async (p, body) => {
      const r = await fetch(B + "/api/" + p, body ? { method: "POST", headers: H, body: JSON.stringify(body) } : { headers: H });
      return Object.assign({ status: r.status }, await r.json().catch(() => ({})));
    };
    await until(async () => { const st = await api("status"); return st.scan && st.scan.last && !st.scan.running; }, 30000, "the scan");
    const one = (await api("library/albums?count=50")).albums.find(a => a.title === "Album One");
    assert.deepEqual((await api("album/versions/catalogue?offset=" + one.offset)).versions, [], "no service signed in: none");
    assert.equal((await api("settings/qobuz/signin", { username: "tester@example.com", password: "pw" })).status, 200);
    // Its library shown (Settings → Qobuz): an album added is one of the library's, so one of Album One's versions.
    assert.equal((await api("settings/qobuz", { import: true })).status, 200);

    const cat = (await api("album/versions/catalogue?offset=" + one.offset)).versions;
    assert.deepEqual(cat.map(v => [v.service, v.from, v.id, v.title, v.tracks, v.quality, v.favourite]).sort(),
      [["qobuz", "Qobuz", "3001", "Album One (Deluxe Edition)", 5, "24/96", false], ["qobuz", "Qobuz", "3002", "Album One", 3, "24/96", false]],
      "the same album, version words or not; another of the act's, and the title by another act, left out");

    // ⊕: a favourite, so in the library, one of Album One's versions; the catalogue's list no longer has it.
    assert.equal((await api("qobuz/favorite", { album_id: "3001" })).ok, true);
    await until(async () => ((await api("album?offset=" + one.offset)).versions || []).some(v => v.from === "Qobuz"), 30000, "the Qobuz version in Versions");
    const after = (await api("album/versions/catalogue?offset=" + one.offset)).versions;
    assert.deepEqual(after.map(v => v.id), ["3002"], "the one added is the library's version now");

    // ⊖: taken off, the catalogue lists it again.
    assert.equal((await api("qobuz/unfavorite", { album_id: "3001" })).ok, true);
    await until(async () => !((await api("album?offset=" + one.offset)).versions || []).some(v => v.from === "Qobuz"), 30000, "the Qobuz version gone");
    const back = (await api("album/versions/catalogue?offset=" + one.offset)).versions;
    assert.deepEqual(back.map(v => v.id).sort(), ["3001", "3002"]);
    assert.deepEqual(back.map(v => v.favourite), [false, false], "let go: not a favourite, though its row is kept");

    // The page (album-catalogue-versions.js): Album One's own row, then Qobuz's two, each ⊕; ⊕ tapped makes it the
    // library's version with its ⊖; ⊖ tapped takes it off. Skipped where no Chromium or Chrome is found.
    if (!findBrowser() && !process.env.CI) return;
    const b = await Browser.launch({ width: 412, height: 915 });
    try {
      const page = await b.page(B + "/", { cookies: [{ name: "musicd_session", value: H.Authorization.slice(7), url: B }] });
      const r = await page.eval(`(async () => {
        const sleep = ms => new Promise(r => setTimeout(r, ms));
        const until = async (fn, ms = 20000) => { const t0 = Date.now(); for (;;) { const v = fn(); if (v) return v; if (Date.now() - t0 > ms) return null; await sleep(50); } };
        await until(() => typeof openAlbum === "function" && typeof drawCatalogueVersions === "function");
        openAlbum(${JSON.stringify({ offset: one.offset, title: one.title, subtitle: one.subtitle, image_key: one.image_key })}, { filter: null });
        const rows = () => [...document.querySelectorAll("#album-versions-pane .album-version-row")];
        await until(() => rows().filter(x => x.matches('[data-parity~="album.version-catalogue"]')).length === 2);
        const out = { first: rows().map(x => [x.dataset.parity, x.querySelector(".album-version-name").textContent, (x.querySelector(".album-version-fav") || {}).textContent || ""]),
          count: document.querySelector("#album-versions-pane .album-versions-count").textContent,
          tab: (document.querySelector('[data-album-tab="versions"] .album-tab-count') || {}).textContent };
        const deluxe = rows().find(x => /Deluxe/.test(x.textContent));
        deluxe.querySelector('[data-parity~="album.version-add"]').click();
        await until(() => rows().some(x => x.matches('[data-parity~="album.version"]') && x.querySelector('[data-parity~="album.version-remove"]')), 30000);
        out.after = rows().map(x => [x.dataset.parity, (x.querySelector(".album-version-fav") || {}).textContent || ""]);
        rows().find(x => x.querySelector('[data-parity~="album.version-remove"]')).querySelector('[data-parity~="album.version-remove"]').click();
        await until(() => rows().filter(x => x.matches('[data-parity~="album.version-catalogue"]')).length === 2, 30000);
        out.back = rows().length;
        return out;
      })()`);
      assert.deepEqual(r.first.map(x => x[0]), ["album.version", "album.version-catalogue", "album.version-catalogue"], "its own row, then Qobuz's");
      assert.equal(r.first[0][1], "Album One");
      assert.deepEqual(r.first.slice(1).map(x => x[2]), ["⊕", "⊕"]);
      assert.deepEqual([r.count, r.tab], ["3 versions", "3"]);
      assert.ok(r.after.some(x => x[0] === "album.version" && x[1] === "⊖"), "added: the library's version, with its ⊖: " + JSON.stringify(r.after));
      assert.equal(r.back, 3, "taken off: Qobuz's two again under the album's own row");
    } finally { await b.close(); }
  } finally { await srv.stop(); await qobuz.stop(); }
});
