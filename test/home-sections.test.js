"use strict";
/*
 * A Qobuz or Tidal section on Home, on the server (item 568; Mallard's items 270 to 274, ApiHomeApps.pm): a section held
 * in its browser and added (POST /api/home/services/add) is a row of Home's layout (HomeSections.cs,
 * HomeSectionRoutes.cs, SettingsRoutes.cs), kept for every device:
 *   - at the top of Home and of Settings → Home Screen (above every row, as Mallard's), switched on, with its service,
 *     tab and title; added again, it stays where it is ("added": false); what isn't a section refused; as many as are
 *     added (Mallard keeps no count);
 *   - moved as the other rows; a layout saved by an older page or app (which lists no section) keeps them where they
 *     were; switched off, forgotten until added again;
 *   - in a backup with the other settings ("homeRows"), and put back by its restore;
 *   - its albums, chosen on its wall or its carousel, made the library's rows (POST /api/home/services/open), then
 *     played or queued as any albums (/api/play-multi), against a fake Qobuz and the fake Sonos household.
 */
const ports = require("./ports");
const test = require("node:test");
const assert = require("node:assert");
const { signIn } = require("./auth-helper");
const path = require("path");
const { makeLibrary, haveFfmpeg } = require("./fixtures");
const { FakeQobuz } = require("./fake-qobuz");
const { FakeHousehold } = require("./fake-sonos");
const { createServer, built } = require("./server");

const skip = built();
const PORT = ports.port(), BASE = "http://127.0.0.1:" + PORT;
const sleep = ms => new Promise(r => setTimeout(r, ms));
const boot = async () => { try { return (await (await fetch(BASE + "/server-info")).json()).boot; } catch (e) { return null; } };

test("Home's Qobuz and Tidal sections: added at the top, moved, kept by an older layout's save, switched off and forgotten; in a backup", { skip, timeout: 90000 }, async () => {
  const lib = makeLibrary();
  const srv = createServer({ port: PORT, musicDir: lib.music, dataDir: lib.data, serverIp: "127.0.0.1", sonosHosts: [], upnpMulticast: false, identify: false });
  const ctx = await srv.start();
  try {
    const token = await signIn(BASE);
    const H = { Authorization: "Bearer " + token, "Content-Type": "application/json" };
    const rows = async () => { const r = await fetch(BASE + "/api/settings/home-rows", { headers: H }); assert.equal(r.status, 200); return (await r.json()).rows; };
    const post = async (p, body) => { const r = await fetch(BASE + p, { method: "POST", headers: H, body: JSON.stringify(body) }); return { status: r.status, j: await r.json().catch(() => ({})) }; };
    const add = body => post("/api/home/services/add", body);
    const save = list => post("/api/settings/home-rows", { rows: list });

    const before = await rows();
    assert.ok(!before.some(r => /^svc:/.test(r.id)), "none to start");

    // Added: at the top of the owner's rows, on, its parts said.
    let r = await add({ service: "qobuz", tab: "best-sellers", title: "  Best Sellers " });
    assert.equal(r.status, 200, JSON.stringify(r.j));
    assert.equal(r.j.ok, true);
    assert.equal(r.j.id, "svc:qobuz:best-sellers");
    assert.equal(r.j.added, true);
    assert.deepEqual(r.j.rows.slice(0, 4).map(x => x.id), ["svc:qobuz:best-sellers", "downloads", "phone", "bookmarks"], "above every row");
    assert.deepEqual(r.j.rows[0], { id: "svc:qobuz:best-sellers", on: true, service: "qobuz", tab: "best-sellers", title: "Best Sellers", unavailable: null });
    assert.deepEqual(await rows(), r.j.rows, "kept: every device reads it");

    // Added again: where it is, said so.
    r = await add({ service: "qobuz", tab: "best-sellers", title: "Best Sellers" });
    assert.equal(r.j.added, false);
    assert.equal(r.j.rows.filter(x => x.id === "svc:qobuz:best-sellers").length, 1);

    // What isn't a section: refused, nothing kept.
    for (const bad of [{ service: "spotify", tab: "x", title: "X" }, { service: "qobuz", tab: "../etc", title: "X" }, { service: "qobuz", tab: "new-releases", title: "  " },
      { service: "tidal", title: "No tab" }, "a string"]) {
      assert.equal((await add(bad)).status, 400, JSON.stringify(bad));
    }
    // A long name cut at 80.
    r = await add({ service: "tidal", tab: "rising", title: "R".repeat(200) });
    assert.equal(r.j.rows.find(x => x.id === "svc:tidal:rising").title.length, 80);
    r = await add({ service: "tidal", tab: "new-releases", title: "New Releases" });
    assert.deepEqual(r.j.rows.slice(0, 3).map(x => x.id), ["svc:tidal:new-releases", "svc:tidal:rising", "svc:qobuz:best-sellers"], "the newest at the top");

    // Moved as Settings → Home Screen moves the rows (ids and switches only): kept where put, its parts kept.
    let list = (await rows()).map(x => ({ id: x.id, on: x.on }));
    const q = list.splice(list.findIndex(x => x.id === "svc:qobuz:best-sellers"), 1)[0];
    list.push(q);
    r = await save(list);
    assert.equal(r.status, 200, JSON.stringify(r.j));
    let got = await rows();
    assert.equal(got[got.length - 1].id, "svc:qobuz:best-sellers");
    assert.equal(got[got.length - 1].title, "Best Sellers");

    // An older page or app saves a layout without them: each kept at its place.
    const older = got.filter(x => !/^svc:/.test(x.id)).map(x => ({ id: x.id, on: x.id === "random" ? false : x.on }));
    r = await save(older);
    assert.equal(r.status, 200);
    got = await rows();
    assert.deepEqual(got.filter(x => /^svc:/.test(x.id)).map(x => [got.indexOf(x), x.id]),
      [[0, "svc:tidal:new-releases"], [1, "svc:tidal:rising"], [got.length - 1, "svc:qobuz:best-sellers"]]);
    assert.equal(got.find(x => x.id === "random").on, false, "the rest as saved");

    // A section the server doesn't keep can't be made by a save.
    r = await save(got.map(x => ({ id: x.id, on: x.on })).concat([{ id: "svc:qobuz:press-awards", on: true }]));
    assert.ok(!(await rows()).some(x => x.id === "svc:qobuz:press-awards"));

    // Switched off: forgotten, until added again (then at the top).
    r = await save((await rows()).map(x => ({ id: x.id, on: x.id === "svc:tidal:rising" ? false : x.on })));
    assert.equal(r.status, 200);
    assert.ok(!r.j.rows.some(x => x.id === "svc:tidal:rising"), "forgotten");
    assert.ok(!(await rows()).some(x => x.id === "svc:tidal:rising"));
    r = await add({ service: "tidal", tab: "rising", title: "Rising" });
    assert.equal(r.j.added, true);
    assert.equal(r.j.rows[0].id, "svc:tidal:rising");

    // In a backup, and put back by its restore.
    const kept = (await rows()).filter(x => /^svc:/.test(x.id)).map(x => [x.id, x.title]);
    const saved = await (await fetch(BASE + "/api/backup/save", { method: "POST", headers: H, body: JSON.stringify({ include: { settings: true } }) })).json();
    assert.equal(saved.ok, true, JSON.stringify(saved));
    ctx.db.setSetting("homeRows", [{ id: "later", on: true }]);
    assert.ok(!(await rows()).some(x => /^svc:/.test(x.id)), "gone before the restore");
    const boot0 = await boot();
    const re = await fetch(BASE + "/api/backup/restore/" + saved.backup.id, { method: "POST", headers: H, body: JSON.stringify({ include: { settings: true } }) });
    assert.equal(re.status, 200);
    assert.deepEqual(ctx.db.setting("homeRows").filter(x => /^svc:/.test(x.id)).map(x => [x.id, x.title]), kept, "every section put back");
    for (let i = 0; i < 300; i++) { const b = await boot(); if (b && b !== boot0) break; await sleep(100); }
  } finally { await srv.stop(); }
});

test("Home's sections: as many as are added, none refused for their number", { skip, timeout: 60000 }, async () => {
  const lib = makeLibrary();
  const srv = createServer({ port: PORT, musicDir: lib.music, dataDir: lib.data, serverIp: "127.0.0.1", sonosHosts: [], upnpMulticast: false, identify: false });
  await srv.start();
  try {
    const token = await signIn(BASE);
    const H = { Authorization: "Bearer " + token, "Content-Type": "application/json" };
    const add = async tab => { const r = await fetch(BASE + "/api/home/services/add", { method: "POST", headers: H, body: JSON.stringify({ service: "tidal", tab, title: tab }) }); return { status: r.status, j: await r.json() }; };
    for (let i = 0; i < 30; i++) assert.equal((await add("list-" + i)).status, 200, "section " + i);
    const rows = (await (await fetch(BASE + "/api/settings/home-rows", { headers: H })).json()).rows;
    assert.equal(rows.filter(x => /^svc:/.test(x.id)).length, 30);
    assert.equal(rows[0].id, "svc:tidal:list-29", "the last added the first");
    assert.equal((await add("list-3")).j.added, false, "one there already still answered");
  } finally { await srv.stop(); }
});

test("a section's albums made the library's rows, then queued as any albums", { skip: skip || (!haveFfmpeg() && "ffmpeg is not installed"), timeout: 120000 }, async (t) => {
  const lib = makeLibrary();
  const song = path.join(lib.music, "Artist A", "Album One", "01 Song 1.flac");
  const qobuz = new FakeQobuz({ art: path.join(lib.music, "Artist A", "Album One", "cover.jpg"), albums: [
    { id: 1001, title: "Q Album", artist: "Q Artist", year: 2021, rate: 44100, bits: 16, tracks: [{ id: 5001, title: "Q Song", file: song, duration: 3 }, { id: 5002, title: "Q Song 2", file: song, duration: 3 }] },
    { id: 1002, title: "Q Second", artist: "Q Other", year: 2020, rate: 44100, bits: 16, tracks: [{ id: 5003, title: "Q Song 3", file: song, duration: 3 }] }
  ] });
  await qobuz.start();
  t.after(() => qobuz.stop());
  const house = new FakeHousehold();
  await house.start();
  t.after(() => house.stop());
  const srv = createServer({ port: PORT, musicDir: lib.music, dataDir: lib.data, serverIp: "127.0.0.1", sonosHosts: [ports.host(0)], upnpMulticast: false, identify: false,
    qobuzBaseUrl: qobuz.base, qobuzSyncDelayMs: 100000 });
  await srv.start();
  t.after(() => srv.stop());
  const token = await signIn(BASE);
  const H = { Authorization: "Bearer " + token, "Content-Type": "application/json" };
  const post = async (p, body) => { const r = await fetch(BASE + p, { method: "POST", headers: H, body: JSON.stringify(body) }); return { status: r.status, j: await r.json().catch(() => ({})) }; };
  const open = body => post("/api/home/services/open", body);

  // What isn't a section's albums: refused.
  for (const bad of [{ service: "spotify", album_ids: ["1"] }, { service: "qobuz" }, { service: "qobuz", album_ids: [] }, { service: "qobuz", album_ids: [{}] },
    { service: "qobuz", album_ids: ["x".repeat(65)] }, { service: "qobuz", album_ids: Array.from({ length: 401 }, (_, i) => String(i)) }]) {
    assert.equal((await open(bad)).status, 400, JSON.stringify(bad).slice(0, 80));
  }
  // Signed out: said so.
  const out = await open({ service: "qobuz", album_ids: ["1001"] });
  assert.deepEqual([out.status, out.j.connected], [409, false], "not 401: the page would read it as signed out of Mandarin");

  assert.equal((await post("/api/settings/qobuz/signin", { username: "tester@example.com", password: "pw" })).status, 200);
  // Made rows, in the order asked; one the service hasn't left out and counted.
  const r = await open({ service: "qobuz", album_ids: ["1002", 1001, "9999"] });
  assert.equal(r.status, 200, JSON.stringify(r.j));
  assert.deepEqual(r.j.albums.map(a => a.album_id), ["1002", "1001"]);
  assert.equal(r.j.failed, 1);
  for (const [a, title] of [[r.j.albums[0], "Q Second"], [r.j.albums[1], "Q Album"]]) {
    const got = await (await fetch(BASE + "/api/album?offset=" + a.offset, { headers: H })).json();
    assert.equal(got.album.title, title, "a row of the library's");
  }
  // Asked again: the same rows.
  assert.deepEqual((await open({ service: "qobuz", album_ids: ["1001"] })).j.albums, [r.j.albums[1]]);

  // Then queued as any albums are: every track of both, in that order.
  let kitchen = null;
  for (let i = 0; i < 150 && !kitchen; i++) { kitchen = ((await (await fetch(BASE + "/api/zones", { headers: H })).json()).zones || []).find(z => z.display_name === "Kitchen"); if (!kitchen) await sleep(100); }
  assert.ok(kitchen, "the fake room");
  const q = await post("/api/play-multi", { offsets: r.j.albums.map(a => a.offset), zone_or_output_id: kitchen.zone_id, kind: "queue" });
  assert.equal(q.status, 200, JSON.stringify(q.j));
  assert.equal(q.j.queued, 2);
  const room = house.room("Kitchen");
  for (let i = 0; i < 100 && room.queue.length < 3; i++) await sleep(100);
  assert.equal(room.queue.length, 3, "Q Second's track, then Q Album's two");
});
