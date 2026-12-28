"use strict";
/*
 * Add to queue and Play next never start a room, as Lyrion Music Server's addtracks and inserttracks never start a
 * player (item 732): added to an empty queue, the first track added is the one the room is on, stopped, and Play
 * starts it. Only Play now plays. Before, an add to an empty queue played at once. Random Album Radio switched on in a
 * silent room with nothing queued still starts it: that is asked for by hand.
 */
const ports = require("./ports");
const test = require("node:test");
const assert = require("node:assert");
const { haveFfmpeg, makeLibrary } = require("./fixtures");
const { FakeSlimPcm } = require("./fake-slim-pcm");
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

/* A Bridge's room on [s], its queue emptied: the Bridge, and the room's state. */
async function bridgeRoom(t, s, mac) {
  const bridge = new FakeSlimPcm({ port: s.SLIM, name: "Added", mac });
  t.after(() => bridge.close());
  await bridge.connect();
  const id = "SLIM_" + mac.replace(/:/g, "").toUpperCase();
  await until(async () => (await s.api("audio-devices")).devices.find(x => x.id === id), 20000, "the device");
  assert.equal((await s.call("PATCH", "audio-devices/" + id, { enabled: true })).status, 200);
  await until(async () => (await s.api("zones")).zones.some(z => z.zone_id === id), 20000, "its room");
  const zone = async () => (await s.api("zone-state?zone=" + id)).zone || {};
  return { bridge, id, zone };
}

const album = async (s, title) => (await s.api("library/albums?sort=album")).albums.find(a => a.title === title);
const runs = (bridge, from) => bridge.log.slice(from).filter(l => /^strm (s|u)/.test(l));

test("a Bridge with an empty queue: Add to queue and Play next start nothing; Play starts the first added (item 732)", { skip, timeout: 120000 }, async (t) => {
  const s = await server(t);
  const { bridge, id, zone } = await bridgeRoom(t, s, "02:00:00:00:07:32");
  for (const [kind, title, first] of [["queue", "Album One", "Song 1"], ["play_next", "Hi Res", "Hi 1"]]) {
    assert.equal((await s.api("queue/clear", { zone_or_output_id: id })).status, 200);
    await until(async () => (await s.api("queue?zone=" + id)).items.length === 0, 10000, "emptied");
    const from = bridge.log.length;
    assert.equal((await s.api("play", { offset: (await album(s, title)).offset, zone_or_output_id: id, kind })).status, 200);
    await until(async () => (await s.api("queue?zone=" + id)).items.length > 0, 10000, kind + ": queued");
    await sleep(2000);
    const z = await zone();
    assert.equal(z.state, "stopped", kind + ": not started");
    assert.equal(z.now_playing && z.now_playing.line1, first, kind + ": on the first track added");
    assert.deepEqual(runs(bridge, from), [], kind + ": nothing sent to the Bridge: " + bridge.log.slice(from).join(" | "));
    assert.equal((await s.api("control", { zone_or_output_id: id, command: "play" })).status, 200);
    await until(async () => (await zone()).state === "playing", 15000, kind + ": Play plays");
    assert.equal((await zone()).now_playing.line1, first, kind + ": the first added played");
    assert.equal((await s.api("control", { zone_or_output_id: id, command: "stop" })).status, 200);
    await until(async () => (await zone()).state === "stopped", 10000, "stopped");
  }
});

test("the phone with an empty queue: given the list to hold, not to play (item 732)", { skip, timeout: 120000 }, async (t) => {
  const s = await server(t);
  for (const kind of ["queue", "play_next"]) {
    const h = await s.api("phone/hello", { name: "Pixel " + kind });
    const zoneId = h.zone_id;
    await s.api("queue/clear", { zone_or_output_id: zoneId });
    const seq = (await s.api(`phone/commands?after=${h.seq}`)).seq;
    assert.equal((await s.api("play", { offset: (await album(s, "Album One")).offset, zone_or_output_id: zoneId, kind })).status, 200);
    const got = await s.api(`phone/commands?after=${seq}`);
    const load = got.commands.find(c => c.op === "load" || c.op === "insert");
    assert.ok(load, kind + ": the list given: " + JSON.stringify(got.commands));
    assert.equal(load.op, "load", kind + ": the list is the phone's");
    assert.equal(load.play, false, kind + ": not started");
    assert.equal(load.index, 0, kind + ": on its first track");
    assert.equal((await s.api("zone-state?zone=" + zoneId)).zone.state, "stopped", kind + ": the room stopped");
  }
});

test("Random Album Radio switched on in a silent room with nothing queued still starts it (item 732)", { skip, timeout: 120000 }, async (t) => {
  const s = await server(t);
  const { bridge, id, zone } = await bridgeRoom(t, s, "02:00:00:00:07:33");
  const from = bridge.log.length;
  assert.equal((await s.api("radio", { zone: id, enabled: true })).status, 200);
  await until(async () => (await zone()).state === "playing", 20000, "the radio playing");
  assert.ok(runs(bridge, from).length > 0, "a run sent");
});
