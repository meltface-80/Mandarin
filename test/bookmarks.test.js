"use strict";
/*
 * The Library's bookmarks on the server (item 567; Mallard's lib/bookmarks.js and bookmark-routes.js): a bookmark is a
 * named view of the Library, its Focus and its sort, kept for every device (/api/bookmarks; BookmarkRoutes.cs,
 * Bookmarks.cs):
 *   - made, listed in the order made, renamed in its place, saved over by a name it has already (any case), deleted;
 *   - fifty at most ("You can have at most 50 bookmarks"), a name of 120 letters at most, none without a name;
 *   - the view made sane: only the Library view's own keys, each one of its own values, the rest dropped;
 *   - in a backup with the other settings, and put back by its restore;
 *   - a Home row of their own (Settings → Home Screen), the first of the owner's.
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

test("bookmarks: made, renamed, saved over by name, deleted; fifty at most; the view made sane; in a backup and restored", { skip, timeout: 90000 }, async () => {
  const lib = makeLibrary();
  const srv = createServer({ port: PORT, musicDir: lib.music, dataDir: lib.data, serverIp: "127.0.0.1", sonosHosts: [], upnpMulticast: false, identify: false });
  const ctx = await srv.start();
  try {
    const token = await signIn(BASE);
    const H = { Authorization: "Bearer " + token, "Content-Type": "application/json" };
    const get = async () => { const r = await fetch(BASE + "/api/bookmarks", { headers: H }); assert.equal(r.status, 200, "GET /api/bookmarks"); return r.json(); };
    const post = async (p, body) => { const r = await fetch(BASE + p, { method: "POST", headers: H, body: JSON.stringify(body) }); return { status: r.status, j: await r.json() }; };

    assert.deepEqual(await get(), { bookmarks: [], max: 50 }, "none yet");

    // Made: the view kept as the Library's, sane; anything else in it dropped.
    const view = { v: 2, sort: "year", dir: "desc", seed: 7, played: "never", prefix: "the", genre: ["Rock", "!Jazz", "Rock", 3, null], decade: [1970],
      source: "local", label: ["Columbia"], evil: "<script>", rate: [] };
    let r = await post("/api/bookmarks", { name: "  Seventies rock  ", view });
    assert.equal(r.status, 200, JSON.stringify(r.j));
    const first = r.j.bookmark;
    assert.match(first.id, /^bm_[0-9a-z]+$/);
    assert.equal(first.name, "Seventies rock", "the name trimmed");
    assert.deepEqual(first.view, { sort: "year", dir: "desc", seed: 7, played: "never", genre: ["Rock", "!Jazz", "3"], source: [], decade: ["1970"],
      format: [], rate: [], bits: [], chan: [], letter: [], added: [] }, "the Library's keys alone, each sane");
    assert.ok(Number.isFinite(first.at));

    // A view of nothing sane: the Library as it opens.
    r = await post("/api/bookmarks", { name: "Odd", view: { sort: "nope", dir: "up", seed: -4, played: "sometimes", genre: "Rock", added: [{}] } });
    assert.deepEqual(r.j.bookmark.view, { sort: "album", dir: "asc", seed: 1, played: "any", genre: [], source: [], decade: [], format: [], rate: [], bits: [],
      chan: [], letter: [], added: [] });
    r = await post("/api/bookmarks", { name: "Shuffled", view: "not a view" });
    assert.equal(r.j.bookmark.view.sort, "album");
    // A sort's own way where none is said.
    r = await post("/api/bookmarks", { name: "Most played", view: { sort: "plays" } });
    assert.equal(r.j.bookmark.view.dir, "desc");

    // No name: refused; a long one cut at 120.
    assert.equal((await post("/api/bookmarks", { name: "   ", view })).status, 400);
    assert.equal((await post("/api/bookmarks", { view })).status, 400);
    r = await post("/api/bookmarks", { name: "x".repeat(200), view });
    assert.equal(r.j.bookmark.name.length, 120);

    // Saved under a name it has already (any case): that one replaced, its id and place kept.
    r = await post("/api/bookmarks", { name: "SEVENTIES ROCK", view: { sort: "artist" } });
    assert.equal(r.j.bookmark.id, first.id);
    assert.equal(r.j.bookmark.at, first.at);
    let list = (await get()).bookmarks;
    assert.deepEqual(list.map(b => b.name), ["SEVENTIES ROCK", "Odd", "Shuffled", "Most played", "x".repeat(120)], "in the order made");
    assert.equal(list[0].view.sort, "artist");

    // Renamed by its id: in its place.
    r = await post("/api/bookmarks", { id: list[1].id, name: "Odd ones", view: list[1].view });
    assert.equal(r.j.bookmark.id, list[1].id);
    list = (await get()).bookmarks;
    assert.deepEqual(list.map(b => b.name).slice(0, 2), ["SEVENTIES ROCK", "Odd ones"]);

    // Deleted; one that isn't there said so.
    assert.deepEqual((await post("/api/bookmarks/delete", { id: list[4].id })).j, { ok: true });
    assert.equal((await post("/api/bookmarks/delete", { id: list[4].id })).status, 404);
    assert.equal((await post("/api/bookmarks/delete", {})).status, 400);
    assert.equal((await get()).bookmarks.length, 4);

    // Fifty at most: the fifty-first refused, a save over one of the fifty still taken.
    for (let i = (await get()).bookmarks.length; i < 50; i++) assert.equal((await post("/api/bookmarks", { name: "View " + i, view: {} })).status, 200);
    r = await post("/api/bookmarks", { name: "One too many", view: {} });
    assert.deepEqual([r.status, r.j], [409, { error: "You can have at most 50 bookmarks" }]);
    assert.equal((await post("/api/bookmarks", { name: "view 10", view: { sort: "random", seed: 42 } })).status, 200, "saved over: no new one");
    list = (await get()).bookmarks;
    assert.equal(list.length, 50);
    assert.deepEqual(list.find(b => b.name === "view 10").view.seed, 42);

    // Home's row: the first of the owner's (after the app's own two), in Settings → Home Screen's list.
    const rows = (await (await fetch(BASE + "/api/settings/home-rows", { headers: H })).json()).rows.map(x => x.id);
    assert.deepEqual(rows.slice(0, 4), ["downloads", "phone", "bookmarks", "later"]);
    // A layout saved before there were bookmarks: theirs at the top of the owner's rows, the rest as saved.
    ctx.db.setSetting("homeRows", [{ id: "random", on: true }, { id: "history", on: false }]);
    const older = (await (await fetch(BASE + "/api/settings/home-rows", { headers: H })).json()).rows.map(x => x.id);
    assert.deepEqual(older.slice(0, 5), ["downloads", "phone", "bookmarks", "random", "history"]);

    // In a backup, and put back by its restore.
    const saved = await (await fetch(BASE + "/api/backup/save", { method: "POST", headers: H, body: JSON.stringify({ include: { settings: true } }) })).json();
    assert.equal(saved.ok, true, JSON.stringify(saved));
    ctx.db.setSetting("bookmarks", []);
    assert.equal((await get()).bookmarks.length, 0);
    const boot0 = await boot();
    const re = await fetch(BASE + "/api/backup/restore/" + saved.backup.id, { method: "POST", headers: H, body: JSON.stringify({ include: { settings: true } }) });
    assert.equal(re.status, 200);
    assert.deepEqual(ctx.db.setting("bookmarks").map(b => b.name), list.map(b => b.name), "every bookmark put back");
    for (let i = 0; i < 300; i++) { const b = await boot(); if (b && b !== boot0) break; await sleep(100); }
  } finally { await srv.stop(); }
});
