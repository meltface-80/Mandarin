"use strict";
/*
 * The account's favourite albums, the list, kept (bug list item 668, Services/FavouriteAlbumsKept.cs). The browsers'
 * Favourites tab and Home's Qobuz icon asked the service for every page of the favourites each time, kept a minute: on
 * the owner's 13,305 the app's 6 s ran out ("Couldn't load: timeout"). Now:
 *   - after a restart, the list answers from disk while the service is still being asked (held here), and the ask made
 *     behind the answer is kept: a favourite made on the service since shows up;
 *   - a favourite taken away here leaves the list at once;
 *   - a favourite added here is in the next list (the list asked again and waited for).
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
const LIST = "favorite/getUserFavorites";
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

test("the favourite albums kept, on disk too: the list answers while the service is slow (item 668)", { skip, timeout: 90000 }, async (t) => {
  const lib = makeLibrary();
  const file = path.join(lib.music, "Artist A", "Album One", "01 Song 1.flac");
  const album = (id, title) => ({ id, title, artist: "Someone Else", year: 2020, rate: 44100, bits: 16, tracks: [{ id: id * 10, title: title + " 1", file, duration: 3 }] });
  const qobuz = new FakeQobuz({ albums: [album(1003, "Q Third"), album(1004, "Q Fourth"), album(1005, "Q Fifth"), album(1006, "Q Sixth")] });
  await qobuz.start();
  t.after(() => qobuz.stop());
  qobuz.favourites.add("1003"); qobuz.dates.set("1003", 1700000000);
  qobuz.favourites.add("1004"); qobuz.dates.set("1004", 1800000000);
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
  const listed = async () => (await api("qobuz/favourites")).albums.map(a => String(a.id));
  assert.equal((await api("settings/qobuz/signin", { username: "tester@example.com", password: "pw" })).connected, true);
  assert.deepEqual(await listed(), ["1004", "1003"], "newest first");

  // Restarted, the service held: the list answers from disk, and is asked again behind the answer.
  await srv.stop();
  srv = await start();
  const letGo = qobuz.hold(LIST);
  const kept = await within(api("qobuz/favourites"), 5000, "the favourites with the service held");
  assert.deepEqual(kept.albums.map(a => String(a.id)), ["1004", "1003"], "kept on disk");
  assert.equal(kept.albums[0].favourited, true, "marked as before");
  await until(() => qobuz.parked[LIST] >= 1);   // asked again behind the answer, the kept list being old
  qobuz.favourites.add("1005"); qobuz.dates.set("1005", 1900000000);   // the service's own, since
  letGo();
  await until(async () => (await listed())[0] === "1005");

  // Taken away here: gone from the list at once. Added here: in the next list.
  assert.equal((await api("qobuz/unfavorite", { album_id: "1004" })).favourite, false);
  assert.deepEqual(await listed(), ["1005", "1003"]);
  qobuz.dates.set("1006", 2000000000);
  assert.equal((await api("qobuz/favorite", { album_id: "1006" })).favourite, true);
  assert.deepEqual(await listed(), ["1006", "1005", "1003"]);
});
