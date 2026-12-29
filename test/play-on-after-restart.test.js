"use strict";
/*
 * A room that was playing when the server stopped (an update, a restart) plays on by itself once it is back, as Lyrion
 * Music Server resumes at power-on (item 735): its track, from where it was last kept. Before, it came back silent,
 * waiting for Play. A Squeezelite and a Mandarin Bridge alike. One that was paused or stopped stays silent; anything
 * asked of the room before it is back (Stop here) is what it does instead.
 */
const ports = require("./ports");
const test = require("node:test");
const assert = require("node:assert");
const path = require("path");
const { haveFfmpeg, makeLibrary, gen } = require("./fixtures");
const { FakeSlim } = require("./fake-slim");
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

/* A server on one library and data, started again at will, with a Squeezelite [mac] (or a Bridge, [Fake] FakeSlimPcm) as a room playing Kept Album (tracks of 20 s). */
async function house(t, mac, Fake = FakeSlim) {
  const PORT = ports.port(), SLIM = ports.port(), B = "http://127.0.0.1:" + PORT, ID = "SLIM_" + mac.replace(/:/g, "").toUpperCase();
  const lib = makeLibrary();
  for (let i = 1; i <= 2; i++) gen(path.join(lib.music, "Artist K", "Kept Album", `0${i} Kept ${i}.flac`), { seconds: 20, tags: { title: `Kept ${i}`, artist: "Artist K", album: "Kept Album", track: i } });
  const { createServer } = require("./server");
  const make = () => createServer({ port: PORT, musicDir: lib.music, dataDir: lib.data, serverIp: "127.0.0.1", sonosHosts: [], upnpMulticast: false, identify: false, slimprotoPort: SLIM });
  const h = { srv: make(), player: null, call: null, ID };
  t.after(async () => { if (h.player) h.player.close(); await h.srv.stop(); });
  h.start = async () => {
    h.logs = (await h.srv.start()).logs;
    const token = await signIn(B);
    h.call = async (method, p, body) => {
      const r = await fetch(B + "/api/" + p, { method, headers: Object.assign({ Authorization: "Bearer " + token }, body ? { "Content-Type": "application/json" } : {}), body: body ? JSON.stringify(body) : undefined });
      return Object.assign({ status: r.status }, await r.json().catch(() => ({})));
    };
    await until(async () => ((await h.call("GET", "library/albums?sort=album")).albums || []).some(a => a.title === "Kept Album"), 30000, "the library");
  };
  h.connect = async () => { h.player = new Fake({ port: SLIM, name: "Kept", mac, seconds: 60 }); await h.player.connect(); };
  h.zone = async () => (await h.call("GET", "zone-state?zone=" + ID)).zone || {};
  // The server stopped (its player cut off with it) and started again on the same data; the player not yet back.
  h.restart = async () => { await h.srv.stop(); h.player.close(); h.player = null; h.srv = make(); await h.start(); };
  await h.start();
  await h.connect();
  await until(async () => (await h.call("GET", "audio-devices")).devices.find(x => x.id === ID), 20000, "the device");
  assert.equal((await h.call("PATCH", "audio-devices/" + ID, { enabled: true })).status, 200);
  await until(async () => (await h.call("GET", "zones")).zones.some(z => z.zone_id === ID), 20000, "its room");
  const album = (await h.call("GET", "library/albums?sort=album")).albums.find(a => a.title === "Kept Album");
  assert.equal((await h.call("POST", "play", { offset: album.offset, zone_or_output_id: ID, kind: "play_now" })).status, 200);
  await until(async () => (await h.zone()).state === "playing", 20000, "playing");
  return h;
}

const started = (player) => player.log.filter(l => l.startsWith("strm s") || l.startsWith("strm u"));

/* Played on by itself: Kept 1 given again from the place it was kept at (some seconds in, never its start), and playing. */
async function playsOn(h) {
  await sleep(2000);   // its queue and place kept (after a moment's pause)
  await h.restart();
  await h.connect();
  const given = await until(() => h.player.log.filter(l => l.startsWith("strm s")).pop(), 20000, "its track given again: " + h.player.log.join(" | "));
  const said = () => h.logs.join("\n") + "\n" + h.player.log.join(" | ");
  const on = /played on from track 1, (\d+) s in/.exec(h.logs.join("\n"));
  assert.ok(on && Number(on[1]) >= 2, "from where it was, not its start:\n" + said());
  // A Squeezelite is given the track from there; a Bridge's run is made from there (Players.Jump).
  const ss = /[?&]ss=([\d.]+)/.exec(given);
  if (!given.includes("/stream/slim/")) assert.ok(ss && Number(ss[1]) >= 2, "given from there: " + said());
  await until(async () => (await h.zone()).state === "playing" && ((await h.zone()).now_playing || {}).line1 === "Kept 1", 20000, async () => "Kept 1 playing again:\n" + said() + "\n" + JSON.stringify(await h.zone()));
}

test("a Squeezelite playing when the server stopped plays on by itself once both are back (item 735)", { skip, timeout: 120000 }, async (t) => {
  await playsOn(await house(t, "02:00:00:00:07:35"));
});

test("a Mandarin Bridge playing when the server stopped plays on by itself once both are back (item 735)", { skip, timeout: 120000 }, async (t) => {
  await playsOn(await house(t, "02:00:00:00:07:38", FakeSlimPcm));
});

test("a Squeezelite paused when the server stopped stays silent once both are back (item 735)", { skip, timeout: 120000 }, async (t) => {
  const h = await house(t, "02:00:00:00:07:36");
  assert.equal((await h.call("POST", "control", { zone_or_output_id: h.ID, command: "pause" })).status, 200);
  await sleep(2000);
  await h.restart();
  await h.connect();
  await sleep(8000);   // a room not playing is read every 5 s
  assert.deepEqual(started(h.player), [], "nothing given: " + h.player.log.join(" | "));
  assert.notEqual((await h.zone()).state, "playing", "not playing");
});

test("Stop asked of the room while the server was away from its player: it stays silent once back (item 735)", { skip, timeout: 120000 }, async (t) => {
  const h = await house(t, "02:00:00:00:07:37");
  await sleep(2000);
  await h.restart();
  assert.equal((await h.call("POST", "control", { zone_or_output_id: h.ID, command: "stop" })).status < 500, true, "Stop answered");
  await h.connect();
  await sleep(8000);   // a room not playing is read every 5 s
  assert.deepEqual(started(h.player), [], "nothing given: " + h.player.log.join(" | "));
  assert.notEqual((await h.zone()).state, "playing", "not playing");
});
