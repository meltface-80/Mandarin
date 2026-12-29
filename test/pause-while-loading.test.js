"use strict";
/*
 * Paused while its track still buffers, a Bridge or a Squeezelite is not started once the track is buffered (item
 * 737): Play starts it. Before, Play now asked for the track to start as soon as it was buffered (STMl), and a Pause in
 * between left that standing: the room played by itself a moment after it was paused (seen as item 730's test failing
 * on CI's slower machines).
 */
const ports = require("./ports");
const test = require("node:test");
const assert = require("node:assert");
const { haveFfmpeg, makeLibrary } = require("./fixtures");
const { FakeSlimPcm } = require("./fake-slim-pcm");
const { FakeSlim } = require("./fake-slim");
const { signIn } = require("./auth-helper");

const skip = !haveFfmpeg() && "ffmpeg is not installed";
const sleep = ms => new Promise(r => setTimeout(r, ms));
async function until(fn, ms = 15000, what = "") {
  const t0 = Date.now();
  for (;;) {
    const v = await Promise.resolve().then(fn).catch(() => null);
    if (v) return v;
    if (Date.now() - t0 > ms) throw new Error("timed out waiting" + (what ? ": " + what : ""));
    await sleep(50);
  }
}

/* A server (UPnP [o.dev] as a device where given), the library made by [o.more]: its api. */
async function server(t, o = {}) {
  const PORT = ports.port(), SLIM = ports.port(), B = "http://127.0.0.1:" + PORT;
  const lib = makeLibrary();
  if (o.more) o.more(lib);
  const { createServer } = require("./server");
  const srv = createServer({ port: PORT, musicDir: lib.music, dataDir: lib.data, serverIp: "127.0.0.1", sonosHosts: [],
    upnpHosts: o.dev ? [o.dev.location] : [], upnpMulticast: false, identify: false, slimprotoPort: SLIM });
  await srv.start();
  t.after(() => srv.stop());
  const token = await signIn(B);
  const call = async (method, p, body) => {
    const r = await fetch(B + "/api/" + p, { method, headers: Object.assign({ Authorization: "Bearer " + token }, body ? { "Content-Type": "application/json" } : {}), body: body ? JSON.stringify(body) : undefined });
    return Object.assign({ status: r.status }, await r.json().catch(() => ({})));
  };
  const api = (p, body) => call(body ? "POST" : "GET", p, body);
  await until(async () => (await api("status")).index_count >= 3, 30000, "the library");
  return { SLIM, call, api };
}

for (const [name, Player, mac] of [["a Bridge", FakeSlimPcm, "02:00:00:00:07:37"], ["a Squeezelite", FakeSlim, "02:00:00:00:07:38"]]) {
  test(`${name} paused while its track buffers: not started once buffered, Play starts it (item 737)`, { skip, timeout: 120000 }, async (t) => {
    const s = await server(t);
    const player = new Player({ port: s.SLIM, name: "Slow", mac, loadedMs: 1500 });
    t.after(() => player.close());
    await player.connect();
    const id = "SLIM_" + mac.replace(/:/g, "").toUpperCase();
    await until(async () => (await s.api("audio-devices")).devices.find(x => x.id === id), 20000, "the device");
    assert.equal((await s.call("PATCH", "audio-devices/" + id, { enabled: true })).status, 200);
    await until(async () => (await s.api("zones")).zones.some(z => z.zone_id === id), 20000, "its room");
    const zone = async () => (await s.api("zone-state?zone=" + id)).zone || {};
    const control = async (command) => assert.equal((await s.api("control", { zone_or_output_id: id, command })).status, 200);
    const album = (await s.api("library/albums?sort=album")).albums.find(a => a.title === "Album One");
    assert.equal((await s.api("play", { offset: album.offset, zone_or_output_id: id, kind: "play_now" })).status, 200);
    await until(() => player.log.some(l => l.startsWith("strm s")), 10000, "the track given");
    await control("pause");
    const from = player.log.length;
    await sleep(3500);
    assert.deepEqual(player.log.slice(from).filter(l => l === "strm u"), [], "not started once buffered: " + player.log.slice(from).join(" | "));
    assert.notEqual((await zone()).state, "playing", "the room not playing");
    await control("play");
    await until(async () => (await zone()).state === "playing", 15000, "Play plays");
  });
}

test("a Bridge paused after it was told to go on, before it is heard: paused once heard, the room paused, Play plays (item 737)", { skip, timeout: 120000 }, async (t) => {
  const s = await server(t);
  const mac = "02:00:00:00:07:39";
  const player = new FakeSlimPcm({ port: s.SLIM, name: "Late", mac, firstSoundMs: 1500 });
  t.after(() => player.close());
  await player.connect();
  const id = "SLIM_" + mac.replace(/:/g, "").toUpperCase();
  await until(async () => (await s.api("audio-devices")).devices.find(x => x.id === id), 20000, "the device");
  assert.equal((await s.call("PATCH", "audio-devices/" + id, { enabled: true })).status, 200);
  await until(async () => (await s.api("zones")).zones.some(z => z.zone_id === id), 20000, "its room");
  const zone = async () => (await s.api("zone-state?zone=" + id)).zone || {};
  const control = async (command) => assert.equal((await s.api("control", { zone_or_output_id: id, command })).status, 200);
  const album = (await s.api("library/albums?sort=album")).albums.find(a => a.title === "Album One");
  assert.equal((await s.api("play", { offset: album.offset, zone_or_output_id: id, kind: "play_now" })).status, 200);
  await until(() => player.log.includes("strm u"), 10000, "told to go on");
  await control("pause");
  await until(() => player.playing, 10000, "heard");
  await sleep(2500);
  assert.equal(player.paused, true, "paused once heard: " + player.log.join(" | "));
  assert.equal((await zone()).state, "paused", "the room paused");
  await control("play");
  await until(async () => (await zone()).state === "playing" && !player.paused, 15000, "Play plays");
});

// Item 739: told to go on, a Squeezelite says so (STMr, STMs) a moment later; paused in that moment, the room read as
// playing once it said so, before its pause was heard, and a queue edit then played on.
test("a Squeezelite paused while its start is on its way: the room paused, never playing, and Play plays (item 739)", { skip, timeout: 120000 }, async (t) => {
  const s = await server(t);
  const mac = "02:00:00:00:07:39";
  // A track of 30 s: one of 2 s, the fake's own, could end before a pause or stop on its way (1.5 s each way) reached
  // it on a busy machine, and nothing was left to pause (item 740).
  const player = new FakeSlim({ port: s.SLIM, name: "Far", mac, lagMs: 1500, seconds: 30 });
  t.after(() => player.close());
  await player.connect();
  const id = "SLIM_" + mac.replace(/:/g, "").toUpperCase();
  await until(async () => (await s.api("audio-devices")).devices.find(x => x.id === id), 20000, "the device");
  assert.equal((await s.call("PATCH", "audio-devices/" + id, { enabled: true })).status, 200);
  await until(async () => (await s.api("zones")).zones.some(z => z.zone_id === id), 20000, "its room");
  const zone = async () => (await s.api("zone-state?zone=" + id)).zone || {};
  const control = async (command) => assert.equal((await s.api("control", { zone_or_output_id: id, command })).status, 200);
  const album = (await s.api("library/albums?sort=album")).albums.find(a => a.title === "Album One");
  assert.equal((await s.api("play", { offset: album.offset, zone_or_output_id: id, kind: "play_now" })).status, 200);
  await until(() => player.log.includes("strm u"), 20000, "told to go on");
  await control("pause");
  const seen = [];
  for (const t0 = Date.now(); Date.now() - t0 < 5000;) { seen.push((await zone()).state); await sleep(100); }
  assert.ok(!seen.includes("playing"), "never read as playing: " + seen.join(" "));
  assert.equal(player.paused, true, "the player paused");
  assert.equal(seen[seen.length - 1], "paused", "the room paused");
  await control("play");
  await until(async () => (await zone()).state === "playing" && !player.paused, 20000, "Play plays");
});

// Item 739: what a Squeezelite says of the stream it was told to stop, on its way when it was told, is of that stream:
// stopped as it began, the room read as playing until it was polled again, and a queue edit then played on.
test("a Squeezelite stopped while its start is on its way: the room stays stopped (item 739)", { skip, timeout: 120000 }, async (t) => {
  const s = await server(t);
  const mac = "02:00:00:00:07:40";
  // A track of 30 s: one of 2 s, the fake's own, could end before a pause or stop on its way (1.5 s each way) reached
  // it on a busy machine, and nothing was left to pause (item 740).
  const player = new FakeSlim({ port: s.SLIM, name: "Far", mac, lagMs: 1500, seconds: 30 });
  t.after(() => player.close());
  await player.connect();
  const id = "SLIM_" + mac.replace(/:/g, "").toUpperCase();
  await until(async () => (await s.api("audio-devices")).devices.find(x => x.id === id), 20000, "the device");
  assert.equal((await s.call("PATCH", "audio-devices/" + id, { enabled: true })).status, 200);
  await until(async () => (await s.api("zones")).zones.some(z => z.zone_id === id), 20000, "its room");
  const zone = async () => (await s.api("zone-state?zone=" + id)).zone || {};
  const album = (await s.api("library/albums?sort=album")).albums.find(a => a.title === "Album One");
  assert.equal((await s.api("play", { offset: album.offset, zone_or_output_id: id, kind: "play_now" })).status, 200);
  await until(() => player.log.includes("strm u"), 20000, "told to go on");
  assert.equal((await s.api("control", { zone_or_output_id: id, command: "stop" })).status, 200);
  const seen = [];
  for (const t0 = Date.now(); Date.now() - t0 < 5000;) { seen.push((await zone()).state); await sleep(100); }
  assert.ok(!seen.includes("playing"), "never read as playing: " + seen.join(" "));
  assert.equal(seen[seen.length - 1], "stopped", "the room stopped");
});
