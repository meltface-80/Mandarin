"use strict";
/*
 * A favourite taken off while Qobuz hadn't done it yet (item 562). The cache of Qobuz's answers was cleared and Qobuz
 * told; an album's Versions tab, open meanwhile, asked Qobuz's catalogue and marked its albums from the list of
 * favourites — asked then, 1003 still in it, and kept a minute for every state of the library (asked with none). The
 * browser and the search after it showed ✓ on an album no longer a favourite. Now the cache is cleared again once Qobuz
 * has done it, and an answer asked for before a clear is never kept after it.
 */
const ports = require("./ports");
const test = require("node:test");
const assert = require("node:assert");
const path = require("path");
const { haveFfmpeg, makeLibrary } = require("./fixtures");
const { FakeQobuz } = require("./fake-qobuz");
const { signIn } = require("./auth-helper");

const skip = !haveFfmpeg() && "ffmpeg is not installed";
const PORT = ports.port(), B = "http://127.0.0.1:" + PORT;
const sleep = ms => new Promise(r => setTimeout(r, ms));
async function until(fn, ms = 15000) {
  const t0 = Date.now();
  for (;;) {
    const v = await Promise.resolve().then(fn).catch(() => null);
    if (v) return v;
    if (Date.now() - t0 > ms) throw new Error("timed out waiting");
    await sleep(50);
  }
}

test("a favourite taken off while Qobuz hadn't done it yet shows as + after (item 562)", { skip, timeout: 60000 }, async (t) => {
  const lib = makeLibrary();
  const file = path.join(lib.music, "Artist A", "Album One", "01 Song 1.flac");
  const qobuz = new FakeQobuz({ albums: [
    { id: 1003, title: "Q Other", artist: "Someone Else", year: 2020, rate: 44100, bits: 16, tracks: [{ id: 7001, title: "Q Other 1", file, duration: 3 }] }] });
  await qobuz.start();
  t.after(() => qobuz.stop());
  const { createServer } = require("./server");
  const srv = createServer({ port: PORT, musicDir: lib.music, dataDir: lib.data, serverIp: "127.0.0.1", upnpMulticast: false, identify: false,
    qobuzBaseUrl: qobuz.base, qobuzSyncDelayMs: 100000 });
  await srv.start();
  t.after(() => srv.stop());
  const H = { Authorization: "Bearer " + await signIn(B), "Content-Type": "application/json" };
  const api = async (p, body) => {
    const r = await fetch(B + "/api/" + p, body ? { method: "POST", headers: H, body: JSON.stringify(body) } : { headers: H });
    return Object.assign({ status: r.status }, await r.json().catch(() => ({})));
  };
  assert.equal((await api("settings/qobuz/signin", { username: "tester@example.com", password: "pw" })).connected, true);
  await api("settings/qobuz", { import: true });
  await api("qobuz/favorite", { album_id: "1003" });
  assert.ok(qobuz.favourites.has("1003"));

  // Taken off: the cache of Qobuz's answers is cleared and Qobuz told, and while Qobuz hasn't done it yet the list is
  // asked for (the page's state, a list's marks) — the answer, 1003 still in it, was kept a minute.
  const letGo = qobuz.hold("favorite/delete");
  const off = api("qobuz/unfavorite", { album_id: "1003" });
  await until(() => qobuz.parked["favorite/delete"] === 1);
  // The album's page meanwhile: its Versions tab asks Qobuz's catalogue, its albums marked from the list.
  const al = await until(async () => (await api("library/albums?sort=album")).albums.find(a => a.title === "Q Other"));
  assert.equal((await api("album/versions/catalogue?offset=" + al.offset)).status, 200);
  letGo();
  assert.equal((await off).status, 200);
  assert.equal(qobuz.favourites.has("1003"), false);

  // Afterwards, the search and the album's state: not a favourite.
  const found = (await api("qobuz/search?q=Q%20Other")).albums.find(a => String(a.id) === "1003");
  assert.equal(found.favourited, false, "the search marks it + (not a favourite)");
  assert.equal((await api("qobuz/state?album_id=1003")).favourite, false);
});
