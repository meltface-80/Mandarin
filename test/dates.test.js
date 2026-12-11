"use strict";
/*
 * Release dates (v0.6.x on): a date tag kept as precisely as it's stated, a
 * track's and an album's release date, a day looked up at MusicBrainz laid
 * over the year it agrees with, the Release date sort, and the lookup itself.
 *
 * The C# server's since v0.8.50 (Tags/TagReader.cs, Scan/Scanner.cs,
 * Library.cs, Extras/ReleaseDays.cs): the rules asked through
 * `mandarin-server score`, the library and the lookup through the program
 * (test/library-server.js, a fake MusicBrainz on loopback).
 */
const ports = require("./ports");
const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { spawnSync } = require("child_process");
const Database = require("better-sqlite3");
const { built, BIN } = require("./server");
const { score } = require("./score");
const { libraryServer } = require("./library-server");
const { FakeMusicBrainz } = require("./fake-musicbrainz");

const noBin = built();
const sleep = ms => new Promise(r => setTimeout(r, ms));
const dateOf = v => score({ fn: "dates", dates: [v] }).dates[0];
const releaseDateOf = c => score({ fn: "dates", releases: [c] }).releases[0];
const albumDateOf = (dates, year) => score({ fn: "dates", albums: [[dates, year]] }).albums[0];
const releaseDate = (year, tagDate, mbDay) => score({ fn: "dates", days: [[year, tagDate, mbDay]] }).days[0];
const dateKey = d => score({ fn: "dates", keys: [d] }).keys[0];

test("a date tag is kept as precisely as it's stated, and never as a date that can't exist", { skip: noBin }, () => {
  assert.equal(dateOf("2024-03-15"), "2024-03-15");
  assert.equal(dateOf("2024/03/15"), "2024-03-15");
  assert.equal(dateOf("20240315"), "2024-03-15");
  assert.equal(dateOf("2024-03-15T00:00:00Z"), "2024-03-15");
  assert.equal(dateOf("2024-03"), "2024-03");
  assert.equal(dateOf("2024"), "2024");
  assert.equal(dateOf(2024), "2024");
  assert.equal(dateOf("2023-02-29"), "2023-02");      // no such day
  assert.equal(dateOf("2024-02-29"), "2024-02-29");   // a leap year
  assert.equal(dateOf("2024-13-01"), "2024");         // no such month
  assert.equal(dateOf("March 2024"), "2024");
  assert.equal(dateOf(""), null);
  assert.equal(dateOf(null), null);
});

test("a track's date: the original release's year, refined only by a tag of that same year", { skip: noBin }, () => {
  assert.deepEqual(releaseDateOf({ date: "2019-05-03" }), { year: 2019, date: "2019-05-03" });
  assert.deepEqual(releaseDateOf({ originaldate: "1977", date: "1977-02-04" }), { year: 1977, date: "1977-02-04" });
  // A 2011 remaster's day never lands on the 1977 original.
  assert.deepEqual(releaseDateOf({ originaldate: "1977", date: "2011-09-26" }), { year: 1977, date: "1977" });
  assert.deepEqual(releaseDateOf({ originalyear: 1977, date: "2011-09-26" }), { year: 1977, date: "1977" });
  assert.deepEqual(releaseDateOf({ year: 2001 }), { year: 2001, date: "2001" });
  assert.deepEqual(releaseDateOf({}), { year: null, date: null });
});

test("an album's date is the most precise its tracks agree on, of the album's year", { skip: noBin }, () => {
  assert.equal(albumDateOf(["2020", "2020-06-12", "2020-06-12"], 2020), "2020-06-12");
  assert.equal(albumDateOf(["2020-06", "2020"], 2020), "2020-06");
  assert.equal(albumDateOf(["2019-01-01", "2020"], 2020), "2020");
  assert.equal(albumDateOf([null, null], 2020), "2020");
  assert.equal(albumDateOf(["2020-01-01"], null), null);
});

test("a looked-up day refines the year it agrees with, and nothing else", { skip: noBin }, () => {
  assert.equal(releaseDate(2024, "2024", JSON.stringify({ date: "2024-03-15" })), "2024-03-15");
  assert.equal(releaseDate(2024, "2024-03-15", JSON.stringify({ date: "2024-03-01" })), "2024-03-15");  // the tags' day stands
  assert.equal(releaseDate(2024, "2024", JSON.stringify({ date: "2011-09-26" })), "2024");
  assert.equal(releaseDate(1999, "2024-03-15", null), "1999");       // a hand-edited year drops the tags' day
  assert.equal(releaseDate(null, "2024-03-15", null), null);
  assert.equal(dateKey("2024"), "2024-00-00");
  assert.equal(dateKey("2024-03"), "2024-03-00");
  assert.ok(dateKey("2024") < dateKey("2024-01-05"));
});

/* A library of albums with the given release dates, as a scan would leave it (a track each), behind the program. */
async function libraryOf(t, albums, overrides) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "musicd-dates-"));
  const lib = { root, music: path.join(root, "music"), data: path.join(root, "data") };
  fs.mkdirSync(lib.music);
  fs.mkdirSync(lib.data);
  const s = await libraryServer(t, lib, overrides);
  const ins = s.db.raw.prepare(`INSERT INTO albums(key, title, artist, sort_title, sort_artist, year, date, track_count, added_at, updated_at)
                                VALUES(?, ?, ?, ?, ?, ?, ?, 1, 0, 0)`);
  const track = s.db.raw.prepare("INSERT INTO tracks(album_id, path, mtime, size, title, artist, album, year, date) VALUES(?, ?, 0, 0, 'One', ?, ?, ?, ?)");
  for (const a of albums) {
    const id = ins.run(a.title.toLowerCase(), a.title, a.artist || "Someone", a.title.toLowerCase(), "someone", a.year || null, a.date || null).lastInsertRowid;
    track.run(id, path.join(lib.music, a.title, "01.flac"), a.artist || "Someone", a.title, a.year || null, a.date || null);
  }
  await s.reload();
  return s;
}

test("the Release date sort orders by the day, a year alone at the start of its year, undated last", { skip: noBin, timeout: 60000 }, async (t) => {
  const s = await libraryOf(t, [
    { title: "Yesterday", year: 2026, date: "2026-09-27" },
    { title: "January", year: 2026, date: "2026-01-09" },
    { title: "Year Only", year: 2026, date: "2026" },
    { title: "March", year: 2026, date: "2026-03" },
    { title: "Old", year: 1977, date: "1977-02-04" },
    { title: "No Date" }
  ]);
  const titles = async dir => (await s.getJ("/api/library/albums?sort=year&dir=" + dir)).albums.map(a => a.title);
  assert.deepEqual(await titles("desc"), ["Yesterday", "March", "January", "Year Only", "Old", "No Date"]);
  assert.deepEqual(await titles("asc"), ["Old", "Year Only", "January", "March", "Yesterday", "No Date"]);

  // A day found later moves the album (as the lookup keeps it).
  s.db.raw.prepare("INSERT INTO cache(ns, key, value, ts) VALUES('mbday', 'year only', ?, ?)").run(JSON.stringify({ date: "2026-12-01" }), Date.now());
  await s.reload();
  assert.deepEqual((await titles("desc")).slice(0, 2), ["Year Only", "Yesterday"]);
});

test("MusicBrainz days: title, artist and year must all match; the earliest qualifying day wins", { skip: noBin }, () => {
  const albums = [
    { key: "a", title: "Blue Rev", artist: "Alvvays", year: 2022, date: "2022" },
    { key: "b", title: "Rumours", artist: "Fleetwood Mac", year: 1977, date: "1977" },
    { key: "c", title: "Nothing Here", artist: "Nobody", year: 2020, date: "2020" }
  ];
  const rgs = [
    { title: "Blue Rev", "first-release-date": "2022-10-07", "artist-credit": [{ name: "Alvvays" }] },
    { title: "Blue Rev", "first-release-date": "2022-10-07", "artist-credit": [{ name: "Someone Else" }] },
    { title: "Rumours (Super Deluxe)", "first-release-date": "2013-01-28", "artist-credit": [{ name: "Fleetwood Mac" }] },
    { title: "Rumours", "first-release-date": "1977-02-04", "artist-credit": [{ name: "Fleetwood Mac" }] },
    { title: "Nothing Here", "first-release-date": "2021-01-01", "artist-credit": [{ name: "Nobody" }] }
  ];
  const days = new Map(score({ fn: "days", batches: [{ albums, groups: rgs }] }).days[0]);
  assert.equal(days.get("a"), "2022-10-07");
  assert.equal(days.get("b"), "1977-02-04");
  assert.equal(days.get("c"), null);            // another year's: not this album's day
});

test("the day lookup asks about albums in batches, keeps what it finds, and doesn't ask again", { skip: noBin, timeout: 60000 }, async (t) => {
  const mb = new FakeMusicBrainz([{ id: "r24", title: "Album 24", artist: "Someone", date: "2024-06-01", tracks: [["One", 3]] }]);
  await mb.start();
  t.after(() => mb.stop());
  const albums = [];
  for (let i = 0; i < 25; i++) albums.push({ title: "Album " + i, year: 2000 + i, date: String(2000 + i) });
  albums.push({ title: "Dated", year: 2010, date: "2010-05-05" });
  const s = await libraryOf(t, albums, { mbBaseUrl: mb.baseUrl });
  const asked = () => mb.requests.filter(u => u.startsWith("/ws/2/release-group/?")).map(u => decodeURIComponent(new URL(u, "http://x").searchParams.get("query") || ""));
  const afterScan = () => fetch(s.B + "/internal/jobs/after-scan", { method: "POST", headers: { "X-Mandarin-Front-Key": s.ctx.frontKey } });
  const newest = async () => (await s.getJ("/api/library/albums?sort=year&dir=desc")).albums[0];
  assert.equal((await afterScan()).status, 200);
  // Done once both batches are asked and what was found kept.
  const kept = () => s.db.raw.prepare("SELECT value FROM cache WHERE ns = 'mbday' AND key = 'album 24'").get();
  for (let i = 0; i < 200 && !(asked().length >= 3 && kept()); i++) await sleep(100);
  const q = asked();
  assert.equal(q.length, 3, "25 albums, 10 a request (item 613): " + JSON.stringify(q));
  assert.ok(q[0].includes('"Album 24"'), "newest year first");
  assert.ok(!q.join(" ").includes('"Dated"'), "an album with a day isn't asked about");
  assert.equal((await newest()).title, "Album 24");
  assert.equal(JSON.parse(kept().value).date, "2024-06-01", "kept");
  assert.equal((await afterScan()).status, 200);
  // A window: nothing may be asked again in it.
  await sleep(300);
  assert.equal(asked().length, 3, "nothing asked twice within a month");

  // Kept across a reload (a rescan, a restart).
  await s.reload();
  assert.equal((await newest()).title, "Album 24");
});

test("a day the scan's reading doesn't take, read from the album's own file: TDAT, RELEASEDATE, 2024-3-1 (item 613)", { skip: noBin }, (t) => {
  const { haveFfmpeg, gen } = require("./fixtures");
  if (!haveFfmpeg()) return t.skip("ffmpeg is not installed");
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "musicd-days-"));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const mp3 = { fmt: null, codecArgs: ["-b:a", "128k", "-id3v2_version", "3"] };
  const files = {
    tdat: [path.join(dir, "tdat.mp3"), { ...mp3, tags: { title: "T", date: "1973-03-01" } }],
    releasedate: [path.join(dir, "releasedate.flac"), { tags: { title: "R", date: "1973", RELEASEDATE: "1973-3-1" } }],
    short: [path.join(dir, "short.flac"), { tags: { title: "S", date: "2024-3-1" } }],
    impossible: [path.join(dir, "impossible.flac"), { tags: { title: "I", date: "2024-2-30" } }],
    remaster: [path.join(dir, "remaster.flac"), { tags: { title: "M", ORIGINALDATE: "1977", date: "2011-09-26" } }],
    year: [path.join(dir, "year.flac"), { tags: { title: "Y", date: "1999" } }]
  };
  for (const [file, opts] of Object.values(files)) gen(file, { seconds: 1, ...opts });
  const r = score({ fn: "days", files: Object.values(files).map(([f]) => f).concat([path.join(dir, "none.flac")]) }).inFile;
  const got = Object.fromEntries(Object.keys(files).map((k, i) => [k, r[i]]));
  assert.deepEqual(got.tdat, ["1973-03-01"], "ID3v2.3's TYER and TDAT");
  assert.deepEqual(got.releasedate, ["1973-03-01"]);
  assert.deepEqual(got.short, ["2024-03-01"]);
  assert.deepEqual(got.impossible, [], "no 30 February");
  assert.deepEqual(got.remaster, ["2011-09-26"], "read, but a 1977 album's year never takes it (Fits)");
  assert.deepEqual(got.year, []);
  assert.deepEqual(r[r.length - 1], [], "a file that isn't there: none");
  // The scan's own reading of them is as it always was (music-metadata's).
  assert.equal(releaseDateOf({ date: "1973", releasedate: "1973-3-1" }).date, "1973");
  assert.equal(dateOf("2024-3-1"), "2024");
});

test("an album is searched for without its edition (item 613), a live album still a live one", { skip: noBin }, () => {
  const r = score({ fn: "days", titles: ["Abbey Road - Remastered 2009", "Rumours (Super Deluxe) [2013]", "Blue Train - The Rudy Van Gelder Edition", "Live - At Leeds",
    "Album (Live) (Deluxe)", "Kind of Blue (Legacy Edition)"] });
  assert.deepEqual(r.editionless, ["Abbey Road", "Rumours", "Blue Train", "Live - At Leeds", "Album (Live)", "Kind of Blue"]);
  assert.equal(r.base[4], "album live", "the match's own title rule is as it was");
});

test("days without a search: Identify's match, the same album on Qobuz, the release group the tags name; Look up asks the missed again at once (item 613)", { skip: noBin, timeout: 60000 }, async (t) => {
  const mb = new FakeMusicBrainz([{ id: "g1", title: "Tagged Group", artist: "Someone", date: "1999-04-12", tracks: [["One", 3]] }]);
  await mb.start();
  t.after(() => mb.stop());
  const s = await libraryOf(t, [
    { title: "Tagged Group", year: 1999, date: "1999" },
    { title: "Matched", year: 1988, date: "1988" },
    { title: "Twin", year: 2005, date: "2005" },
    { title: "Missed (Deluxe Edition)", year: 2010, date: "2010" }
  ], { mbBaseUrl: mb.baseUrl });
  s.db.raw.prepare("UPDATE albums SET mb_group = 'g1-rg' WHERE key = 'tagged group'").run();
  s.db.raw.prepare("INSERT INTO album_matches(key, mbid, distance, status, candidate, checked_at) VALUES('matched', 'm1', 0, 'applied', ?, 0)")
    .run(JSON.stringify({ mbid: "m1", group_mbid: "gm", date: "1988-07-04", year: 1988 }));
  s.db.raw.prepare(`INSERT INTO albums(key, title, artist, sort_title, sort_artist, year, date, dir, track_count, added_at, updated_at)
                    VALUES('qobuz:1', 'Twin', 'Someone', 'twin', 'someone', 2005, '2005-02-14', 'qobuz://album/1', 1, 0, 0),
                          ('qobuz:2', 'Only On Qobuz', 'Else', 'only on qobuz', 'else', 2012, '2012-05-05', 'qobuz://album/2', 1, 0, 0)`).run();
  // Kept: favourites of a Qobuz signed in, its albums brought in (the Twin a version of the library's, shown once).
  s.db.raw.prepare("INSERT INTO cache(ns, key, value, ts) VALUES('qobuz-kept', 'qobuz:1', '1', 0), ('qobuz-kept', 'qobuz:2', '1', 0)").run();
  s.db.raw.prepare("INSERT INTO settings(key, value) VALUES('qobuz', ?), ('qobuzSettings', ?)").run(JSON.stringify({ user: "x" }), JSON.stringify({ import: true }));
  await s.reload();
  const searched = () => mb.requests.filter(u => u.startsWith("/ws/2/release-group/?")).map(u => decodeURIComponent(new URL(u, "http://x").searchParams.get("query") || ""));
  const byId = () => mb.requests.filter(u => /^\/ws\/2\/release-group\/[^?/]/.test(u));
  const day = k => { const r = s.db.raw.prepare("SELECT value FROM cache WHERE ns = 'mbday' AND key = ?").get(k); return r ? JSON.parse(r.value).date : undefined; };
  const afterScan = () => fetch(s.B + "/internal/jobs/after-scan", { method: "POST", headers: { "X-Mandarin-Front-Key": s.ctx.frontKey } });
  assert.equal((await afterScan()).status, 200);
  for (let i = 0; i < 200 && day("missed (deluxe edition)") === undefined; i++) await sleep(100);
  assert.equal(day("tagged group"), "1999-04-12", "asked by the group its tags name");
  assert.ok(byId().some(u => u.startsWith("/ws/2/release-group/g1-rg")), JSON.stringify(mb.requests));
  assert.equal(day("matched"), "1988-07-04", "Identify's match's day");
  assert.equal(day("twin"), "2005-02-14", "the same album's on Qobuz");
  assert.equal(day("missed (deluxe edition)"), null, "searched for, and not found");
  const q = searched().join(" ");
  assert.ok(q.includes('releasegroup:"Missed" AND'), "searched for without its edition: " + q);
  for (const k of ["Tagged Group", "Matched", "Twin"]) assert.ok(!q.includes('"' + k + '"'), k + " needed no search: " + q);
  // The Time Machine's count: the library's albums, and Qobuz's and Tidal's too once they are let in.
  let st;
  for (let i = 0; i < 100 && (st = await s.getJ("/api/settings/time-machine")).days.known < 3; i++) await sleep(100);   // read in soon after
  assert.deepEqual(st.days, { known: 3, total: 4 });
  assert.equal((await s.postJ("/api/settings/time-machine", { services: true })).status, 200);
  st = await s.getJ("/api/settings/time-machine");
  assert.deepEqual(st.days, { known: 4, total: 5 });

  // After a scan the miss waits a month; Look up asks again at once.
  const n = searched().length;
  assert.equal((await afterScan()).status, 200);
  await sleep(300);
  assert.equal(searched().length, n, "not again after a scan");
  assert.equal((await s.postJ("/api/time-machine/look-up")).status, 200);
  for (let i = 0; i < 100 && searched().length === n; i++) await sleep(100);
  assert.equal(searched().length, n + 1, "Look up asks about the missed again");
  assert.ok(searched()[n].includes('"Missed"'));
});

test("a database from before release dates gains the columns and keeps everything", { skip: noBin }, () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "musicd-dates-"));
  const made = () => assert.equal(spawnSync(BIN, ["db", dir]).status, 0, "the database made");
  made();
  let raw = new Database(path.join(dir, "musicd.db"));
  raw.prepare("INSERT INTO albums(key, title, artist, year, added_at, updated_at) VALUES('k', 'T', 'A', 1999, 0, 0)").run();
  // Take the columns away again, as a v0.3.12 database had it.
  raw.exec("ALTER TABLE albums DROP COLUMN date; ALTER TABLE tracks DROP COLUMN date;");
  raw.close();
  made();
  raw = new Database(path.join(dir, "musicd.db"));
  const cols = t => raw.prepare(`PRAGMA table_info(${t})`).all().map(c => c.name);
  assert.ok(cols("albums").includes("date"));
  assert.ok(cols("tracks").includes("date"));
  assert.equal(raw.prepare("SELECT year FROM albums WHERE key = 'k'").get().year, 1999);
  raw.close();
});

test("the days found after a library scan, through the server", { timeout: 60000 }, async (t) => {
  const { haveFfmpeg, makeLibrary, gen } = require("./fixtures");
  if (noBin || !haveFfmpeg()) return t.skip(noBin || "ffmpeg is not installed");
  const { signIn } = require("./auth-helper");
  // Album One (1997) and Hi Res (2020) are tagged to the year; Dated to the day.
  const lib = makeLibrary();
  gen(path.join(lib.music, "Artist F", "Dated", "01 One.flac"), { tags: { title: "One", artist: "Artist F", album: "Dated", track: 1, date: "2020-06-01" } });
  // Late's day is in its RELEASEDATE alone (item 613): read from its file, it sorts after Hi Res; a year alone would put it first of 2020.
  gen(path.join(lib.music, "Artist L", "Late", "01 One.flac"), { tags: { title: "One", artist: "Artist L", album: "Late", track: 1, date: "2020", RELEASEDATE: "2020-12-9" } });
  const mb = new FakeMusicBrainz([
    { id: "r1", title: "Hi Res", artist: "Artist B", date: "2020-11-20", tracks: [["Hi 1", 4], ["Hi 2", 4]] },
    // A reissue's group, of another year: never Album One's day.
    { id: "r2", title: "Album One", artist: "Artist A", date: "2011-01-01", tracks: [["Song 1", 2]] }
  ]);
  await mb.start();
  const PORT = ports.port(), B = "http://127.0.0.1:" + PORT;
  const { createServer } = require("./server");
  const srv = createServer({ port: PORT, musicDir: lib.music, dataDir: lib.data, serverIp: "127.0.0.1", sonosHosts: [], upnpMulticast: false, identify: false, mbBaseUrl: mb.baseUrl });
  const ctx = await srv.start();
  try {
    const token = await signIn(B);
    const order = async () => ((await (await fetch(B + "/api/library/albums?sort=year&dir=asc", { headers: { Authorization: "Bearer " + token } })).json()).albums || []).map(a => a.title);
    const t0 = Date.now();
    let titles = [];
    while ((titles = await order()).join() !== "Album One,Dated,Hi Res,Late,Best Of") {
      if (Date.now() - t0 > 20000) assert.fail("Hi Res never got its day: " + titles);
      await sleep(100);
    }
    const asked = mb.requests.map((u, i) => [decodeURIComponent(u), mb.agents[i]]).filter(([u]) => u.startsWith("/ws/2/release-group/?query="));
    assert.ok(asked.some(([u]) => u.includes('releasegroup:"Hi Res" AND artist:"Artist B"') && u.includes('releasegroup:"Album One"')), JSON.stringify(asked));
    assert.ok(!asked.some(([u]) => u.includes('"Dated"')), "an album with its day isn't asked about");
    assert.ok(!asked.some(([u]) => u.includes('"Late"')), "nor one whose file gives it");
    assert.ok(asked.every(([, ua]) => /^Mandarin\//.test(ua)), "asked by the C# server: " + JSON.stringify(asked));
    // Kept across a reload, and not asked again within the month.
    const n = mb.requests.length;
    await ctx.library.reload();
    assert.deepEqual(await order(), ["Album One", "Dated", "Hi Res", "Late", "Best Of"]);
    assert.equal((await fetch(B + "/internal/jobs/after-scan", { method: "POST" })).status, 404, "not without the key");
    assert.equal((await fetch(B + "/internal/jobs/after-scan", { method: "POST", headers: { "X-Mandarin-Front-Key": ctx.frontKey } })).status, 200);
    // A window: nothing may be asked again in it.
    await sleep(300);
    assert.equal(mb.requests.length, n, "nothing asked twice");
  } finally { await srv.stop(); await mb.stop(); }
});
