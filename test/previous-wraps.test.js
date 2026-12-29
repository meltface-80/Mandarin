"use strict";
/*
 * Previous in the first 5 s of the first track goes to the last, as Lyrion Music Server's jump to -1 does (item 734):
 * before, it began the first track again. Later in a track it still begins it again. On a Bridge (Players), a Sonos (to its queue's last track) and the phone (told to jump there).
 */
const ports = require("./ports");
const test = require("node:test");
const assert = require("node:assert");
const { haveFfmpeg, makeLibrary } = require("./fixtures");
const { FakeSlimPcm } = require("./fake-slim-pcm");
const { FakeHousehold } = require("./fake-sonos");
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

/* A server (the Sonos speakers at [o.sonos] where given): its api. */
async function server(t, o = {}) {
  const PORT = ports.port(), SLIM = ports.port(), B = "http://127.0.0.1:" + PORT;
  const lib = makeLibrary();
  const { createServer } = require("./server");
  const srv = createServer({ port: PORT, musicDir: lib.music, dataDir: lib.data, serverIp: "127.0.0.1", sonosHosts: o.sonos || [],
    upnpHosts: [], upnpMulticast: false, identify: false, slimprotoPort: SLIM });
  await srv.start();
  t.after(() => srv.stop());
  const token = await signIn(B);
  const call = async (method, p, body) => {
    const r = await fetch(B + "/api/" + p, { method, headers: Object.assign({ Authorization: "Bearer " + token }, body ? { "Content-Type": "application/json" } : {}), body: body ? JSON.stringify(body) : undefined });
    return Object.assign({ status: r.status }, await r.json().catch(() => ({})));
  };
  const api = (p, body) => call(body ? "POST" : "GET", p, body);
  await until(async () => (await api("status")).index_count >= 3, 30000, "the library");
  const album = async (title) => (await api("library/albums?sort=album")).albums.find(a => a.title === title);
  const zone = async (id) => (await api("zone-state?zone=" + id)).zone || {};
  const line1 = async (id) => { const z = await zone(id); return z.now_playing && z.now_playing.line1; };
  return { SLIM, call, api, album, zone, line1 };
}

test("a Bridge: Previous in the first seconds of the first track plays the last (item 734)", { skip, timeout: 120000 }, async (t) => {
  const s = await server(t);
  const mac = "02:00:00:00:07:34";
  const bridge = new FakeSlimPcm({ port: s.SLIM, name: "Back", mac });
  t.after(() => bridge.close());
  await bridge.connect();
  const id = "SLIM_" + mac.replace(/:/g, "").toUpperCase();
  await until(async () => (await s.api("audio-devices")).devices.find(x => x.id === id), 20000, "the device");
  assert.equal((await s.call("PATCH", "audio-devices/" + id, { enabled: true })).status, 200);
  await until(async () => (await s.api("zones")).zones.some(z => z.zone_id === id), 20000, "its room");
  assert.equal((await s.api("play", { offset: (await s.album("Album One")).offset, zone_or_output_id: id, kind: "play_now" })).status, 200);
  await until(async () => (await s.zone(id)).state === "playing" && await s.line1(id) === "Song 1", 15000, "Song 1 playing");
  assert.equal((await s.api("control", { zone_or_output_id: id, command: "previous" })).status, 200);
  // At once: the album's 3-second tracks played through reach the last only after 6 s.
  await until(async () => await s.line1(id) === "Song 3", 2500, "on the last track at once");
  await until(async () => (await s.zone(id)).state === "playing", 15000, "the last playing");
});

test("a Sonos: Previous on its first track goes to its queue's last (item 734)", { skip, timeout: 120000 }, async (t) => {
  const house = new FakeHousehold();
  await house.start();
  t.after(() => house.stop());
  const s = await server(t, { sonos: [ports.host(0)] });
  const kitchen = await until(async () => (await s.api("zones")).zones.find(z => z.display_name === "Kitchen"), 20000, "the Kitchen");
  const id = kitchen.zone_id, room = house.room("Kitchen");
  assert.equal((await s.api("play", { offset: (await s.album("Album One")).offset, zone_or_output_id: id, kind: "play_now" })).status, 200);
  await until(() => room.state === "PLAYING" && room.track === 1 && room.queue.length === 3, 15000, "the album playing");
  await until(async () => (await s.zone(id)).state === "playing", 15000, "the room playing");
  room.log.length = 0;
  assert.equal((await s.api("control", { zone_or_output_id: id, command: "previous" })).status, 200, "Previous answered");
  await until(() => room.track === 3, 10000, "on its last track: " + room.track + " " + room.log.join(","));
  assert.equal(room.state, "PLAYING", "playing on");
});

test("the phone: Previous on its first track told to jump to the last (item 734)", { skip, timeout: 120000 }, async (t) => {
  const s = await server(t);
  const h = await s.api("phone/hello", { name: "Pixel back" });
  const zoneId = h.zone_id;
  assert.equal((await s.api("play", { offset: (await s.album("Album One")).offset, zone_or_output_id: zoneId, kind: "play_now" })).status, 200);
  assert.equal((await s.api("phone/state", { index: 0, position: 2, duration: 60, state: "playing", volume: 40 })).status, 200);
  const seq = (await s.api(`phone/commands?after=${h.seq}`)).seq;
  assert.equal((await s.api("control", { zone_or_output_id: zoneId, command: "previous" })).status, 200);
  const got = (await s.api(`phone/commands?after=${seq}`)).commands;
  assert.deepEqual(got.map(c => [c.op, c.index]), [["jump", 2]], "told to jump to the last: " + JSON.stringify(got));
  // Later in the track: the phone's own Previous (back to its start).
  assert.equal((await s.api("phone/state", { index: 0, position: 30, duration: 60, state: "playing", volume: 40 })).status, 200);
  const seq2 = (await s.api(`phone/commands?after=${seq}`)).seq;
  assert.equal((await s.api("control", { zone_or_output_id: zoneId, command: "previous" })).status, 200);
  assert.deepEqual((await s.api(`phone/commands?after=${seq2}`)).commands.map(c => c.op), ["previous"]);
});
