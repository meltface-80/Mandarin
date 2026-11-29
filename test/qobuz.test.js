"use strict";
/*
 * Qobuz (v0.6.23), against a fake Qobuz on loopback (test/fake-qobuz.js)
 * and the fake Sonos household:
 *   - signing in keeps the token, never the password; a wrong one is refused;
 *   - favourites and purchases become albums in the library, every one;
 *     one no longer a favourite goes back to transient (off the walls);
 *   - playing a Qobuz album to a room: the stream is asked for with a signed
 *     request, fetched into the transcode cache (copied as it comes at CD
 *     quality; a hi-res one Sonos can't take as it is asked for at CD and
 *     passed on as it comes, never downsampled: item 561b), and the room gets
 *     FLAC; the next track is made ready behind it;
 *   - every play is reported: Start when the device fetches, End when the
 *     next track starts;
 *   - an album played from the browser without being kept is reachable by
 *     id but not on the walls; signed out, nothing streams.
 */
const ports = require("./ports");
const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const path = require("path");
const { haveFfmpeg, makeLibrary, probe } = require("./fixtures");
const { FakeHousehold } = require("./fake-sonos");
const { FakeQobuz } = require("./fake-qobuz");
const { signIn } = require("./auth-helper");
const { Browser, findBrowser } = require("./browser-harness");

const skip = !haveFfmpeg() && "ffmpeg is not installed";
const PORT = ports.port(), B = "http://127.0.0.1:" + PORT;
const sleep = ms => new Promise(r => setTimeout(r, ms));
async function until(fn, ms = 15000) {
  const t0 = Date.now();
  for (;;) {
    const v = await Promise.resolve().then(fn).catch(() => null);
    if (v) return v;
    if (Date.now() - t0 > ms) throw new Error("timed out waiting");
    await sleep(100);
  }
}

test("Qobuz: sign in, the library, playing with reports, transient albums", { skip, timeout: 180000 }, async (t) => {
  const lib = makeLibrary();
  const cdFiles = [1, 2, 3].map(i => path.join(lib.music, "Artist A", "Album One", `0${i} Song ${i}.flac`));
  const hiFiles = [1, 2].map(i => path.join(lib.music, "Artist B", "Hi Res", `0${i} Hi ${i}.flac`));
  const qobuz = new FakeQobuz({ art: path.join(lib.music, "Artist A", "Album One", "cover.jpg"), albums: [
    { id: 1001, title: "Q Album", artist: "Q Artist", year: 2021, rate: 44100, bits: 16, tracks: cdFiles.map((f, i) => ({ id: 5001 + i, title: "Q Song " + (i + 1), file: f, duration: 3 })) },
    { id: 1002, title: "Q Hi-Res", artist: "Q Artist", year: 2022, rate: 96000, bits: 24, tracks: hiFiles.map((f, i) => ({ id: 6001 + i, title: "Q Hi " + (i + 1), file: f, duration: 4 })) },
    { id: 1003, title: "Q Other", artist: "Someone Else", year: 2020, rate: 44100, bits: 16, tracks: [{ id: 7001, title: "Q Other 1", file: cdFiles[0], duration: 3 }] },
    // Never favourited, never played: only the catalogue knows it (the search from Home finds it).
    { id: 1004, title: "Whitney", artist: "Whitney Houston", year: 1987, rate: 44100, bits: 16, tracks: [{ id: 8001, title: "W 1", file: cdFiles[1], duration: 3 }] }
  ], playlists: [{ id: 9001, name: "Road trip", tracks: [5002, 7001] }] });
  await qobuz.start();
  qobuz.favourites.add("1001");
  qobuz.purchases.add("1002");
  qobuz.favouriteTracks.add("6002");
  const house = new FakeHousehold();
  await house.start();
  const { createServer } = require("./server");
  const srv = createServer({ port: PORT, musicDir: lib.music, dataDir: lib.data, serverIp: "127.0.0.1", sonosHosts: [ports.host(0)],
    upnpMulticast: false, identify: false, qobuzBaseUrl: qobuz.base, qobuzSyncDelayMs: 100000 });
  const ctx = await srv.start();
  const token = await signIn(B);
  const H = { Authorization: "Bearer " + token, "Content-Type": "application/json" };
  const api = async (p, body, method) => {
    const r = await fetch(B + "/api/" + p, body || method ? { method: method || "POST", headers: H, body: JSON.stringify(body || {}) } : { headers: H });
    return Object.assign({ status: r.status }, await r.json().catch(() => ({})));
  };
  try {
    await until(async () => (await api("status")).index_count === 3);
    const kitchen = await until(async () => (await api("zones")).zones.find(z => z.display_name === "Kitchen"));
    const room = house.room("Kitchen");

    await t.test("signing in", async () => {
      const before = await api("settings/qobuz");
      assert.equal(before.connected, false);
      assert.equal((await api("qobuz/search?q=q")).status, 401, "nothing to browse with before signing in");
      const bad = await api("settings/qobuz/signin", { username: "tester@example.com", password: "wrong" });
      assert.equal(bad.status, 401);
      const ok = await api("settings/qobuz/signin", { username: "tester@example.com", password: "pw" });
      assert.equal(ok.status, 200, JSON.stringify(ok));
      assert.equal(ok.connected, true);
      assert.equal(ok.user.login, "tester@example.com");
      assert.equal(ok.subscription, "Studio");
      assert.equal(ok.hires, true);
      const kept = ctx.db.setting("qobuz");
      assert.equal(kept.token, qobuz.token);
      assert.equal(JSON.stringify(kept).includes("pw"), false, "the password is not kept");
    });

    await t.test("favourites and purchases into the library", async () => {
      // Off until switched on (v0.7.10): signing in brings nothing in.
      const st = await api("settings/qobuz");
      assert.equal(st.import, false, "the switch starts off");
      assert.equal(st.last_import, null, "no import on signing in");
      assert.equal((await api("settings/qobuz/import", {})).status, 409, "nor Update library now while off");
      const on = await api("settings/qobuz", { import: true });
      assert.equal(on.import, true);
      await until(async () => !(await api("settings/qobuz")).importing, 30000);
      const r = await api("settings/qobuz/import", {});
      assert.equal(r.status, 200, JSON.stringify(r));
      assert.equal(r.result.albums, 2);
      const albums = (await api("library/albums?sort=album")).albums;
      const q1 = albums.find(a => a.title === "Q Album"), q2 = albums.find(a => a.title === "Q Hi-Res");
      assert.ok(q1 && q2, "both on the walls: " + albums.map(a => a.title).join(", "));
      assert.equal(q1.source, "qobuz");
      assert.equal(q1.quality, "16/44.1");
      assert.equal(q2.quality, "24/96");
      assert.equal(q2.hires, true);
      assert.equal(albums.length, 5, "beside the three of your own");
      // Qobuz's playlists and favourite tracks: nothing of them brought in (the playlists were taken out).
      assert.equal("playlists" in r.result, false, JSON.stringify(r.result));
      assert.equal(ctx.db.raw.prepare("SELECT 1 FROM albums WHERE key = 'qobuz:1003'").get(), undefined, "a playlist's album not brought in");
      assert.equal(ctx.db.setting("userPlaylists", null), null, "no playlist made");
      // Nothing stale while everything is wanted.
      const cu = await api("library/cleanup");
      assert.deepEqual(cu, { status: 200, files: { albums: 0, tracks: 0, folders: 0 }, qobuz: { albums: 0, signed_in: true }, tidal: { albums: 0, signed_in: false } });
      const page = await api("album?offset=" + q1.offset);
      assert.deepEqual(page.tracks.map(x => x.title), ["Q Song 1", "Q Song 2", "Q Song 3"]);
      assert.equal(page.album.source, "qobuz");
      // Its cover came from Qobuz.
      const img = await fetch(B + "/api/image/" + encodeURIComponent(q1.image_key) + "?size=100", { headers: H });
      assert.equal(img.status, 200);
      // A scan leaves them alone.
      await api("scan", {}, "POST");
      await until(async () => !(await api("status")).library_importing);
      assert.equal((await api("library/albums?sort=album")).albums.filter(a => a.source === "qobuz").length, 2);
      // The search page finds them, and the catalogue beside them.
      const s = await api("search?q=Q+Album");
      assert.ok(s.results.some(a => a.title === "Q Album"));
    });

    await t.test("playing to a room: signed asks, the cache, FLAC to the room, reports", async () => {
      const q1 = (await api("library/albums?sort=album")).albums.find(a => a.title === "Q Album");
      const r = await api("play", { offset: q1.offset, zone_or_output_id: kitchen.zone_id, kind: "play_now" });
      assert.equal(r.ok, true, JSON.stringify(r));
      await until(() => room.queue.length === 3);
      const f = await until(() => room.fetches.find(x => x.done));
      assert.equal(f.status, 200);
      assert.equal(f.type, "audio/flac");
      assert.deepEqual(probe(f.body), { rate: 44100, channels: 2, bits: 16 }, "CD quality as it comes");
      assert.ok(qobuz.fileUrlCalls.length >= 1 && qobuz.fileUrlCalls.every(c => c.sig_ok), "every ask signed");
      assert.equal(qobuz.fileUrlCalls[0].format_id, 6, "CD quality asked for a CD track");
      assert.ok(fs.readdirSync(path.join(lib.data, "transcode")).some(n => n.endsWith(".flac")), "in the cache");
      const st = await until(async () => { const z = (await api("zone-state?zone=" + kitchen.zone_id)).zone; return z && z.state === "playing" && z.now_playing && z; });
      assert.equal(st.now_playing.line1, "Q Song 1");
      assert.equal(st.now_playing.line3, "Q Album");
      // Reported: Start for the first track; End for it once the second starts.
      await until(() => qobuz.reports.some(x => x.which === "start" && x.event.track_id === 5001));
      const start = qobuz.reports.find(x => x.which === "start");
      assert.equal(start.event.user_id, 4242);
      assert.equal(start.event.credential_id, 77);
      assert.equal(start.event.intent, "streaming");
      assert.equal(start.event.local, false);
      assert.equal(start.event.format_id, 6);
      // The next track was made ready behind it (the fake room fetches only when told to move on).
      await until(() => qobuz.fetches.length >= 2);
      // It plays a while first: the end report says how long.
      await sleep(1200);
      await api("control", { zone_or_output_id: kitchen.zone_id, command: "next" });
      await until(() => qobuz.reports.some(x => x.which === "end" && x.event.track_id === 5001), 20000);
      const end = qobuz.reports.find(x => x.which === "end" && x.event.track_id === 5001);
      assert.ok(end.event.duration >= 1 && end.event.duration <= 3, "how long it was on: " + end.event.duration);
      await until(() => qobuz.reports.some(x => x.which === "start" && x.event.track_id === 5002));
    });

    await t.test("a hi-res album to a Sonos room: CD asked for (24/96 isn't for Sonos as it is), passed on as it comes (item 561b)", async () => {
      const q2 = (await api("library/albums?sort=album")).albums.find(a => a.title === "Q Hi-Res");
      qobuz.fileUrlCalls.length = 0;
      room.fetches.length = 0;
      await api("play", { offset: q2.offset, zone_or_output_id: kitchen.zone_id, kind: "play_now" });
      await until(() => room.fetches.find(x => x.done));
      assert.equal(qobuz.fileUrlCalls[0].format_id, 6, "CD: Qobuz gives its hi-res or CD, nothing between, and 24/96 would be converted down");
      // (The fake serves the file whatever is asked: what the server says it did is what is checked.)
      const id = qobuz.fileUrlCalls[0].track_id;
      assert.ok(ctx.logs.some(l => new RegExp(`\\[stream\\] ${id}: .*→ FLAC 16/44\\.1 kHz \\(as it comes\\)`).test(l)), ctx.logs.filter(l => l.includes("[stream] " + id)).join(" | "));
    });

    await t.test("the browser: search, an album's tracks, played without being kept", async () => {
      const s = await api("qobuz/search?q=other");
      assert.equal(s.connected, true);
      assert.deepEqual(s.albums.map(a => a.title), ["Q Other"]);
      assert.equal(s.albums[0].favourited, false);
      const d = await api("qobuz/album?id=1003");
      assert.deepEqual(d.tracks.map(x => x.title), ["Q Other 1"]);
      assert.equal(d.offset == null, true, "not in the library: nothing brought it in");
      const p = await api("qobuz/play", { album_id: "1003", zone_or_output_id: kitchen.zone_id, kind: "play_now" });
      assert.equal(p.ok, true, JSON.stringify(p));
      const st = await until(async () => { const z = (await api("zone-state?zone=" + kitchen.zone_id)).zone; return z && z.now_playing && z.now_playing.line3 === "Q Other" && z; });
      assert.equal(st.now_playing.line1, "Q Other 1");
      // Reachable by id (its page opens), off the walls.
      assert.equal((await api("album?offset=" + p.offset)).album.title, "Q Other");
      assert.equal((await api("library/albums?sort=album")).albums.some(a => a.title === "Q Other"), false, "transient: not on the walls");
      assert.equal((await api("library/cleanup")).qobuz.albums, 1, "played, not kept: stale (no playlist holds it)");
      // Favourited: kept, on the walls — and on Qobuz; the page's plus knows.
      assert.equal((await api("qobuz/state?album_id=1003")).favourite, false);
      await api("qobuz/favorite", { album_id: "1003" });
      assert.ok(qobuz.favourites.has("1003"));
      assert.equal((await api("qobuz/state?album_id=1003")).favourite, true);
      assert.equal((await api("album?offset=" + p.offset)).album.qobuz_id, "1003");
      assert.equal((await api("album?offset=" + p.offset)).album.qobuz_favourite, true, "the page knows it is a favourite");
      assert.equal((await api("library/albums?sort=album")).albums.some(a => a.title === "Q Other"), true);
      await api("qobuz/unfavorite", { album_id: "1003" });
      assert.equal((await api("library/albums?sort=album")).albums.some(a => a.title === "Q Other"), false);
    });

    // The favourites watched (v0.7.3): a change made in the Qobuz app — a
    // favourite added or removed there — follows here on the next look,
    // without an import; and the page says why an album is in the library.
    await t.test("the watch: favourites changed on Qobuz follow here; the page says why an album is here", async () => {
      const q1 = (await api("library/albums?sort=album")).albums.find(a => a.title === "Q Album");
      const q2 = (await api("library/albums?sort=album")).albums.find(a => a.title === "Q Hi-Res");
      const why1 = (await api("album?offset=" + q1.offset)).album.service_why, why2 = (await api("album?offset=" + q2.offset)).album.service_why;
      assert.equal(why1.kept, "favourite", JSON.stringify(why1));
      assert.equal(why2.kept, "purchase", JSON.stringify(why2));
      // Added in the Qobuz app: the watch brings it in, kept as a favourite.
      qobuz.favourites.add("1003");
      const w = await api("services/watch", {});
      assert.equal(w.changed, true, JSON.stringify(w));
      assert.deepEqual(w.services.qobuz, { added: 1, dropped: 0, failed: 0, changed: true });
      const other = (await api("library/albums?sort=album")).albums.find(a => a.title === "Q Other");
      assert.ok(other, "on the walls after the watch");
      assert.equal((await api("album?offset=" + other.offset)).album.service_why.kept, "favourite");
      assert.equal((await api("services/watch", {})).changed, false, "looked at within 15 s: nothing to do");
      // Removed in the Qobuz app: off the walls on the next look, its page still reachable.
      qobuz.favourites.delete("1003");
      const watch = async () => (await ctx.internal("/internal/jobs/watch")).services.qobuz;
      const w2 = await watch();
      assert.deepEqual(w2, { added: 0, dropped: 1, failed: 0, changed: true });
      assert.equal((await api("library/albums?sort=album")).albums.some(a => a.title === "Q Other"), false);
      const whyGone = (await api("album?offset=" + other.offset)).album.service_why;
      assert.equal(whyGone.kept, null); assert.equal("held" in whyGone, false, "no playlist holds it: " + JSON.stringify(whyGone));
      // Nothing changed: the watch says so and touches nothing.
      assert.deepEqual(await watch(), { added: 0, dropped: 0, failed: 0, changed: false });
      // Removed in the Qobuz app and its page opened here before any look: the
      // page's "not in your favourites" is what the library goes by, at once.
      qobuz.favourites.add("1003");
      await watch();
      assert.ok((await api("library/albums?sort=album")).albums.some(a => a.title === "Q Other"));
      qobuz.favourites.delete("1003");
      await ctx.restart(token);   // the minute's cache of the ids gone, as a minute passing would
      const pg = await api("album?offset=" + other.offset);
      assert.equal(pg.album.service_favourite, false);
      assert.equal(pg.album.service_why.kept, null, "no longer kept: " + JSON.stringify(pg.album.service_why));
      assert.equal((await api("library/albums?sort=album")).albums.some(a => a.title === "Q Other"), false, "off the walls as the page says");
      // An import while the listing still has it (a cached page, a lagging
      // service) goes by the ids asked for now: still let go.
      // The listing cached with it in, by the server that imports (the C# server's from v0.8.45).
      qobuz.favourites.add("1003");
      assert.equal((await api("settings/qobuz/import", {})).status, 200);
      qobuz.favourites.delete("1003");
      const imp = await api("settings/qobuz/import", {});
      assert.equal(imp.result.dropped, 1, "the listing's page still lists it, so it is imported again, and the ids let it go: " + JSON.stringify(imp.result));
      assert.equal((await api("library/albums?sort=album")).albums.some(a => a.title === "Q Other"), false, "…but the ids say it is gone, and it is off the walls");
    });

    // Removed from the favourites on the album's page (v0.7.3): the page
    // closes and the tile is off the Library wall at once.
    await t.test("the page: Remove from Qobuz favourites closes the album and takes its tile off the wall", { skip: !findBrowser() && !process.env.CI && "no Chromium or Chrome (set CHROME_PATH)" }, async () => {
      await api("qobuz/favorite", { album_id: "1003" });
      const b = await Browser.launch({ width: 390, height: 844 });
      let r, held, after;
      // Qobuz's answer to the removal held back: the page is seen before it,
      // then timed from it (a busy machine's round trip isn't the page's).
      const release = qobuz.hold("favorite/delete");
      try {
        const page = await b.page(B + "/", { cookies: [{ name: "musicd_session", value: token, url: B }] });
        r = await page.eval(`(async () => {
          const sleep = ms => new Promise(r => setTimeout(r, ms));
          const $ = id => document.getElementById(id);
          const until = async (f, ms = 8000) => { const t0 = Date.now(); for (;;) { const v = f(); if (v) return v; if (Date.now() - t0 > ms) return null; await sleep(50); } };
          const out = {};
          await until(() => document.querySelector("#home-view .album"));
          window.__showLibraryWall();
          const tile = await until(() => [...document.querySelectorAll("#album-grid .album")].find(t => t.querySelector(".album-title").textContent === "Q Other"));
          out.on_wall = !!tile;
          tile.click();
          const modal = $("album-modal");
          await until(() => !modal.classList.contains("hidden") && $("modal-title").textContent === "Q Other");
          const item = await until(() => [...modal.querySelectorAll(".overflow-menu .sel-menu-item")].find(x => x.textContent === "Remove from Qobuz favourites"));
          out.why = await until(() => $("modal-why-note") && $("modal-why-note").textContent);
          // When the page closed and the tile went, noted as they happen.
          const seen = window.__removed = {};
          (async () => {
            await until(() => modal.classList.contains("hidden"), 60000); seen.closed = Date.now();
            await until(() => ![...document.querySelectorAll("#album-grid .album")].some(t => t.querySelector(".album-title").textContent === "Q Other"), 60000); seen.gone = Date.now();
            seen.wall_shown = !$("album-grid").classList.contains("hidden");
          })();
          item.click();
          return out;
        })()`);
        // The removal at Qobuz, waiting: the page is still open.
        await until(() => qobuz.parked["favorite/delete"] >= 1);
        // A window: while Qobuz hasn't answered, the page must stay as it is.
        await sleep(300);
        held = await page.eval(`({ open: !document.getElementById("album-modal").classList.contains("hidden"), closed: !!window.__removed.closed })`);
        const t0 = Date.now();
        release();
        after = await page.eval(`(async () => { const t0 = Date.now(); while (!window.__removed.gone && Date.now() - t0 < 30000) await new Promise(r => setTimeout(r, 50)); return window.__removed; })()`);
        after.closed_in_ms = after.closed ? after.closed - t0 : null;
        after.gone_in_ms = after.gone ? after.gone - t0 : null;
        assert.deepEqual(page.errors, []);
      } finally { release(); await b.close(); }
      assert.equal(r.on_wall, true, "a favourite is on the Library wall");
      assert.match(r.why, /^In your library as a Qobuz favourite/, r.why);
      assert.deepEqual(held, { open: true, closed: false }, "open until Qobuz has answered");
      assert.ok(after.closed_in_ms != null && after.closed_in_ms < 2000, "the page closed " + after.closed_in_ms + " ms after Qobuz answered");
      assert.ok(after.gone_in_ms != null && after.gone_in_ms < 2000, "the tile was gone " + after.gone_in_ms + " ms after Qobuz answered");
      assert.equal(after.wall_shown, true);
      assert.equal(qobuz.favourites.has("1003"), false, "and it is gone from Qobuz itself");
    });

    await t.test("the browser on the page: an album grid, + / ✓ on the covers, a tap opens the album's page", { skip: !findBrowser() && !process.env.CI && "no Chromium or Chrome (set CHROME_PATH)" }, async () => {
      const b = await Browser.launch({ width: 390, height: 844 });
      let r;
      try {
        const page = await b.page(B + "/", { cookies: [{ name: "musicd_session", value: token, url: B }] });
        r = await page.eval(`(async () => {
          const sleep = ms => new Promise(r => setTimeout(r, ms));
          const $ = id => document.getElementById(id);
          const until = async (f, ms = 8000) => { const t0 = Date.now(); for (;;) { const v = f(); if (v) return v; if (Date.now() - t0 > ms) return null; await sleep(50); } };
          const out = {};
          await until(() => !$("qobuz-toggle").classList.contains("hidden"));
          $("qobuz-toggle").click();
          await until(() => !$("qobuz-overlay").classList.contains("hidden"));
          document.querySelector('#qobuz-tabs [data-qtab="best-sellers"]').click();
          const list = $("qobuz-nr-list");
          await until(() => list.querySelectorAll(".album.qobuz-tile").length >= 3);
          out.grid = list.classList.contains("album-grid");
          const tiles = [...list.querySelectorAll(".album.qobuz-tile")];
          out.tiles = tiles.map(t => t.querySelector(".album-title").textContent + " | " + t.querySelector(".album-artist").textContent + " | " + t.querySelector(".qobuz-tile-fav").textContent);
          out.art = tiles.every(t => t.querySelector(".album-art-wrap img"));
          out.columns = getComputedStyle(list).gridTemplateColumns.split(" ").length;
          const other = tiles.find(t => t.querySelector(".album-title").textContent === "Q Other");
          other.click();
          const modal = $("album-modal");
          await until(() => !modal.classList.contains("hidden") && $("modal-title").textContent === "Q Other");
          out.page_title = $("modal-title").textContent;
          out.under = $("qobuz-overlay").classList.contains("is-under");
          out.page_above = parseInt(getComputedStyle(modal).zIndex) > parseInt(getComputedStyle($("qobuz-overlay")).zIndex);
          await until(() => modal.querySelectorAll(".overflow-menu .sel-menu-item").length);
          out.page_menu = [...modal.querySelectorAll(".overflow-menu .sel-menu-item")].map(b => b.textContent);
          modal.querySelector("[data-close]").click();
          await until(() => modal.classList.contains("hidden"));
          await until(() => !$("qobuz-overlay").classList.contains("is-under") && !$("qobuz-overlay").classList.contains("hidden"));
          out.back_on_top = !$("qobuz-overlay").classList.contains("is-under") && !$("qobuz-overlay").classList.contains("hidden");
          out.tiles_kept = list.querySelectorAll(".album.qobuz-tile").length;
          return out;
        })()`);
        assert.deepEqual(page.errors, []);
      } finally { await b.close(); }
      assert.equal(r.grid, true, "the album grid the rest of the UI draws");
      assert.equal(r.columns, 3, "three columns on a phone");
      assert.deepEqual(r.tiles.sort(), ["Q Album | Q Artist | ✓", "Q Hi-Res | Q Artist | +", "Q Other | Someone Else | +", "Whitney | Whitney Houston | +"]);
      assert.equal(r.art, true);
      assert.equal(r.page_title, "Q Other", "a tap opens the album's own page");
      assert.equal(r.under, true); assert.equal(r.page_above, true, "over the browser");
      assert.ok(r.page_menu.includes("Add to Qobuz favourites"), "the ⋯ menu offers the Qobuz favourite: " + r.page_menu.join(", "));
      assert.equal(r.back_on_top, true, "closed, the browser is back where it was");
      assert.equal(r.tiles_kept, 4);
    });

    // The search from Home (v0.6.24): Qobuz's albums as tiles of the results,
    // its artists as chips, an album's page from a tile, the artist's albums
    // in the Qobuz browser from a chip.
    await t.test("the search from Home asks Qobuz: tiles, artist chips, the album's page", { skip: !findBrowser() && !process.env.CI && "no Chromium or Chrome (set CHROME_PATH)" }, async () => {
      const b = await Browser.launch({ width: 390, height: 844 });
      let r;
      try {
        const page = await b.page(B + "/", { cookies: [{ name: "musicd_session", value: token, url: B }] });
        r = await page.eval(`(async () => {
          const sleep = ms => new Promise(r => setTimeout(r, ms));
          const $ = id => document.getElementById(id);
          const until = async (f, ms = 10000) => { const t0 = Date.now(); for (;;) { const v = f(); if (v) return v; if (Date.now() - t0 > ms) return null; await sleep(50); } };
          const out = {};
          await until(() => typeof window.__runSearch === "function" && window.__serviceBrowsers && window.__serviceBrowsers.qobuz);
          await until(() => document.querySelector("#home-random .album, #home-today .album"));   // Home painted, as a person finds it
          // First an artist nowhere in the library: Qobuz alone answers, under no "No matches" banner.
          window.__runSearch("Whitney");
          const w0 = await until(() => document.querySelector(".ext-search-wrap"));
          out.catalogue_only = w0 ? [...w0.querySelectorAll(".album.qobuz-tile .album-title")].map(t => t.textContent) : null;
          out.catalogue_banner = !$("banner") || $("banner").classList.contains("hidden") ? "" : $("banner").textContent;
          out.catalogue_grid_shown = !!(w0 && w0.querySelector(".album.qobuz-tile") && w0.querySelector(".album.qobuz-tile").offsetParent);   // on screen
          { const tile = w0 && w0.querySelector(".album.qobuz-tile"); const g = w0 && w0.parentElement;
            out.dbg = tile ? { gridId: g.id, gridClass: g.className, gridDisp: getComputedStyle(g).display, tileDisp: getComputedStyle(tile).display, tileRect: tile.getBoundingClientRect().height, hiddenAncestor: (() => { let e = tile; while (e) { if (getComputedStyle(e).display === "none") return e.id || e.className; e = e.parentElement; } return null; })() } : null; }
          window.__runSearch("Someone Else");
          const wrap = await until(() => document.querySelector(".ext-search-wrap") && document.querySelector(".ext-search-wrap .qobuz-artist-chip") && [...document.querySelectorAll(".ext-search-wrap .qobuz-artist-chip")].some(c => c.textContent === "Someone Else") && document.querySelector(".ext-search-wrap"));
          if (!wrap) return { no_wrap: true };
          out.headers = [...wrap.querySelectorAll(".search-section-header")].map(h => h.textContent);
          out.tiles = [...wrap.querySelectorAll(".album.qobuz-tile")].map(t => t.querySelector(".album-title").textContent + " | " + t.querySelector(".qobuz-tile-fav").textContent);
          out.chips = [...wrap.querySelectorAll(".ext-search-artists .qobuz-artist-chip")].map(c => c.textContent);
          wrap.querySelector(".album.qobuz-tile").click();
          const modal = $("album-modal");
          await until(() => !modal.classList.contains("hidden") && $("modal-title").textContent === "Q Other");
          out.page_title = $("modal-title").textContent;
          out.overlay_hidden = $("qobuz-overlay").classList.contains("hidden");
          modal.querySelector("[data-close]").click();
          await until(() => modal.classList.contains("hidden"));
          out.results_kept = !!document.querySelector(".ext-search-wrap .album.qobuz-tile");
          out.kept_dbg = { wraps: document.querySelectorAll(".ext-search-wrap").length, grid_kids: document.getElementById("album-grid").children.length, grid_hidden: document.getElementById("album-grid").classList.contains("hidden"), active: window.__searchActive && window.__searchActive(), home: !document.getElementById("home-view").classList.contains("hidden"), input: document.getElementById("search-input").value };
          wrap.querySelector(".ext-search-artists .qobuz-artist-chip").click();
          await until(() => !$("qobuz-overlay").classList.contains("hidden") && !$("qobuz-artist-head").classList.contains("hidden"));
          out.artist_head = ($("qobuz-artist-head").textContent || "").includes("Artist A");   // the fake's artist page
          // The Library wall's filter asks the services too: letters no album here starts with.
          $("qobuz-overlay-close").click(); await until(() => $("qobuz-overlay").classList.contains("hidden"));
          $("topbar-back").click(); await until(() => !$("home-view").classList.contains("hidden"));
          $("home-library-title").click(); await until(() => document.querySelector(".topbar #library-controls:not(.hidden) .lib-filter-btn"));
          document.querySelector(".topbar .lib-filter-btn").click(); await until(() => document.querySelector(".topbar .lib-filter-input"));
          const lf = document.querySelector(".topbar .lib-filter-input");
          lf.value = "Whit"; lf.dispatchEvent(new Event("input", { bubbles: true }));
          const lw = await until(() => document.querySelector("#album-grid .ext-search-wrap .album.qobuz-tile"));
          out.library_filter = lw ? { title: lw.querySelector(".album-title").textContent, library_rows: document.querySelectorAll("#album-grid > .album").length } : null;
          return out;
        })()`);
        assert.deepEqual(page.errors, []);
      } finally { await b.close(); }
      assert.deepEqual(r.catalogue_only, ["Whitney"], "an album only the catalogue has is found from Home");
      assert.equal(r.catalogue_banner, "", "and no 'No matches' banner stays");
      assert.equal(r.catalogue_grid_shown, true, JSON.stringify(r.dbg));
      assert.ok(!r.no_wrap, "Qobuz answered the search");
      assert.ok(r.headers.includes("Qobuz"), r.headers.join(", "));
      assert.deepEqual(r.tiles, ["Q Other | +"], "its album as a tile, the favourite as +");
      assert.deepEqual(r.chips, ["Someone Else"], "its artist as a chip");
      assert.equal(r.page_title, "Q Other", "a tap opens the album's own page");
      assert.equal(r.overlay_hidden, true, "over the results, not the Qobuz browser");
      assert.equal(r.results_kept, true, "closed, the results are still there: " + JSON.stringify(r.kept_dbg));
      assert.equal(r.artist_head, true, "the chip opens the artist's albums in the Qobuz browser");
      assert.deepEqual(r.library_filter, { title: "Whitney", library_rows: 0 }, "the Library wall's filter brings the services' albums too");
    });

    // Rescan library (v0.6.24): the folder, then the services signed in with
    // the import on — a favourite added on Qobuz is in the library afterwards.
    await t.test("Rescan library goes on to Qobuz once the folder is scanned", async () => {
      const before = (await api("settings/qobuz")).last_import;
      qobuz.favourites.add("1003");
      const r = await api("library/rescan", {});
      assert.ok(["rebuilt", "fresh"].includes(r.status), r.status);
      assert.deepEqual(r.services, ["Qobuz"], "the answer names what follows");
      await until(async () => { const li = (await api("settings/qobuz")).last_import; return li && li.at !== (before && before.at); });
      await until(async () => (await api("library/albums?sort=album")).albums.some(a => a.title === "Q Other"));
      assert.equal((await api("settings/qobuz")).kept, 3, "the new favourite is kept after the rescan");
      qobuz.favourites.delete("1003");
      await api("settings/qobuz/import", {});
    });

    await t.test("an import after a restart fetches only what is new (v0.7.10)", async () => {
      // The answers cached in memory are gone after a restart; the albums kept are still here.
      await ctx.restart(token);
      const asked = [];
      const count = (req) => asked.push(req.url.split("?")[0]);
      qobuz.server.on("request", count);
      try {
        const r = await api("settings/qobuz/import", {});
        assert.equal(r.ok, true);
        assert.equal(r.result.fetched, 0, "every album already here and read this week: none fetched again");
        assert.ok(!asked.some(u => /album\/get$/.test(u)), "no album asked for: " + asked.join(" "));
        assert.ok(r.result.albums >= 1, "still every favourite and purchase kept");
      } finally { qobuz.server.off("request", count); }
    });

    await t.test("the import switched off: favourites and purchases leave the library at once; on again, they are back at once", async () => {
      const shown = async () => (await api("library/albums?sort=album")).albums.filter(a => a.source === "qobuz").length;
      const before = await shown();
      assert.ok(before >= 1, "Qobuz albums on the walls to begin with");
      const one = (await api("library/albums?sort=album")).albums.find(a => a.source === "qobuz");
      const found = async () => ((await api("search?q=" + encodeURIComponent(one.title))).results || []).filter(a => a.source === "qobuz").length;
      assert.ok(await found() >= 1, "found by search while on");
      // Stale before (Q Other, played from the browser and no longer kept): the same after.
      const staleBefore = (await api("library/cleanup")).qobuz.albums;
      const off = await api("settings/qobuz", { import: false });
      assert.equal(off.import, false);
      assert.equal(await shown(), 0, "off: none on the walls, straight away");
      assert.equal(await found(), 0, "nor in search");
      // Update library now brings nothing in while the switch is off.
      const now = await api("settings/qobuz/import", {});
      assert.equal(now.status, 409, "no import while off");
      assert.equal(await shown(), 0, "still none");
      // Clean up leaves them: hidden, not stale.
      assert.equal((await api("library/cleanup")).qobuz.albums, staleBefore, "hidden albums aren't stale");
      // On again: back straight away, every one, before any import.
      await api("settings/qobuz", { import: true });
      assert.equal(await shown(), before, "on: all back at once");
      await until(async () => !(await api("settings/qobuz")).importing, 30000);
    });

    await t.test("signed out: nothing streams, the walls keep nothing of Qobuz", async () => {
      const r = await api("settings/qobuz/signout", {});
      assert.equal(r.connected, false);
      assert.equal((await api("qobuz/search?q=q")).status, 401);
      // An End report for what was playing went out with the sign-out.
      assert.ok(qobuz.reports.filter(x => x.which === "end").length >= 2, JSON.stringify(qobuz.reports.map(x => x.which + ":" + x.event.track_id)));
      // Off the walls, the rows kept for the sign-in that follows.
      assert.equal((await api("library/albums?sort=album")).albums.some(a => a.source === "qobuz"), false);
      const q1 = ctx.db.raw.prepare("SELECT id FROM albums WHERE key = 'qobuz:1001'").get();
      assert.ok(q1, "the rows stay");
      const s = await fetch(B + "/stream/t" + ctx.db.raw.prepare("SELECT id FROM tracks WHERE album_id = ? ORDER BY disc_no, track_no").get(q1.id).id + ".flac", { headers: H });
      assert.notEqual(s.status, 200, "no stream without the account");
      // Clean up: signed out, every Qobuz album counts as stale; removed on request, plays kept.
      const cu = await api("library/cleanup");
      assert.equal(cu.qobuz.signed_in, false);
      assert.equal(cu.qobuz.albums, 3);
      const playsBefore = ctx.db.raw.prepare("SELECT COUNT(*) AS n FROM plays").get().n;
      const r2 = await api("library/cleanup", { kind: "qobuz" });
      assert.equal(r2.removed, 3, JSON.stringify(r2));
      assert.equal(ctx.db.raw.prepare("SELECT COUNT(*) AS n FROM albums WHERE key LIKE 'qobuz:%'").get().n, 0);
      assert.equal(ctx.db.raw.prepare("SELECT COUNT(*) AS n FROM plays").get().n, playsBefore, "plays stay");
      assert.equal(ctx.db.raw.prepare("SELECT COUNT(*) AS n FROM cache WHERE ns LIKE 'qobuz-%'").get().n, 0);
    });
  } finally {
    await srv.stop().catch(() => {});
    await house.stop();
    await qobuz.stop();
  }
});
