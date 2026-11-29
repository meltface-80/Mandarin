"use strict";
/*
 * Smart Picks as Rouen's (item 550), end to end against stand-ins for ListenBrainz (similar artists and its chart of
 * the famous), MusicBrainz (each seed's id) and Qobuz (test/fake-qobuz.js), the rules themselves held to Rouen's own
 * cases in test/smart-picks-rules.test.js:
 *   - Artist A's album played whole makes Artist A a seed; ListenBrainz's artists near it are the candidates; an artist
 *     you own (Artist B), a famous one (the chart's) and one you said Not for me to are left out; the rest found on
 *     Qobuz, each with the sentence that says why, in ListenBrainz's order;
 *   - Why these picks says the seed, what it came from, and each pick's starting artist;
 *   - Tune read, saved (a rebuild after it never adds), refused whole when one field is wrong;
 *   - where each day's picks go: Ask leaves them, Library favourites them on Qobuz (so they are in the library), Listen
 *     later puts them on Listen later too; an artist shown is not shown again for 120 days;
 *   - Not for me takes today's pick off; with no chart from ListenBrainz nothing is made (no guess).
 */
const ports = require("./ports");
const test = require("node:test");
const assert = require("node:assert");
const http = require("http");
const path = require("path");
const { haveFfmpeg, makeLibrary, gen } = require("./fixtures");
const fs = require("fs");
const { build: buildPack } = require("../tools/mbpack/build");
const { FakeQobuz } = require("./fake-qobuz");
const { signIn } = require("./auth-helper");

const skip = !haveFfmpeg() && "ffmpeg is not installed";
const PORT = ports.port(), B = "http://127.0.0.1:" + PORT;
const sleep = ms => new Promise(r => setTimeout(r, ms));
async function until(fn, ms = 30000, what = "") {
  const t0 = Date.now();
  for (;;) {
    const v = await Promise.resolve().then(fn).catch(() => null);
    if (v) return v;
    if (Date.now() - t0 > ms) throw new Error("timed out waiting" + (what ? " for " + what : ""));
    await sleep(150);
  }
}

// Artist A's MusicBrainz id as its files carry it (item 559): the library knows it without asking MusicBrainz.
const TAGGED_A = "5b11f4ce-a62d-471e-81fc-a69a8278c7da";
// Artist A in the MusicBrainz pack (item 560): its id, and a namesake more releases credit.
const PACK_A = "6c22a5df-b73e-482f-92ad-b7ab9389d8eb", PACK_NAMESAKE = "7d33b6e0-c84f-4930-a3be-c8bca49ae9fc";

// ListenBrainz and MusicBrainz in one: similar artists of mbid-a (or Artist A's tagged id), the chart, and Artist A's id.
function fakeBrainz({ chart = true } = {}) {
  const asked = [];
  // mb: "ok", or "down": MusicBrainz answering 503. lookup: "ok", ListenBrainz placing Artist A by a track of theirs
  // (item 559), or "none": ListenBrainz placing no one, so MusicBrainz is asked.
  const state = { mb: "ok", lookup: "none" };
  const near = [
    { artist_mbid: "x1", name: "Labradford", score: 0.9, reference_mbid: "mbid-a" },
    { artist_mbid: "x2", name: "Famous One", score: 0.8, reference_mbid: "mbid-a" },
    { artist_mbid: "x3", name: "Artist B", score: 0.7, reference_mbid: "mbid-a" },
    { artist_mbid: "x4", name: "Stars of the Lid", score: 0.6, reference_mbid: "mbid-a" },
    { artist_mbid: "x5", name: "Blocked Person", score: 0.5, reference_mbid: "mbid-a" },
    { artist_mbid: "x6", name: "Tortoise", score: 0.4, reference_mbid: "mbid-a" },
  ];
  const srv = http.createServer((req, res) => {
    const u = new URL(req.url, "http://x");
    asked.push(u.pathname + u.search);
    const send = (o, status = 200) => { res.writeHead(status, { "Content-Type": "application/json" }); res.end(JSON.stringify(o)); };
    if (u.pathname.endsWith("/similar-artists/json")) {
      const ids = u.searchParams.getAll("artist_mbids").flatMap(v => v.split(","));
      const seed = ids.find(id => id === "mbid-a" || id === TAGGED_A || id === PACK_A);
      return send(seed ? near.map(r => ({ ...r, reference_mbid: seed })) : []);
    }
    if (u.pathname.endsWith("/1/metadata/lookup/")) {
      const a = u.searchParams.get("artist_name"), t = u.searchParams.get("recording_name");
      return send(state.lookup === "ok" && a === "Artist A" && t ? { artist_credit_name: "Artist A", artist_mbids: ["mbid-a"], recording_name: t } : {});
    }
    if (u.pathname.endsWith("/1/stats/sitewide/artists")) return chart ? send({ payload: { artists: [{ artist_name: "Famous One" }] } }) : send({ error: "down" }, 503);
    if (u.pathname.endsWith("/artist")) {
      // MusicBrainz refuses fmt given twice (406), as it did every seed's lookup (item 557); and is down when told.
      if (u.searchParams.getAll("fmt").length > 1) return send({ error: "Not acceptable" }, 406);
      if (state.mb === "down") return send({ error: "Your requests are exceeding the allowable rate limit" }, 503);
      return send({ artists: /Artist A/.test(u.searchParams.get("query") || "") ? [{ id: "mbid-a", name: "Artist A" }] : [] });
    }
    send({}, 404);
  });
  return { asked, state, srv, start: () => new Promise(r => srv.listen(0, "127.0.0.1", () => r("http://127.0.0.1:" + srv.address().port))), stop: () => new Promise(r => srv.close(r)) };
}

async function setUp(lib, { chart = true } = {}) {
  const file = path.join(lib.music, "Artist A", "Album One", "01 Song 1.flac");
  const album = (id, title, artist) => ({ id, title, artist, year: 1997, rate: 44100, bits: 16, tracks: [{ id: id * 10, title: title + " 1", file, duration: 3 }] });
  const qobuz = new FakeQobuz({ albums: [album(3001, "Mi Media Naranja", "Labradford"), album(3002, "Tired Sounds", "Stars of the Lid"),
    album(3003, "Ruined", "Blocked Person"), album(3004, "Millions Now Living", "Tortoise"), album(3005, "Greatest", "Famous One")] });
  await qobuz.start();
  const brainz = fakeBrainz({ chart });
  const base = await brainz.start();
  let srv = null;
  const stop = async () => { if (srv) await srv.stop(); await qobuz.stop(); await brainz.stop(); };
  try {
  const { createServer } = require("./server");
  srv = createServer({ port: PORT, musicDir: lib.music, dataDir: lib.data, serverIp: "127.0.0.1", upnpMulticast: false, identify: false,
    qobuzBaseUrl: qobuz.base, qobuzSyncDelayMs: 100000, mbBaseUrl: base, mbRestMs: 300, listenBrainzUrl: base, listenBrainzLabsUrl: base });
  const ctx = await srv.start();
  const token = await signIn(B);
  const H = { Authorization: "Bearer " + token, "Content-Type": "application/json" };
  const api = async (p, body) => {
    const r = await fetch(B + "/api/" + p, body ? { method: "POST", headers: H, body: JSON.stringify(body) } : { headers: H });
    return Object.assign({ status: r.status }, await r.json().catch(() => ({})));
  };
  // The first scan done, so the library's albums are there to play.
  await until(async () => { const st = await api("status"); return st.scan && st.scan.last && !st.scan.running; });
  // Artist A's Album One played whole on one room: its every track, one after another.
  const db = ctx.db.raw;
  const al = db.prepare("SELECT a.id, a.title FROM albums a WHERE a.title = 'Album One'").get();
  const tracks = db.prepare("SELECT id, title FROM tracks WHERE album_id = ? ORDER BY id").all(al.id);
  tracks.forEach((t, i) => ctx.features.insertPlay.run(al.id, t.id, t.title, "Artist A", al.title, "Lounge", Date.now() - 3600000 + i * 60000));
  // Looked at before Qobuz is signed in (as a library scanned first is): nothing built, and the day not kept as built.
  await api("smart-picks");
  await until(async () => !(await api("smart-picks")).building, 30000, "no build before sign-in");
  // Signed in last: signing in builds today's picks (item 558), which must see the plays. The build is waited out, so
  // what a test does next (an artist blocked, a table emptied, a rebuild) never lands under it.
  const from = ctx.logs.length;
  assert.equal((await api("settings/qobuz/signin", { username: "tester@example.com", password: "pw" })).status, 200);
  await until(() => ctx.logs.slice(from).some(l => /\[smart\] (\d{4}-\d\d-\d\d: \d+ picks|.*no picks made)/.test(l)), 30000, "the sign-in's build ended");
  await until(async () => !(await api("smart-picks")).building, 30000, "no build under way");
  const build = async () => {
    assert.equal((await api("smart-picks/rebuild", {})).status, 200);
    await sleep(300);
    return until(async () => { const p = await api("smart-picks"); return !p.building && p.picks.length > 0 ? p : null; });
  };
  return { qobuz, brainz, srv, ctx, api, build, stop };
  } catch (e) { await stop(); throw e; }   // a setup that fails leaves nothing running
}

test("Smart Picks: new artists near what you play, found on Qobuz, each with why; Why, Tune, where they go, Not for me", { skip, timeout: 180000 }, async () => {
  const lib = makeLibrary();
  const s = await setUp(lib);
  try {
    assert.equal((await s.api("smart-picks/block", { artist: "Blocked Person" })).status, 200);
    const p = await s.build();
    assert.deepEqual(p.picks.map(x => x.artist), ["Labradford", "Stars of the Lid", "Tortoise"],
      "owned (Artist B), famous (Famous One) and Not for me (Blocked Person) left out; ListenBrainz's order kept");
    const first = p.picks[0];
    assert.equal(first.reason, "Because you play Artist A");
    assert.deepEqual([first.service, first.album_id, first.album, first.added], ["qobuz", "3001", "Mi Media Naranja", false], "Ask: shown, not added");
    assert.deepEqual(first.seeds, ["Artist A"]);
    assert.equal(p.dest, "ask");
    assert.equal(p.service_ready, true);
    assert.ok(s.brainz.asked.some(q => /artist_mbids=mbid-a/.test(q) && /algorithm=session_based_days_9000/.test(q)), "ListenBrainz asked for mbid-a's neighbours");

    // Why these picks.
    const why = (await s.api("smart-picks/why")).why;
    const seed = why.seeds.find(x => x.name === "Artist A");
    assert.ok(seed, JSON.stringify(why.seeds));
    assert.deepEqual([seed.via, seed.albumPlays, seed.used], ["listening", 1, true]);
    assert.deepEqual(why.picks[0], { artist: "Labradford", seeds: ["Artist A"] });
    assert.deepEqual(why.numbers, { halfLifeDays: 90, track: 0.1, hub: 0.25, minShare: 0.05 });

    // Tune: read, refused whole on a bad field, saved (and the rebuild after it shows, never adds).
    const tune = await s.api("smart-picks/tune");
    assert.deepEqual(tune.tune, { window: 2, adventure: 4, genres: {}, decades: {}, more: [], never: [] });
    assert.deepEqual(tune.windows, ["Recent", "6 weeks", "3 months", "A year", "All time"]);
    assert.equal((await s.api("smart-picks/tune", { tune: { window: 9 } })).status, 400);
    assert.equal((await s.api("settings/smart-picks", { dest: "library" })).status, 200);
    s.ctx.db.raw.prepare("DELETE FROM smart_seen").run();
    const saved = await s.api("smart-picks/tune", { tune: { adventure: 0 } });
    assert.equal(saved.status, 200, JSON.stringify(saved));
    assert.match(saved.note, /being rebuilt/);
    assert.equal((await s.api("smart-picks/tune")).tune.adventure, 0);
    // One pick's starting artist moved (its Tune button), each one's state said back as the server matches names.
    const moved = await s.api("smart-picks/tune/artist", { name: "Artist A", as: "never", names: ["Artist A", "The Artist B"] });
    assert.deepEqual(moved.states, { "Artist A": "never", "The Artist B": "none" });
    assert.deepEqual(moved.tune.never, ["Artist A"], "the sheet's view: names (Rouen's), the canon kept in the stored form");
    assert.deepEqual((await s.api("smart-picks/tune?names=" + encodeURIComponent(JSON.stringify(["artist a"])))).states, { "artist a": "never" });
    assert.equal((await s.api("smart-picks/tune?names=nope")).status, 400);
    assert.equal((await s.api("smart-picks/tune/artist", { name: "Artist A", as: "none" })).tune.never.length, 0);
    await sleep(300);
    await until(async () => { const q = await s.api("smart-picks"); return !q.building && q.picks.length > 0; }, 30000, "the rebuild after Tune");
    await sleep(1500);
    assert.equal(s.qobuz.favourites.size, 0, "THE one (Rouen): a rebuild after Tune added picks");

    // Library: favourited on Qobuz, so in the library. Shown ones are kept out for 120 days, so they are let go here.
    s.ctx.db.raw.prepare("DELETE FROM smart_seen").run();
    const lib2 = await s.build();
    assert.equal(lib2.dest, "library");
    await until(() => s.qobuz.favourites.has("3001"), 30000, "Library: favourited on Qobuz");
    const added = await until(async () => { const q = await s.api("smart-picks"); return q.picks.find(x => x.album_id === "3001" && x.added) || null; }, 30000, "Library: in the library");
    assert.ok(added.offset > 0, "opens in the library");

    // Listen later: favourited and on Listen later.
    assert.equal((await s.api("settings/smart-picks", { dest: "later" })).status, 200);
    s.ctx.db.raw.prepare("DELETE FROM smart_seen").run();
    await s.build();
    await until(() => s.ctx.db.raw.prepare("SELECT 1 FROM listen_later WHERE key = 'qobuz:3002'").get(), 60000, "Listen later: on the list");

    // Not for me: today's pick of theirs off.
    assert.equal((await s.api("smart-picks/block", { artist: "Labradford" })).status, 200);
    assert.ok(!(await s.api("smart-picks")).picks.some(x => x.artist === "Labradford"));

    // An artist shown isn't shown again within 120 days: a rebuild now finds none new.
    assert.equal((await s.api("settings/smart-picks", { dest: "ask" })).status, 200);
    assert.equal((await s.api("smart-picks/rebuild", {})).status, 200);
    await until(() => s.ctx.logs.filter(l => /\[smart\] .*: 0 picks/.test(l)).length > 0, 60000, "a rebuild finding none new");
  } finally { await s.stop(); }
});

test("Smart Picks: no chart from ListenBrainz, no picks (never a guess)", { skip, timeout: 120000 }, async () => {
  const lib = makeLibrary();
  const s = await setUp(lib, { chart: false });
  try {
    assert.equal((await s.api("smart-picks/rebuild", {})).status, 200);
    await until(() => s.ctx.logs.some(l => /chart of famous artists didn't come/.test(l)));
    // The build ended there: no day's picks logged, none shown, even once it is long over.
    await until(async () => !(await s.api("smart-picks")).building);
    await sleep(3000);
    assert.deepEqual(s.ctx.logs.filter(l => /\[smart\] \d{4}-\d\d-\d\d: \d+ picks/.test(l)), []);
    assert.deepEqual((await s.api("smart-picks")).picks, []);
  } finally { await s.stop(); }
});

test("Smart Picks: MusicBrainz not answering stops the build, which is tried again later the same day (item 557)", { skip, timeout: 120000 }, async () => {
  const lib = makeLibrary();
  const s = await setUp(lib);
  try {
    // The build made at sign-in, MusicBrainz down: stopped, said, today not kept as built.
    s.brainz.state.mb = "down";
    s.ctx.db.raw.prepare("DELETE FROM cache WHERE ns IN ('smart-built', 'smart-mbid')").run();
    s.ctx.db.raw.prepare("DELETE FROM smart_daily").run();
    s.ctx.db.raw.prepare("DELETE FROM smart_seen").run();   // the sign-in's picks let go, to be made again
    assert.equal((await s.api("smart-picks/rebuild", {})).status, 200);
    await until(() => s.ctx.logs.some(l => /MusicBrainz didn't answer .*: no picks made, tried again in 15 min/.test(l)), 30000, "the build stopped");
    assert.deepEqual((await s.api("smart-picks")).picks, []);
    const built = s.ctx.db.raw.prepare("SELECT value FROM cache WHERE ns = 'smart-built'").get();
    assert.ok(Number(built.value) > Date.now(), "today kept to be tried again, not as built: " + built.value);
    // MusicBrainz back (its rest after the 503 over: a test's short one) and the while gone: an ordinary look at Smart
    // Picks builds today's picks.
    s.brainz.state.mb = "ok";
    await sleep(700);
    s.ctx.db.raw.prepare("UPDATE cache SET value = ? WHERE ns = 'smart-built'").run(String(Date.now() - 1));
    const p = await until(async () => { const q = await s.api("smart-picks"); return q.picks.length > 0 ? q : null; }, 30000, "the picks made on the next look");
    assert.equal(p.picks[0].artist, "Labradford", "ListenBrainz's nearest first");
    assert.equal(s.ctx.db.raw.prepare("SELECT value FROM cache WHERE ns = 'smart-built'").get().value, "true", "built: today kept");
  } finally { await s.stop(); }
});

test("Smart Picks: an artist the library knows on MusicBrainz isn't looked up there, so a MusicBrainz turning lookups away still leaves picks (item 559)", { skip, timeout: 120000 }, async () => {
  const lib = makeLibrary();
  // Artist A's album tagged with its MusicBrainz id, as tagged or identified albums are: filed under that act.
  for (let i = 1; i <= 3; i++) {
    gen(path.join(lib.music, "Artist A", "Album One", `0${i} Song ${i}.flac`), {
      freq: 200 * i, tags: { title: `Song ${i}`, artist: "Artist A", album: "Album One", track: i, date: "1997", genre: "Rock", MUSICBRAINZ_ARTISTID: TAGGED_A }
    });
  }
  const s = await setUp(lib);
  try {
    // MusicBrainz busy all day (a library being identified): every lookup turned away.
    s.brainz.state.mb = "down";
    s.ctx.db.raw.prepare("DELETE FROM cache WHERE ns IN ('smart-built', 'smart-mbid')").run();
    s.ctx.db.raw.prepare("DELETE FROM smart_daily").run();
    s.ctx.db.raw.prepare("DELETE FROM smart_seen").run();
    const before = s.brainz.asked.length;
    const askedForA = () => s.brainz.asked.slice(before).some(q => /\/artist\?/.test(q) && /Artist(\+|%20| )A/.test(q));
    const p = await s.build();
    assert.equal(p.picks[0].artist, "Labradford", "picks made from Artist A's own id");
    assert.deepEqual(p.picks[0].seeds, ["Artist A"]);
    assert.equal(askedForA(), false, "MusicBrainz not asked for an artist the library knows (the others it can't place are)");
    assert.ok(s.brainz.asked.some(q => q.includes("artist_mbids=" + TAGGED_A)), "ListenBrainz asked for the tagged id's neighbours");
  } finally { await s.stop(); }
});

test("Smart Picks: an artist the library can't place is found by ListenBrainz from a track played, MusicBrainz not asked (item 559)", { skip, timeout: 120000 }, async () => {
  const lib = makeLibrary();
  const s = await setUp(lib);
  try {
    // MusicBrainz turning every lookup away; ListenBrainz placing Artist A by a track of theirs.
    s.brainz.state.mb = "down";
    s.brainz.state.lookup = "ok";
    s.ctx.db.raw.prepare("DELETE FROM cache WHERE ns IN ('smart-built', 'smart-mbid')").run();
    s.ctx.db.raw.prepare("DELETE FROM smart_daily").run();
    s.ctx.db.raw.prepare("DELETE FROM smart_seen").run();
    const before = s.brainz.asked.length;
    const p = await s.build();
    assert.equal(p.picks[0].artist, "Labradford", "picks made from ListenBrainz's id for Artist A");
    const asked = s.brainz.asked.slice(before);
    assert.ok(asked.some(q => q.startsWith("/1/metadata/lookup/") && /artist_name=Artist(\+|%20)A/.test(q) && /recording_name=Song(\+|%20)\d/.test(q)), "ListenBrainz asked by a track played: " + JSON.stringify(asked));
    assert.equal(asked.some(q => /\/artist\?/.test(q) && /Artist(\+|%20| )A/.test(q)), false, "MusicBrainz not asked for Artist A");
    assert.ok(s.ctx.logs.some(l => /starting artists' MusicBrainz ids: 0 from the library, 0 from the MusicBrainz pack, 0 kept from before, 1 from ListenBrainz/.test(l)), "the log says where the id came from");
  } finally { await s.stop(); }
});

/* A MusicBrainz pack of two artists named Artist A: the one credited on the release with barcode 17, and a namesake two releases credit. */
async function artistPack(out) {
  const dir = fs.mkdtempSync(out + "-dump");
  const N = "\\N";
  const t = (name, rows) => fs.writeFileSync(path.join(dir, name), rows.map(r => r.join("\t")).join("\n") + (rows.length ? "\n" : ""));
  const G = n => `${String(n).padStart(8, "0")}-0000-4000-8000-000000000000`;
  t("artist_credit", [[1, "Artist A", 1, 1, "2000", 0, G(1)], [2, "Artist A", 1, 1, "2000", 0, G(2)]]);
  t("release_group_primary_type", [[1, "Album", N, 1, N, G(3)]]);
  for (const n of ["release_group_secondary_type", "release_group_secondary_type_join", "iso_3166_1", "release_country", "artist_alias"]) t(n, []);
  t("release_status", [[1, "Official", N, 1, N, G(4)]]);
  t("medium_format", [[1, "CD", N, 0, 1982, "t", N, G(5)]]);
  t("release_group", [[10, G(10), "Album One", 1, 1, "", 0, "2000"], [11, G(11), "Other", 2, 1, "", 0, "2000"]]);
  t("release", [[100, G(100), "Album One", 1, 10, 1, N, N, N, "0000000000017", "", 0, -1, "2000"],
    [101, G(101), "Other", 2, 11, 1, N, N, N, "0000000000024", "", 0, -1, "2000"], [102, G(102), "Other Too", 2, 11, 1, N, N, N, "0000000000031", "", 0, -1, "2000"]]);
  t("release_unknown_country", []);
  t("medium", [[500, 100, 1, 1, "", 0, "2000", 1, G(500)]]);
  t("track", [[1, G(1001), 1, 500, 1, "1", "Song 1", 1, 1000, 0, "2000", "f"]]);
  const artist = (id, gid) => [id, gid, "Artist A", "Artist A", N, N, N, N, N, N, 1, N, N, "", 0, "2000", "f", N, N];
  t("artist", [artist(31, PACK_A), artist(32, PACK_NAMESAKE)]);
  t("artist_credit_name", [[1, 0, 31, "Artist A", ""], [2, 0, 32, "Artist A", ""]]);
  await buildPack({ dump: dir, out });
}

test("Smart Picks: a starting artist found in the MusicBrainz pack by its album's barcode, before its name, MusicBrainz not asked (item 560)", { skip, timeout: 120000 }, async () => {
  const lib = makeLibrary();
  fs.mkdirSync(lib.data, { recursive: true });
  await artistPack(path.join(lib.data, "mbpack.sqlite"));
  const s = await setUp(lib);
  try {
    // MusicBrainz turning every lookup away, ListenBrainz placing no one by a track: the pack alone can say.
    s.brainz.state.mb = "down";
    s.ctx.db.raw.prepare("DELETE FROM cache WHERE ns IN ('smart-built', 'smart-mbid')").run();
    s.ctx.db.raw.prepare("DELETE FROM smart_daily").run();
    s.ctx.db.raw.prepare("DELETE FROM smart_seen").run();
    // Artist A's album carries the barcode the pack credits to its Artist A (not the namesake its name alone finds).
    s.ctx.db.raw.prepare("UPDATE albums SET barcode = '0000000000017' WHERE artist = 'Artist A'").run();
    const before = s.brainz.asked.length;
    const p = await s.build();
    assert.equal(p.picks[0].artist, "Labradford", "picks made from the pack's id for Artist A");
    const asked = s.brainz.asked.slice(before);
    assert.ok(asked.some(q => q.includes("artist_mbids=" + PACK_A)), "ListenBrainz asked for the barcode's artist: " + JSON.stringify(asked));
    assert.ok(!asked.some(q => q.includes(PACK_NAMESAKE)), "never the namesake");
    assert.equal(asked.some(q => /\/artist\?/.test(q) && /Artist(\+|%20| )A/.test(q)), false, "MusicBrainz not asked for Artist A");
    assert.ok(s.ctx.logs.some(l => /starting artists' MusicBrainz ids: 0 from the library, 1 from the MusicBrainz pack/.test(l)), "the log says so");
  } finally { await s.stop(); }
});
