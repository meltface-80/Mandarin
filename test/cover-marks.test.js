"use strict";
/*
 * The streaming service's mark on every cover of a Qobuz or Tidal album (item 565, "service logos everywhere like
 * Mallard"), against a fake Qobuz on loopback and the fake Sonos household: the server's zone-state's now_playing
 * says the service a track streams from ("qobuz"), and nothing for a file of the library; the app draws the mark from it.
 * Skipped where ffmpeg is not found.
 */
const ports = require("./ports");
const test = require("node:test");
const assert = require("node:assert");
const path = require("path");
const { haveFfmpeg, makeLibrary } = require("./fixtures");
const { FakeHousehold } = require("./fake-sonos");
const { FakeQobuz } = require("./fake-qobuz");
const { signIn } = require("./auth-helper");

const skip = !haveFfmpeg() && "ffmpeg is not installed";
const PORT = ports.port(), B = "http://127.0.0.1:" + PORT;
const sleep = ms => new Promise(r => setTimeout(r, ms));
async function until(fn, ms = 20000) {
  const t0 = Date.now();
  for (;;) {
    const v = await Promise.resolve().then(fn).catch(() => null);
    if (v) return v;
    if (Date.now() - t0 > ms) throw new Error("timed out waiting");
    await sleep(100);
  }
}

test("Now playing says the service a track streams from, for its mark (item 565)", { skip, timeout: 240000 }, async (t) => {
  const lib = makeLibrary();
  const cdFiles = [1, 2, 3].map(i => path.join(lib.music, "Artist A", "Album One", `0${i} Song ${i}.flac`));
  const qobuz = new FakeQobuz({ art: path.join(lib.music, "Artist A", "Album One", "cover.jpg"), albums: [
    { id: 1001, title: "Q Album", artist: "Q Artist", year: 2021, rate: 44100, bits: 16, tracks: cdFiles.map((f, i) => ({ id: 5001 + i, title: "Q Song " + (i + 1), file: f, duration: 30 })) },
    { id: 1004, title: "Whitney", artist: "Whitney Houston", year: 1987, rate: 44100, bits: 16, tracks: [{ id: 8001, title: "W 1", file: cdFiles[1], duration: 3 }] }
  ] });
  await qobuz.start();
  t.after(() => qobuz.stop());
  qobuz.favourites.add("1001");
  const house = new FakeHousehold();
  await house.start();
  t.after(() => house.stop());
  const { createServer } = require("./server");
  const srv = createServer({ port: PORT, musicDir: lib.music, dataDir: lib.data, serverIp: "127.0.0.1", sonosHosts: [ports.host(0)],
    upnpMulticast: false, identify: false, qobuzBaseUrl: qobuz.base, qobuzSyncDelayMs: 100000 });
  await srv.start();
  t.after(() => srv.stop());
  const token = await signIn(B);
  const H = { Authorization: "Bearer " + token, "Content-Type": "application/json" };
  const api = async (p, body, method) => {
    const r = await fetch(B + "/api/" + p, body || method ? { method: method || "POST", headers: H, body: JSON.stringify(body || {}) } : { headers: H });
    return Object.assign({ status: r.status }, await r.json().catch(() => ({})));
  };
  await until(async () => (await api("status")).index_count === 3);
  const kitchen = await until(async () => (await api("zones")).zones.find(z => z.display_name === "Kitchen"));
  assert.equal((await api("settings/qobuz/signin", { username: "tester@example.com", password: "pw" })).status, 200);
  await api("settings/qobuz", { import: true });
  const albums = await until(async () => { const a = (await api("library/albums?sort=album")).albums; return a.some(x => x.title === "Q Album") && a; }, 30000);
  const q1 = albums.find(a => a.title === "Q Album"), own = albums.find(a => a.title === "Album One");
  const nowPlaying = async (line3) => until(async () => { const z = (await api("zone-state?zone=" + kitchen.zone_id)).zone; return z && z.now_playing && z.now_playing.line3 === line3 && z.now_playing; });

  // The server: a file of the library says no service; a Qobuz track says Qobuz.
  assert.equal((await api("play", { offset: own.offset, zone_or_output_id: kitchen.zone_id, kind: "play_now" })).ok, true);
  const file = await nowPlaying("Album One");
  assert.equal(file.source, undefined, "a file of the library: no service " + JSON.stringify(file));
  assert.equal((await api("play", { offset: q1.offset, zone_or_output_id: kitchen.zone_id, kind: "play_now" })).ok, true);
  const streamed = await nowPlaying("Q Album");
  assert.equal(streamed.source, "qobuz", "a Qobuz track: its service " + JSON.stringify(streamed));
});
