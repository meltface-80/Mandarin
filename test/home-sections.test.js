"use strict";
/*
 * A Qobuz or Tidal section on Home, on the server (item 568; Mallard's items 270 to 274, ApiHomeApps.pm): a section held
 * in its browser and added (POST /api/home/services/add) is a row of Home's layout (HomeSections.cs,
 * HomeSectionRoutes.cs, SettingsRoutes.cs), kept for every device:
 *   - at the top of the owner's rows (under the app's own two), switched on, with its service, tab and title; added
 *     again, it stays where it is ("added": false); what isn't a section refused;
 *   - moved as the other rows; a layout saved by an older page or app (which lists no section) keeps them where they
 *     were; switched off, forgotten until added again;
 *   - in a backup with the other settings ("homeRows"), and put back by its restore.
 */
const ports = require("./ports");
const test = require("node:test");
const assert = require("node:assert");
const { makeLibrary } = require("./fixtures");
const { signIn } = require("./auth-helper");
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
    assert.deepEqual(r.j.rows.slice(0, 4).map(x => x.id), ["downloads", "phone", "svc:qobuz:best-sellers", "bookmarks"]);
    assert.deepEqual(r.j.rows[2], { id: "svc:qobuz:best-sellers", on: true, service: "qobuz", tab: "best-sellers", title: "Best Sellers", unavailable: null });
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
    assert.deepEqual(r.j.rows.slice(2, 5).map(x => x.id), ["svc:tidal:new-releases", "svc:tidal:rising", "svc:qobuz:best-sellers"], "the newest at the top");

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
      [[2, "svc:tidal:new-releases"], [3, "svc:tidal:rising"], [got.length - 1, "svc:qobuz:best-sellers"]]);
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
    assert.equal(r.j.rows[2].id, "svc:tidal:rising");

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

test("Home's sections: twenty-four at most", { skip, timeout: 60000 }, async () => {
  const lib = makeLibrary();
  const srv = createServer({ port: PORT, musicDir: lib.music, dataDir: lib.data, serverIp: "127.0.0.1", sonosHosts: [], upnpMulticast: false, identify: false });
  await srv.start();
  try {
    const token = await signIn(BASE);
    const H = { Authorization: "Bearer " + token, "Content-Type": "application/json" };
    const add = async tab => { const r = await fetch(BASE + "/api/home/services/add", { method: "POST", headers: H, body: JSON.stringify({ service: "tidal", tab, title: tab }) }); return { status: r.status, j: await r.json() }; };
    for (let i = 0; i < 24; i++) assert.equal((await add("list-" + i)).status, 200);
    const r = await add("one-too-many");
    assert.deepEqual([r.status, r.j], [409, { error: "Home has room for 24 sections" }]);
    assert.equal((await add("list-3")).j.added, false, "one there already still answered");
  } finally { await srv.stop(); }
});
