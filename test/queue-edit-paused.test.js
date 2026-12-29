"use strict";
/*
 * A queue edit takes effect at once, paused too, as Lyrion Music Server drops the track it has streamed ahead
 * (flushStreamingSong) in any state (item 733). Song 2, already in what the player holds after Song 1, taken out of the
 * queue while the room is paused: before, the player was told nothing until it played again and was next read, and
 * Song 2 could be heard first. Now it is told at once, still paused (Song 1 given again from where it is, to wait, as
 * a seek while paused: item 731), and Song 3 follows Song 1 when Play is pressed.
 */
const ports = require("./ports");
const test = require("node:test");
const assert = require("node:assert");
const { haveFfmpeg, makeLibrary } = require("./fixtures");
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
    await sleep(50);
  }
}

/* A server with [Player] as a room, Album One playing on it; [held] waited for: what follows Song 1 in the player. */
async function pausedHolding(t, Player, mac, held, o = {}) {
  const PORT = ports.port(), SLIM = ports.port(), B = "http://127.0.0.1:" + PORT;
  const lib = makeLibrary();
  const srv = require("./server").createServer({ port: PORT, musicDir: lib.music, dataDir: lib.data, serverIp: "127.0.0.1", sonosHosts: [], upnpMulticast: false, identify: false, slimprotoPort: SLIM });
  const { logs } = await srv.start();
  const player = new Player(Object.assign({ port: SLIM, name: "Edited", mac }, o));
  t.after(async () => { player.close(); await srv.stop(); });
  const token = await signIn(B);
  const api = async (p, body) => {
    const r = await fetch(B + "/api/" + p, { method: body ? (body.method || "POST") : "GET", headers: Object.assign({ Authorization: "Bearer " + token }, body ? { "Content-Type": "application/json" } : {}), body: body ? JSON.stringify(body) : undefined });
    return Object.assign({ status: r.status }, await r.json().catch(() => ({})));
  };
  await until(async () => (await api("status")).index_count >= 3, 30000, "the library");
  await player.connect();
  const ID = "SLIM_" + mac.replace(/:/g, "").toUpperCase();
  await until(async () => (await api("audio-devices")).devices.find(x => x.id === ID), 15000, "the player, a device");
  assert.equal((await api("audio-devices/" + ID, { method: "PATCH", enabled: true })).status, 200);
  await until(async () => (await api("zones")).zones.some(z => z.zone_id === ID), 20000, "its room");
  const zone = async () => (await api("zone-state?zone=" + ID)).zone || {};
  const line1 = async () => ((await zone()).now_playing || {}).line1;
  const album = (await api("library/albums?sort=album")).albums.find(a => a.title === "Album One");
  assert.equal((await api("play", { offset: album.offset, zone_or_output_id: ID, kind: "play_now" })).status, 200);
  await until(async () => (await line1()) === "Song 1", 20000, "Song 1 heard");
  await until(() => held(player), 10000, "Song 2 held after Song 1");
  assert.equal((await api("control", { zone_or_output_id: ID, command: "pause" })).status, 200);
  await until(async () => (await zone()).state === "paused" && player.paused, 10000, "paused");
  const q = await api("queue?zone=" + ID);
  const song2 = q.items.find(i => i.title === "Song 2");
  const from = player.log.length;
  assert.equal((await api("queue/remove", { zone_or_output_id: ID, queue_item_ids: [song2.queue_item_id] })).status, 200);
  // Told at once, still paused: Song 1 given again from where it is, to wait (nothing played).
  const told = await until(() => { const i = player.log.indexOf("strm q", from); return i >= 0 && player.log[i + 1] && player.log[i + 1].startsWith("strm s ") ? player.log[i + 1] : null; }, 3000, () => "told while paused: " + player.log.slice(from).join(" | "));
  assert.equal(told.split(" ")[3], "0", "to wait, not to play: " + told);
  await sleep(1000);
  assert.ok(!player.log.slice(from).includes("strm u"), "nothing played: " + player.log.slice(from).join(" | "));
  assert.equal((await zone()).state, "paused", "paused still");
  // Play: Song 3 after Song 1.
  assert.equal((await api("control", { zone_or_output_id: ID, command: "play" })).status, 200);
  const said = [];
  await until(async () => { const l = await line1(); if (l && said[said.length - 1] !== l) said.push(l); return l === "Song 3"; }, 20000, () => "Song 3: " + said.join(", "));
  assert.deepEqual(said, ["Song 1", "Song 3"]);
  return { player, logs };
}

test("a Bridge paused: Song 2, in its run after Song 1, taken out of the queue is withdrawn at once; Song 3 follows (item 733)", { skip, timeout: 120000 }, async (t) => {
  const { player } = await pausedHolding(t, FakeSlimPcm, "02:00:00:00:07:33", p => p.streams[0] && p.streams[0].bytes > 3.2 * 44100 * 4);
  assert.ok(!player.log.includes("mtrk Song 2"), "the Bridge never came to Song 2: " + player.log.join(" | "));
});

test("a Squeezelite paused: Song 2, given after Song 1, taken out of the queue is withdrawn at once; Song 3 follows (item 733)", { skip, timeout: 120000 }, async (t) => {
  await pausedHolding(t, FakeSlim, "02:00:00:00:07:34", p => p.log.filter(l => l.startsWith("strm s ")).length === 2, { seconds: 3 });
});
