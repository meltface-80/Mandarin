"use strict";
/*
 * A streamed album's tracks its service doesn't stream here (bug list item 669). Qobuz lists every track, marking those
 * it won't stream in the account's country (streamable: false); only the others became library rows, so the owner's
 * "NOW That's What I Call Christmas", none of whose tracks Qobuz streams, showed no tracks and Play said "Nothing to
 * play". Now /api/album gives them as `unavailable`, each with its place among the playable ones (`at`), and a service's
 * list says which albums it doesn't stream (`streamable`). One written before, with no tracks, is read again when opened.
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

test("a streamed album's unstreamable tracks are listed in their places, and its tile says so (item 669)", { skip, timeout: 90000 }, async (t) => {
  const lib = makeLibrary();
  const file = path.join(lib.music, "Artist A", "Album One", "01 Song 1.flac");
  const tr = (id, title, streamable = true) => ({ id, title, file, duration: 125, streamable });
  const qobuz = new FakeQobuz({ albums: [
    { id: 1007, title: "Some Play", artist: "Someone", year: 2020, rate: 44100, bits: 16, tracks: [tr(70, "First"), tr(71, "Second", false), tr(72, "Third")] },
    { id: 1008, title: "None Play", artist: "Various Artists", year: 2024, rate: 44100, bits: 16, tracks: [tr(80, "Last Christmas", false), tr(81, "Step Into Christmas", false)] }
  ] });
  await qobuz.start();
  t.after(() => qobuz.stop());
  qobuz.favourites.add("1007"); qobuz.favourites.add("1008");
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

  const page = async (id) => api("album?offset=" + (await api("qobuz/open", { album_id: id })).offset);
  const some = await page("1007");
  assert.deepEqual(some.tracks.map(x => x.title), ["First", "Third"], "the ones Qobuz streams play, as before");
  assert.deepEqual(some.unavailable.map(x => [x.title, x.track_no, x.at, x.duration]), [["Second", 2, 1, 125]], "the other in its place: after the first");

  const none = await page("1008");
  assert.deepEqual(none.tracks, []);
  assert.deepEqual(none.unavailable.map(x => [x.title, x.at]), [["Last Christmas", 0], ["Step Into Christmas", 0]], "every track listed, none playable");

  // An album written before item 669 (no tracks, nothing kept of why) is read from Qobuz again when opened.
  const db = new (require("better-sqlite3"))(path.join(lib.data, "musicd.db"));
  t.after(() => db.close());
  const keptFor = (id) => db.prepare("SELECT value FROM cache WHERE ns = 'qobuz-unavailable' AND key = ?").get("qobuz:" + id);
  assert.ok(keptFor("1008"), "kept when written");
  db.prepare("DELETE FROM cache WHERE ns = 'qobuz-unavailable'").run();
  await api("qobuz/open", { album_id: "1008" });
  assert.equal(JSON.parse(keptFor("1008").value).length, 2, "read again on opening, its unavailable tracks kept");
  await api("qobuz/open", { album_id: "1007" });
  assert.equal(keptFor("1007"), undefined, "one with tracks isn't read again for a tap");

  const favs = (await api("qobuz/favourites")).albums;
  assert.equal(favs.find(a => String(a.id) === "1008").streamable, false, "its tile can say it isn't streamed here");
  assert.equal(favs.find(a => String(a.id) === "1007").streamable, true);
});
