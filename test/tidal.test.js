"use strict";
/*
 * Tidal (v0.6.24), against a fake on loopback (test/fake-tidal.js): signing
 * in on "tidal.com" with a link and a code, the favourites into the library
 * (its playlists and favourite tracks not), a CD album played to a Sonos
 * room from one address, a hi-res album asked for at CD for the room (it
 * takes 24/48: item 561b), and from MPEG-DASH through the server where
 * 24/96 goes as it is (the rows corrected to what Tidal streams), a token
 * refreshed when it stops working, the browser, and signing out. Hi-res for
 * a sign-in by the authorisation code (item 561): the link and code's gets
 * CD, and is never asked for hi-res; a track Tidal gives at CD is that
 * track's word, never the account's.
 */
const ports = require("./ports");
const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const path = require("path");
const { haveFfmpeg, makeLibrary, probe } = require("./fixtures");
const { FakeHousehold } = require("./fake-sonos");
const { FakeTidal } = require("./fake-tidal");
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

test("Tidal: the device sign-in, the library, CD and hi-res (DASH) to a room, a refreshed token, signed out", { skip, timeout: 180000 }, async (t) => {
  const lib = makeLibrary();
  const cdFiles = [1, 2, 3].map(i => path.join(lib.music, "Artist A", "Album One", `0${i} Song ${i}.flac`));
  const hiFiles = [1, 2].map(i => path.join(lib.music, "Artist B", "Hi Res", `0${i} Hi ${i}.flac`));
  const tidal = new FakeTidal({ art: path.join(lib.music, "Artist A", "Album One", "cover.jpg"), albums: [
    { id: 2001, title: "T Album", artist: "T Artist", year: 2021, hires: false, tracks: cdFiles.map((f, i) => ({ id: 8001 + i, title: "T Song " + (i + 1), file: f, duration: 3 })) },
    { id: 2002, title: "T Hi-Res", artist: "T Artist", year: 2022, hires: true, tracks: hiFiles.map((f, i) => ({ id: 9001 + i, title: "T Hi " + (i + 1), file: f, duration: 4, rate: 96000 })) },
    { id: 2003, title: "T Other", artist: "Somebody Else", year: 2020, hires: false, tracks: [{ id: 9501, title: "T Other 1", file: cdFiles[0], duration: 3 }] }
  ], playlists: [{ uuid: "aaaa-bbbb", name: "Long drive", tracks: [8002, 9501] }] });
  await tidal.start();
  tidal.favourites.add("2001");
  tidal.favourites.add("2002");
  tidal.favouriteTracks.add("9002");
  const house = new FakeHousehold();
  await house.start();
  const { createServer } = require("./server");
  const srv = createServer({ port: PORT, musicDir: lib.music, dataDir: lib.data, serverIp: "127.0.0.1", sonosHosts: [ports.host(0)],
    upnpMulticast: false, identify: false, tidalBaseUrl: tidal.base, tidalAuthUrl: tidal.authBase, tidalImagesUrl: tidal.authBase + "/images/", qobuzSyncDelayMs: 100000 });
  const ctx = await srv.start();
  const token = await signIn(B);
  const H = { Authorization: "Bearer " + token, "Content-Type": "application/json" };
  const api = async (p, body, method) => {
    const r = await fetch(B + "/api/" + p, body || method ? { method: method || "POST", headers: H, body: JSON.stringify(body || {}) } : { headers: H });
    return Object.assign({ status: r.status }, await r.json().catch(() => ({})));
  };
  // A hi-res track's id here (item 561), once the favourites are in the library.
  const hiTrack = async () => ctx.db.raw.prepare("SELECT id FROM tracks WHERE path = 'tidal://track/9001'").get().id;
  try {
    await until(async () => (await api("status")).index_count === 3);
    const kitchen = await until(async () => (await api("zones")).zones.find(z => z.display_name === "Kitchen"));
    const room = house.room("Kitchen");

    await t.test("signing in with a link and a code", async () => {
      assert.equal((await api("settings/tidal")).connected, false);
      assert.equal((await api("tidal/search?q=t")).status, 401, "nothing to browse with before signing in");
      const p = await api("settings/tidal/signin", {});
      assert.equal(p.status, 200, JSON.stringify(p));
      assert.equal(p.connected, false);
      assert.equal(p.pending.url, "https://link.tidal.com/ABCDE");
      assert.equal(p.pending.code, "ABCDE");
      await until(() => tidal.polls >= 1);
      assert.equal((await api("settings/tidal")).connected, false, "still waiting for the person");
      assert.ok(tidal.polls >= 1, "asked Tidal whether it has happened");
      // The person signs in on tidal.com.
      tidal.approve();
      // Signed in first, the name and the subscription asked of Tidal a moment
      // after: waited for, not read in between (a race CI's runners lost).
      const ok = await until(async () => { const s = await api("settings/tidal"); return s.connected && s.subscription && s; });
      assert.equal(ok.user.login, "tester@example.com");
      assert.equal(ok.user.name, "Tess");
      assert.equal(ok.subscription, "HIFI_PLUS");
      assert.equal(ok.hires, true);
      assert.equal(ok.hires_signin, false, "a Hi-Res subscription, signed in for CD (item 561)");
      assert.equal(ok.pending, undefined);
      const kept = ctx.db.setting("tidal");
      assert.equal(kept.token.access, tidal.access);
      assert.equal(kept.token.refresh, tidal.refreshToken);
      assert.equal(kept.user.countryCode, "GB");
    });

    await t.test("favourites into the library, nothing of the playlists or favourite tracks", async () => {
      // Off until switched on (v0.7.10): signing in brought nothing in.
      const st = await api("settings/tidal");
      assert.equal(st.import, false, "the switch starts off");
      assert.equal(st.last_import, null, "no import on signing in");
      assert.equal((await api("library/albums?sort=album")).albums.filter(a => a.source === "tidal").length, 0, "nothing of Tidal on the walls");
      // Switched on: the import starts by itself.
      assert.equal((await api("settings/tidal", { import: true })).import, true);
      const r = await until(async () => { const s = await api("settings/tidal"); return !s.importing && s.last_import && s; });
      assert.equal(r.last_import.albums, 2);
      assert.equal("playlists" in r.last_import, false, JSON.stringify(r.last_import));
      const albums = (await api("library/albums?sort=album")).albums;
      const t1 = albums.find(a => a.title === "T Album"), t2 = albums.find(a => a.title === "T Hi-Res");
      assert.ok(t1 && t2, "both on the walls: " + albums.map(a => a.title).join(", "));
      assert.equal(t1.source, "tidal");
      assert.equal(t1.quality, "16/44.1");
      assert.equal(t2.hires, true);
      assert.equal(albums.length, 5, "beside the three of your own");
      assert.equal(ctx.db.raw.prepare("SELECT 1 FROM albums WHERE key = 'tidal:2003'").get(), undefined, "a playlist's album not brought in");
      assert.equal(ctx.db.setting("userPlaylists", null), null, "no playlist made");
      const cu = await api("library/cleanup");
      assert.deepEqual(cu.tidal, { albums: 0, signed_in: true });
      const page = await api("album?offset=" + t1.offset);
      assert.deepEqual(page.tracks.map(x => x.title), ["T Song 1", "T Song 2", "T Song 3"]);
      assert.equal(page.album.source, "tidal");
      assert.equal(page.album.tidal_id, "2001");
      assert.equal(page.album.service_favourite, true, "the page knows it is a favourite, for the ⋯ menu");
      const art = ctx.db.raw.prepare("SELECT art_path FROM albums WHERE key = 'tidal:2001'").get().art_path;
      assert.ok(art && fs.existsSync(art), "its cover came from Tidal: " + art);
      const img = await fetch(B + "/api/image/" + encodeURIComponent(t1.image_key) + "?size=100", { headers: H });
      assert.equal(img.status, 200);
      await api("scan", {}, "POST");
      await until(async () => !(await api("status")).library_importing);
      assert.equal((await api("library/albums?sort=album")).albums.filter(a => a.source === "tidal").length, 2, "a scan leaves them alone");
    });

    await t.test("signed in by a link and a code: hi-res is never asked for, CD is (item 561)", async () => {
      tidal.playbackCalls.length = 0;
      const r = await fetch(`${B}/stream/t${await hiTrack()}.flac`, { headers: H });
      assert.equal(r.status, 200);
      await r.arrayBuffer();
      assert.deepEqual(tidal.playbackCalls.map(c => c.quality), ["LOSSLESS"], "Tidal answers that sign-in at CD at most: not asked for more");
    });

    await t.test("signing in for hi-res: Tidal's sign-in, the address it shows pasted back (item 561)", async () => {
      let p = await api("settings/tidal/signin", { hires: true });
      assert.equal(p.status, 200, JSON.stringify(p));
      const login = new URL(p.pending_hires.url);
      assert.equal(login.origin + login.pathname, "https://login.tidal.com/authorize");
      assert.deepEqual([login.searchParams.get("response_type"), login.searchParams.get("code_challenge_method"), login.searchParams.get("redirect_uri")],
        ["code", "S256", "https://tidal.com/android/login/auth"]);
      // Not the address Tidal shows: said, and nothing changes.
      const wrong = await api("settings/tidal/signin", { url: "https://tidal.com/android/login/auth?state=na" });
      assert.equal(wrong.status, 400);
      assert.match(wrong.error, /no code/);
      // The person signs in on login.tidal.com; Tidal sends the browser on, and that address is pasted back.
      const back = tidal.authorize(p.pending_hires.url);
      p = await api("settings/tidal/signin", { url: back });
      assert.equal(p.status, 200, JSON.stringify(p));
      assert.equal(p.connected, true);
      assert.equal(p.hires_signin, true);
      assert.equal(p.pending_hires, undefined);
      const kept = ctx.db.setting("tidal");
      assert.deepEqual([kept.token.access, kept.token.refresh, kept.token.pkce], [tidal.pkceAccess, tidal.pkceRefreshToken, true]);
      // Its code used: pasted again, refused by Tidal (no new sign-in under way: said so).
      assert.equal((await api("settings/tidal/signin", { url: back })).status, 410);
    });

    await t.test("the page: signed in shows the Tidal browser, an album grid, a tap opens the album's page", { skip: !findBrowser() && !process.env.CI && "no Chromium or Chrome (set CHROME_PATH)" }, async () => {
      const b = await Browser.launch({ width: 390, height: 844 });
      let r;
      try {
        const page = await b.page(B + "/", { cookies: [{ name: "musicd_session", value: token, url: B }] });
        r = await page.eval(`(async () => {
          const sleep = ms => new Promise(r => setTimeout(r, ms));
          const $ = id => document.getElementById(id);
          const until = async (f, ms = 8000) => { const t0 = Date.now(); for (;;) { const v = f(); if (v) return v; if (Date.now() - t0 > ms) return null; await sleep(50); } };
          const out = {};
          out.shown = !!(await until(() => !$("tidal-toggle").classList.contains("hidden")));
          out.menu_item = !$("menu-item-tidal").classList.contains("hidden");
          $("tidal-toggle").click();
          await until(() => !$("tidal-overlay").classList.contains("hidden"));
          await until(() => document.querySelector('#tidal-tabs [data-qtab="top"]'));
          document.querySelector('#tidal-tabs [data-qtab="top"]').click();
          const list = $("tidal-nr-list");
          await until(() => list.querySelectorAll(".album.qobuz-tile").length >= 3);
          out.grid = list.classList.contains("album-grid");
          out.tiles = [...list.querySelectorAll(".album.qobuz-tile")].map(t => t.querySelector(".album-title").textContent + " | " + t.querySelector(".qobuz-tile-fav").textContent).sort();
          const other = [...list.querySelectorAll(".album.qobuz-tile")].find(t => t.querySelector(".album-title").textContent === "T Other");
          other.click();
          const modal = $("album-modal");
          await until(() => !modal.classList.contains("hidden") && $("modal-title").textContent === "T Other");
          await until(() => modal.querySelectorAll(".overflow-menu .sel-menu-item").length);
          out.page_menu = [...modal.querySelectorAll(".overflow-menu .sel-menu-item")].map(x => x.textContent);
          out.source = $("modal-source").className;
          modal.querySelector("[data-close]").click();
          await until(() => modal.classList.contains("hidden"));
          await until(() => !$("tidal-overlay").classList.contains("is-under") && !$("tidal-overlay").classList.contains("hidden"));
          out.back_on_top = !$("tidal-overlay").classList.contains("is-under") && !$("tidal-overlay").classList.contains("hidden");
          return out;
        })()`);
        assert.deepEqual(page.errors, []);
      } finally { await b.close(); }
      assert.equal(r.shown, true, "☰ → Tidal once signed in");
      assert.equal(r.menu_item, true);
      assert.equal(r.grid, true);
      assert.deepEqual(r.tiles, ["T Album | ✓", "T Hi-Res | ✓", "T Other | +"]);
      assert.ok(r.page_menu.includes("Add to Tidal favourites"), r.page_menu.join(", "));
      assert.ok(/tidal/.test(r.source), "the Tidal mark on the page's cover: " + r.source);
      assert.equal(r.back_on_top, true);
    });

    await t.test("a CD album to a room: one address, FLAC as it comes", async () => {
      const t1 = (await api("library/albums?sort=album")).albums.find(a => a.title === "T Album");
      const r = await api("play", { offset: t1.offset, zone_or_output_id: kitchen.zone_id, kind: "play_now" });
      assert.equal(r.ok, true, JSON.stringify(r));
      await until(() => room.queue.length === 3);
      const f = await until(() => room.fetches.find(x => x.done));
      assert.equal(f.status, 200);
      assert.equal(f.type, "audio/flac");
      assert.deepEqual(probe(f.body), { rate: 44100, channels: 2, bits: 16 });
      assert.equal(tidal.playbackCalls[0].quality, "LOSSLESS", "CD quality asked for a CD track");
      assert.ok(tidal.fetches.length >= 1);
      const st = await until(async () => { const z = (await api("zone-state?zone=" + kitchen.zone_id)).zone; return z && z.state === "playing" && z.now_playing && z; });
      assert.equal(st.now_playing.line1, "T Song 1");
      assert.equal(st.now_playing.line3, "T Album");
      await until(() => tidal.fetches.length >= 2, 20000);   // the next made ready behind it
    });

    await t.test("a hi-res album: CD for a Sonos room (it takes 24/48), DASH through the server where 24/96 goes as it is, the rows corrected", async () => {
      const t2 = (await api("library/albums?sort=album")).albums.find(a => a.title === "T Hi-Res");
      tidal.playbackCalls.length = 0;
      room.fetches.length = 0;
      await api("play", { offset: t2.offset, zone_or_output_id: kitchen.zone_id, kind: "play_now" });
      await until(() => room.fetches.find(x => x.done), 30000);
      // Tidal gives its hi-res or CD, nothing between: CD as it comes, never 24/96 brought down (item 561b).
      assert.equal(tidal.playbackCalls[0].quality, "LOSSLESS");
      assert.ok(ctx.logs.some(l => /\[stream\] 9001: .*→ FLAC 16\/44\.1 kHz \(as it comes\)/.test(l)), ctx.logs.filter(l => l.includes("[stream] 9001")).join(" | "));
      // A device that takes 24/96 (the address's own rate and depth): hi-res, as Tidal streams it.
      tidal.playbackCalls.length = 0;
      const r = await fetch(`${B}/stream/t${await hiTrack()}.96000-24.flac`, { headers: H });
      assert.equal(r.status, 200);
      assert.deepEqual(probe(Buffer.from(await r.arrayBuffer())), { rate: 96000, channels: 2, bits: 24 });
      assert.equal(tidal.playbackCalls[0].quality, "HI_RES_LOSSLESS");
      assert.ok(tidal.dashFetches.some(x => x.piece === "init.mp4") && tidal.dashFetches.some(x => x.piece === "1.m4s"), "the pieces fetched: " + JSON.stringify(tidal.dashFetches));
      const row = ctx.db.raw.prepare("SELECT sample_rate, bits FROM tracks WHERE path = 'tidal://track/9001'").get();
      assert.deepEqual(row, { sample_rate: 96000, bits: 24 }, "what Tidal streams it at, learnt");
      // The loopback-only route: nothing for anyone else.
      const d = await fetch(B + "/internal/dash/nope");
      assert.equal(d.status, 404);
    });

    await t.test("a track Tidal gives at CD: that track's word, not the account's — the next is asked for hi-res; never upsampled", async () => {
      tidal.denyHires = true;
      const t2 = ctx.db.raw.prepare("SELECT id FROM albums WHERE key = 'tidal:2002'").get();
      const [a, b] = ctx.db.raw.prepare("SELECT id FROM tracks WHERE album_id = ? ORDER BY disc_no, track_no").all(t2.id).map(x => x.id);
      // The conversions made so far gone, and the server started again: each track asked of Tidal afresh.
      require("fs").rmSync(require("path").join(lib.data, "transcode"), { recursive: true, force: true });
      await ctx.restart(token);
      tidal.playbackCalls.length = 0;
      const at = async (id, seg) => {
        const r = await fetch(`${B}/stream/t${id}${seg ? "." + seg : ""}.flac`, { headers: H });
        assert.equal(r.status, 200, `t${id} ${seg || ""}`);
        await r.arrayBuffer();
      };
      // Each as it is (nothing promised: hi-res goes as it is): what Tidal gives below it (CD) is copied as it comes,
      // never upsampled. (The fake serves the same bytes whatever the quality: the plan is what the server says it made.)
      const from = ctx.logs.length;
      await at(a, "orig"); await at(b, "orig");
      assert.deepEqual(tidal.playbackCalls.map(c => c.quality), ["HI_RES_LOSSLESS", "HI_RES_LOSSLESS"], "each asked for hi-res: CD for one track isn't CD for the account (item 561)");
      const made = ctx.logs.slice(from);
      for (const tid of ["9001", "9002"]) {
        assert.ok(made.some(l => new RegExp(`\\[stream\\] ${tid}: .*→ FLAC 16/44\\.1 kHz \\(as it comes\\)`).test(l)),
          `${tid} copied at CD: ` + made.filter(l => l.includes(`[stream] ${tid}`)).join(" | "));
      }
      assert.ok(ctx.logs.some(l => /\[tidal\] track 9001: hi-res asked for, LOSSLESS given$/.test(l)), "said for the track");
      assert.ok(!ctx.logs.some(l => /CD quality from here on/.test(l)), "never for the account");
      // What Tidal gave was learnt (the rows now say CD); listed as hi-res again, as a new album of it would be.
      ctx.db.raw.prepare("UPDATE tracks SET sample_rate = 96000, bits = 24 WHERE id = ?").run(b);
      tidal.denyHires = false;
      tidal.playbackCalls.length = 0;
      await at(b, "192000-24");   // an address not made yet, above the track's rate: it goes as it is
      assert.equal(tidal.playbackCalls.length && tidal.playbackCalls[0].quality, "HI_RES_LOSSLESS", "hi-res asked for again");
    });

    await t.test("a token that stops working is refreshed, unasked", async () => {
      tidal.expireAccess();
      const s = await api("tidal/search?q=other");
      assert.equal(s.status, 200, JSON.stringify(s));
      assert.deepEqual(s.albums.map(a => a.title), ["T Other"]);
      assert.equal(tidal.refreshes, 1);
      // The hi-res sign-in's token, refreshed by its own client (item 561): its id and secret, not the link and code's.
      assert.equal(tidal.pkceRefreshes, 1);
      assert.equal(ctx.db.setting("tidal").token.access, tidal.pkceAccess, "the new token kept");
      assert.equal(ctx.db.setting("tidal").token.pkce, true, "still the hi-res sign-in");
    });

    // Item 266: two calls refused at once with a token that has stopped working, the second's refusal coming after
    // the first's refresh: the second is made again with the new token, not refreshed a second time.
    await t.test("two calls refused with a stale token refresh it once", async () => {
      tidal.expireAccess();
      const before = tidal.refreshes;
      tidal.slowRefusal = { has: "slowone", ms: 1000 };
      try {
        const [slow, quick] = await Promise.all([api("tidal/search?q=slowone"), (async () => { await sleep(100); return api("tidal/search?q=quickone"); })()]);
        assert.equal(slow.status, 200, JSON.stringify(slow));
        assert.equal(quick.status, 200, JSON.stringify(quick));
      } finally { tidal.slowRefusal = null; }
      assert.equal(tidal.refreshes - before, 1, "refreshed once");
    });

    await t.test("the browser: search, the album's page, the favourite, Clean up", async () => {
      const s = await api("tidal/search?q=other");
      assert.equal(s.albums[0].favourited, false);
      assert.deepEqual((await api("tidal/lists")).lists.map(l => l.id), ["recommended", "top", "rising"], "the tabs come from Tidal (New Releases is its own)");
      assert.equal((await api("tidal/featured?type=recommended")).albums.length, 3);
      // An album a list gave is not asked for again when opened: its tracks only.
      const before = tidal.albumCalls;
      await api("tidal/open", { album_id: "2001" });
      assert.equal(tidal.albumCalls, before, "albums/<id> not asked again");
      assert.equal((await api("tidal/featured?type=nothing")).status, 404);
      const o = await api("tidal/open", { album_id: "2003" });
      assert.equal(o.ok, true, JSON.stringify(o));
      assert.equal((await api("album?offset=" + o.offset)).album.title, "T Other");
      assert.equal((await api("library/albums?sort=album")).albums.some(a => a.title === "T Other"), false, "transient: not on the walls");
      assert.equal((await api("library/cleanup")).tidal.albums, 1, "opened, not kept: stale (no playlist holds it)");
      assert.equal((await api("tidal/state?album_id=2003")).favourite, false);
      await api("tidal/favorite", { album_id: "2003" });
      assert.ok(tidal.favourites.has("2003"), "on Tidal itself");
      assert.equal((await api("tidal/state?album_id=2003")).favourite, true);
      assert.equal((await api("library/albums?sort=album")).albums.some(a => a.title === "T Other"), true);
      await api("tidal/unfavorite", { album_id: "2003" });
      assert.equal((await api("library/albums?sort=album")).albums.some(a => a.title === "T Other"), false);
      // The favourites watched (v0.7.3): a change made in the Tidal app follows here on the next look.
      tidal.favourites.add("2003");
      assert.deepEqual((await ctx.internal("/internal/jobs/watch")).services.tidal, { added: 1, dropped: 0, failed: 0, changed: true });
      assert.equal((await api("library/albums?sort=album")).albums.some(a => a.title === "T Other"), true, "added on Tidal: on the walls");
      const why = (await api("album?offset=" + o.offset)).album.service_why;
      assert.equal(why.kept, "favourite", JSON.stringify(why));
      tidal.favourites.delete("2003");
      assert.deepEqual((await ctx.internal("/internal/jobs/watch")).services.tidal, { added: 0, dropped: 1, failed: 0, changed: true });
      assert.equal((await api("library/albums?sort=album")).albums.some(a => a.title === "T Other"), false, "removed on Tidal: off the walls");
      const ext = await api("search/external?q=T+Album");
      assert.equal(ext.tidal.length, 1, "beside the library's search");
      assert.ok(Array.isArray(ext.tidal_artists), "and Tidal's artists");
    });

    await t.test("the import switched off: the favourites leave the library; on again, they are back", async () => {
      const before = (await api("library/albums?sort=album")).albums.filter(a => a.source === "tidal");
      assert.ok(before.length >= 1, "Tidal albums on the walls to begin with");
      const off = await api("settings/tidal", { import: false });
      assert.equal(off.import, false);
      assert.equal((await api("library/albums?sort=album")).albums.filter(a => a.source === "tidal").length, 0, "off: none on the walls, straight away");
      assert.equal((await api("settings/tidal/import", {})).status, 409, "Update library now brings nothing in while off");
      // A rescan doesn't bring them back while the switch is off.
      await api("library/rescan", {});
      await until(async () => !(await api("status")).library_importing);
      assert.equal((await api("library/albums?sort=album")).albums.filter(a => a.source === "tidal").length, 0, "still off after a rescan");
      // On again: back straight away.
      await api("settings/tidal", { import: true });
      assert.equal((await api("library/albums?sort=album")).albums.filter(a => a.source === "tidal").length, before.length, "on: all back at once");
      await until(async () => !(await api("settings/tidal")).importing, 30000);
    });

    await t.test("signed out: nothing streams, the walls keep nothing of Tidal", async () => {
      const r = await api("settings/tidal/signout", {});
      assert.equal(r.connected, false);
      assert.equal(ctx.db.setting("tidal"), null);
      assert.equal((await api("library/albums?sort=album")).albums.some(a => a.source === "tidal"), false);
      const t1 = ctx.db.raw.prepare("SELECT id FROM albums WHERE key = 'tidal:2001'").get();
      assert.ok(t1, "the rows stay");
      const s = await fetch(B + "/stream/t" + ctx.db.raw.prepare("SELECT id FROM tracks WHERE album_id = ? ORDER BY disc_no, track_no").get(t1.id).id + ".flac", { headers: H });
      assert.notEqual(s.status, 200, "no stream without the account");
      const cu = await api("library/cleanup");
      assert.deepEqual(cu.tidal, { albums: 3, signed_in: false });
      const r2 = await api("library/cleanup", { kind: "tidal" });
      assert.equal(r2.removed, 3);
      assert.equal(ctx.db.raw.prepare("SELECT COUNT(*) AS n FROM albums WHERE key LIKE 'tidal:%'").get().n, 0);
      assert.equal(ctx.db.raw.prepare("SELECT COUNT(*) AS n FROM cache WHERE ns LIKE 'tidal-%'").get().n, 0);
      assert.ok(fs.existsSync(path.join(lib.data, "tidal", "art")), "covers kept beside the database");
    });
  } finally {
    await srv.stop().catch(() => {});
    await house.stop();
    await tidal.stop();
  }
});
