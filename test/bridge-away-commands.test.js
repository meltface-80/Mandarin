"use strict";
/*
 * While a Mandarin Bridge is away (updating itself, its power cut), its room takes Pause, Stop and the queue's edits
 * that play nothing, as Lyrion Music Server's playlist does for a player away (item 736). Before, each was refused
 * ("isn't on the network"), and the Bridge played on by itself when it was back (item 729) whatever was asked of it
 * meanwhile. Now any of them cancels that: back, it waits for Play. Play while it is away is still refused.
 */
const ports = require("./ports");
const test = require("node:test");
const assert = require("node:assert");
const path = require("path");
const { haveFfmpeg, makeLibrary, gen } = require("./fixtures");
const { FakeSlimPcm } = require("./fake-slim-pcm");
const { signIn } = require("./auth-helper");

const skip = !haveFfmpeg() && "ffmpeg is not installed";
const sleep = ms => new Promise(r => setTimeout(r, ms));
async function until(fn, ms = 15000, what = "") {
  const t0 = Date.now();
  for (;;) {
    const v = await Promise.resolve().then(fn).catch(() => null);
    if (v) return v;
    if (Date.now() - t0 > ms) throw new Error("timed out waiting: " + (typeof what === "function" ? await what() : what));
    await sleep(100);
  }
}

/* A Bridge [mac] playing Away Album (three tracks of 20 s), then gone. Its room is not shown while it is away (as
   before); the app asks of the room it had. [w.queue]: its queue as the app had it. */
async function gone(t, mac) {
  const PORT = ports.port(), SLIM = ports.port(), B = "http://127.0.0.1:" + PORT, ID = "SLIM_" + mac.replace(/:/g, "").toUpperCase();
  const lib = makeLibrary();
  for (let i = 1; i <= 3; i++) gen(path.join(lib.music, "Artist W", "Away Album", `0${i} Away ${i}.flac`), { seconds: 20, tags: { title: `Away ${i}`, artist: "Artist W", album: "Away Album", track: i } });
  const srv = require("./server").createServer({ port: PORT, musicDir: lib.music, dataDir: lib.data, serverIp: "127.0.0.1", sonosHosts: [], upnpMulticast: false, identify: false, slimprotoPort: SLIM });
  const w = { bridge: null, ID };
  t.after(async () => { if (w.bridge) w.bridge.close(); await srv.stop(); });
  await srv.start();
  const token = await signIn(B);
  w.call = async (p, body) => {
    const r = await fetch(B + "/api/" + p, { method: body ? (body.method || "POST") : "GET", headers: Object.assign({ Authorization: "Bearer " + token }, body ? { "Content-Type": "application/json" } : {}), body: body ? JSON.stringify(body) : undefined });
    return Object.assign({ status: r.status }, await r.json().catch(() => ({})));
  };
  w.zone = async () => (await w.call("zone-state?zone=" + ID)).zone || {};
  w.connect = async () => { w.bridge = new FakeSlimPcm({ port: SLIM, name: "Away", mac }); await w.bridge.connect(); };
  await until(async () => ((await w.call("library/albums?sort=album")).albums || []).some(a => a.title === "Away Album"), 30000, "the library");
  await w.connect();
  await until(async () => (await w.call("audio-devices")).devices.find(x => x.id === ID), 20000, "the device");
  assert.equal((await w.call("audio-devices/" + ID, { method: "PATCH", enabled: true })).status, 200);
  await until(async () => (await w.call("zones")).zones.some(z => z.zone_id === ID), 20000, "its room");
  const album = (await w.call("library/albums?sort=album")).albums.find(a => a.title === "Away Album");
  assert.equal((await w.call("play", { offset: album.offset, zone_or_output_id: ID, kind: "play_now" })).status, 200);
  await until(async () => (await w.zone()).state === "playing", 20000, "playing");
  await sleep(1500);
  w.queue = (await w.call("queue?zone=" + ID)).items;
  w.bridge.close(); w.bridge = null;
  await until(async () => (await w.call("control", { zone_or_output_id: ID, command: "play" })).status === 409, 5000, "gone");
  return w;
}

/* Back, it is given nothing by itself: [state] still, until Play, which plays. */
async function backWaitsForPlay(w, state) {
  await w.connect();
  await sleep(4000);
  assert.deepEqual(w.bridge.log.filter(l => l.startsWith("strm s")), [], "nothing given it: " + w.bridge.log.join(" | "));
  assert.equal((await w.zone()).state, state, state + " still");
  assert.equal((await w.call("control", { zone_or_output_id: w.ID, command: "play" })).status, 200);
  await until(async () => (await w.zone()).state === "playing", 15000, async () => "Play plays: " + JSON.stringify(await w.zone()).slice(0, 300));
}

test("a Bridge away is paused: answered, and back it waits, paused, for Play (item 736)", { skip, timeout: 120000 }, async (t) => {
  const w = await gone(t, "02:00:00:00:07:36");
  assert.equal((await w.call("control", { zone_or_output_id: w.ID, command: "pause" })).status, 200, "Pause answered");
  await backWaitsForPlay(w, "paused");
  assert.equal((await w.zone()).now_playing.line1, "Away 1", "on from its track");
});

test("a Bridge away is stopped: answered, and back it waits, stopped, for Play (item 736)", { skip, timeout: 120000 }, async (t) => {
  const w = await gone(t, "02:00:00:00:07:37");
  assert.equal((await w.call("control", { zone_or_output_id: w.ID, command: "stop" })).status, 200, "Stop answered");
  await backWaitsForPlay(w, "stopped");
});

test("a Bridge away has a track taken out of its queue: done, and back it waits for Play (item 736)", { skip, timeout: 120000 }, async (t) => {
  const w = await gone(t, "02:00:00:00:07:38");
  const last = w.queue[w.queue.length - 1];
  assert.equal((await w.call("queue/remove", { zone_or_output_id: w.ID, queue_item_ids: [last.queue_item_id] })).status, 200, "the remove answered");
  await backWaitsForPlay(w, "paused");
  assert.deepEqual((await w.call("queue?zone=" + w.ID)).items.map(i => i.queue_item_id), w.queue.slice(0, 2).map(i => i.queue_item_id), "the last taken out");
});

test("a Bridge away is still refused Play and Next (item 736)", { skip, timeout: 120000 }, async (t) => {
  const w = await gone(t, "02:00:00:00:07:39");   // gone: Play refused (409), as it waits
  assert.equal((await w.call("control", { zone_or_output_id: w.ID, command: "next" })).status, 409, "nor Next");
});
