"use strict";
/*
 * A room's place in its queue is where its Mandarin Bridge was heard when it went (item 728). Album One plays on a
 * Bridge as one run (Renderers/Slim/SlimRuns.cs); the Bridge goes while Song 2 is heard, as it does to update itself,
 * and comes back a moment later, a new program, saying it is 0 s in. The room was put back at the run's start, Song 1,
 * and kept there; the server, updated next, started again on it. On the Pi's Bridge the queue came back an album
 * early: the run had gone on from the album before into Billy F Gibbons'. Now the room is paused on Song 2, where it was
 * heard, and when the Bridge is back it plays on from there by itself (item 729), as it does after Play; one paused
 * before it went stays paused. The queue the server keeps and puts back after a restart is on Song 2 too.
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

/* A server, a Bridge as a room, Album One heard to Song 2 on it (paused there where [o.paused]), and the Bridge gone
   and, unless [o.away], back: what the test asks of it. */
async function goneAtSong2(t, o = {}) {
  const PORT = ports.port(), SLIM = ports.port(), B = "http://127.0.0.1:" + PORT;
  const lib = makeLibrary();
  const { createServer } = require("./server");
  const make = () => createServer({ port: PORT, musicDir: lib.music, dataDir: lib.data, serverIp: "127.0.0.1", sonosHosts: [], upnpMulticast: false, identify: false, slimprotoPort: SLIM });
  const w = { srv: make(), bridge: null, token: "" };
  const { logs } = await w.srv.start();
  const mac = "02:00:00:00:07:28", ID = "SLIM_020000000728";
  w.bridge = new FakeSlimPcm({ port: SLIM, name: "Gone", mac });
  t.after(async () => { w.bridge.close(); await w.srv.stop(); });
  w.token = await signIn(B);
  const call = async (method, p, body) => {
    const r = await fetch(B + "/api/" + p, { method, headers: Object.assign({ Authorization: "Bearer " + w.token }, body ? { "Content-Type": "application/json" } : {}), body: body ? JSON.stringify(body) : undefined });
    return Object.assign({ status: r.status }, await r.json().catch(() => ({})));
  };
  const api = (p, body) => call(body ? "POST" : "GET", p, body);
  await until(async () => (await api("status")).index_count >= 3, 30000, "the library");
  await w.bridge.connect();
  await until(async () => (await api("audio-devices")).devices.find(x => x.id === ID), 15000, "the Bridge, a device");
  assert.equal((await call("PATCH", "audio-devices/" + ID, { enabled: true })).status, 200);
  await until(async () => (await api("zones")).zones.some(z => z.zone_id === ID), 20000, "its room");
  const zone = async () => (await api("zone-state?zone=" + ID)).zone || {};
  const line1 = async () => ((await zone()).now_playing || {}).line1;
  const album = (await api("library/albums?sort=album")).albums.find(a => a.title === "Album One");
  assert.equal((await api("play", { offset: album.offset, zone_or_output_id: ID, kind: "play_now" })).status, 200);
  await until(async () => (await line1()) === "Song 2", 20000, "Song 2 heard");
  await sleep(1000);
  assert.equal(w.bridge.streams.length, 1, "Album One one run");
  if (o.paused) {
    assert.equal((await api("control", { zone_or_output_id: ID, command: "pause" })).status, 200);
    await until(async () => (await zone()).state === "paused", 10000, "paused");
  }

  // Gone (to update itself), and back a moment later: a new program, 0 s into nothing, as its heartbeat says.
  const from = logs.length;
  w.bridge.close();
  await sleep(500);
  await until(async () => (await zone()).state !== "playing", 5000, "the room told the Bridge went");
  await sleep(1500);
  if (!o.away) {
    w.bridge = new FakeSlimPcm({ port: SLIM, name: "Gone", mac });
    await w.bridge.connect();
  }
  return Object.assign(w, { api, zone, line1, logs, from, make, B, SLIM, mac, ID });
}

test("a Bridge gone and back while Song 2 plays: its room plays on by itself from where Song 2 was heard", { skip, timeout: 120000 }, async (t) => {
  const w = await goneAtSong2(t);
  const said = () => w.logs.slice(w.from).join("\n");
  await until(() => w.logs.slice(w.from).some(l => /on from 1(\.\d+)? s, where the Bridge went/.test(l)), 10000, "Song 2 made again from where it was heard, no Play pressed:\n" + said());
  await until(async () => { const y = await w.zone(); return y.state === "playing" && (y.now_playing || {}).line1 === "Song 2"; }, 10000, "Song 2 playing again");
  assert.ok(!w.logs.slice(w.from).some(l => /names track 1/.test(l)), "never put back at the run's start:\n" + said());
});

test("a Bridge gone while paused on Song 2: back, its room stays paused there until Play", { skip, timeout: 120000 }, async (t) => {
  const w = await goneAtSong2(t, { paused: true });
  await sleep(3000);
  const z = await w.zone();
  assert.equal((z.now_playing || {}).line1, "Song 2", "on the track it was paused on");
  assert.equal(z.state, "paused", "still paused, nothing started by itself");
  assert.equal((w.bridge.streams || []).length, 0, "nothing given it");
  assert.equal((await w.api("control", { zone_or_output_id: w.ID, command: "play" })).status, 200);
  await until(() => w.logs.slice(w.from).some(l => /on from 1(\.\d+)? s, where the Bridge went/.test(l)), 10000, "Song 2 made again from where it was paused");
  await until(async () => { const y = await w.zone(); return y.state === "playing" && (y.now_playing || {}).line1 === "Song 2"; }, 10000, "Song 2 playing again");
});

test("a Bridge gone while Song 2 plays, then the server restarted: the queue put back on Song 2", { skip, timeout: 120000 }, async (t) => {
  const w = await goneAtSong2(t, { away: true });
  await sleep(11000);   // the place kept, as it is every ten seconds
  await w.srv.stop();
  w.srv = w.make();
  await w.srv.start();
  w.token = await signIn(w.B);
  w.bridge = new FakeSlimPcm({ port: w.SLIM, name: "Gone", mac: w.mac });
  await w.bridge.connect();
  assert.equal(await until(w.line1, 20000, "the room put back"), "Song 2", "the queue put back on Song 2");
});
