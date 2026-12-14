"use strict";
/*
 * The account's favourites kept (bug list item 623, Services/FavouritesKept.cs). A streamed album's page and every
 * list of a service's albums are marked from the account's favourites; they were asked of the service for each, kept a
 * minute and no longer than the library stayed as it was, so nearly every one waited on the service. Now:
 *   - asked once, then believed: lists, an album's state and a change to the library ask nothing more;
 *   - a favourite added here changes them without asking;
 *   - after a restart, believed from disk at once: an album's state answers while the service is still being asked
 *     (held here), and the ask then made behind the answer is kept.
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
const IDS = "favorite/getUserFavoriteIds";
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
const within = (p, ms, what) => Promise.race([p, sleep(ms).then(() => { throw new Error(what + ": no answer in " + ms + " ms"); })]);

test("the favourites asked once and kept, on disk too: lists and an album's page don't wait on the service (item 623)", { skip, timeout: 90000 }, async (t) => {
  const lib = makeLibrary();
  const file = path.join(lib.music, "Artist A", "Album One", "01 Song 1.flac");
  const album = (id, title) => ({ id, title, artist: "Someone Else", year: 2020, rate: 44100, bits: 16, tracks: [{ id: id * 10, title: title + " 1", file, duration: 3 }] });
  const qobuz = new FakeQobuz({ albums: [album(1003, "Q Other"), album(1004, "Q Fourth"), album(1005, "Q Fifth")] });
  await qobuz.start();
  t.after(() => qobuz.stop());
  qobuz.favourites.add("1003");
  const { createServer } = require("./server");
  const start = async () => {
    const srv = createServer({ port: PORT, musicDir: lib.music, dataDir: lib.data, serverIp: "127.0.0.1", upnpMulticast: false, identify: false,
      qobuzBaseUrl: qobuz.base, qobuzSyncDelayMs: 100000 });
    await srv.start();
    return srv;
  };
  let srv = await start();
  t.after(() => srv.stop());
  const H = { Authorization: "Bearer " + await signIn(B), "Content-Type": "application/json" };
  const api = async (p, body) => {
    const r = await fetch(B + "/api/" + p, body ? { method: "POST", headers: H, body: JSON.stringify(body) } : { headers: H });
    return Object.assign({ status: r.status }, await r.json().catch(() => ({})));
  };
  assert.equal((await api("settings/qobuz/signin", { username: "tester@example.com", password: "pw" })).connected, true);
  const asked = () => qobuz.calls[IDS] || 0;

  // Asked once, then believed: an album's state, the lists, a search, and the library changed in between.
  assert.equal((await api("qobuz/state?album_id=1003")).favourite, true);
  const once = asked();
  assert.ok(once >= 1, "asked the first time");
  assert.equal((await api("qobuz/state?album_id=1004")).favourite, false);
  const found = (await api("qobuz/search?q=Q")).albums;
  assert.equal(found.find(a => String(a.id) === "1003").favourited, true);
  await api("qobuz/open", { album_id: "1005" });   // the library changes: no reason to ask again
  assert.equal((await api("qobuz/state?album_id=1003")).favourite, true);
  await api("qobuz/featured?type=new-releases");
  assert.equal(asked(), once, "not asked again for a page, a list or a change to the library");

  // A favourite added here: known at once, without asking.
  assert.equal((await api("qobuz/favorite", { album_id: "1004" })).favourite, true);
  assert.equal((await api("qobuz/state?album_id=1004")).favourite, true);
  assert.equal(asked(), once, "a favourite added here is known without asking");

  // Restarted: the favourites read from disk, the album's state answered while the service is still being asked.
  await srv.stop();
  srv = await start();
  const letGo = qobuz.hold(IDS);
  const state = await within(api("qobuz/state?album_id=1004"), 5000, "the album's state with the service held");
  assert.equal(state.favourite, true, "kept on disk");
  await until(() => qobuz.parked[IDS] >= 1);   // asked again behind the answer, the kept ids being old
  qobuz.favourites.add("1005");                // the service's own, since
  letGo();
  await until(async () => (await api("qobuz/state?album_id=1005")).favourite === true);
});
