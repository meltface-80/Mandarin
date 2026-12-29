"use strict";
/*
 * The track a room is on taken out of the queue, as Lyrion Music Server does it (item 730; its
 * Slim::Player::Playlist::removeTrack jumps to the next with noplay unless the player was playing): playing, the room
 * plays on from the next; paused or stopped, it stays silent, the next the one it is on, and Play starts it from its
 * start. After an update the Pi's Bridge's room was paused; the album it was on taken out of the queue, the next album
 * started playing by itself, and was two tracks in when the amplifier was turned on.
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
    if (Date.now() - t0 > ms) throw new Error("timed out waiting" + (what ? ": " + what : ""));
    await sleep(50);
  }
}

/* A server with [Player] as a room, Album One playing on it (Hi Res queued after it where [o.then]). */
async function playing(t, Player, mac, o = {}) {
  const PORT = ports.port(), SLIM = ports.port(), B = "http://127.0.0.1:" + PORT;
  const lib = makeLibrary();
  const { createServer } = require("./server");
  const srv = createServer({ port: PORT, musicDir: lib.music, dataDir: lib.data, serverIp: "127.0.0.1", sonosHosts: [], upnpMulticast: false, identify: false, slimprotoPort: SLIM });
  await srv.start();
  const player = new Player({ port: SLIM, name: "Removed", mac });
  t.after(async () => { player.close(); await srv.stop(); });
  const token = await signIn(B);
  const call = async (method, p, body) => {
    const r = await fetch(B + "/api/" + p, { method, headers: Object.assign({ Authorization: "Bearer " + token }, body ? { "Content-Type": "application/json" } : {}), body: body ? JSON.stringify(body) : undefined });
    return Object.assign({ status: r.status }, await r.json().catch(() => ({})));
  };
  const api = (p, body) => call(body ? "POST" : "GET", p, body);
  await until(async () => (await api("status")).index_count >= 3, 30000, "the library");
  await player.connect();
  const ID = "SLIM_" + mac.replace(/:/g, "").toUpperCase();
  await until(async () => (await api("audio-devices")).devices.find(x => x.id === ID), 15000, "the player, a device");
  assert.equal((await call("PATCH", "audio-devices/" + ID, { enabled: true })).status, 200);
  await until(async () => (await api("zones")).zones.some(z => z.zone_id === ID), 20000, "its room");
  const zone = async () => (await api("zone-state?zone=" + ID)).zone || {};
  const line1 = async () => ((await zone()).now_playing || {}).line1;
  const albums = (await api("library/albums?sort=album")).albums;
  const album = albums.find(a => a.title === "Album One");
  assert.equal((await api("play", { offset: album.offset, zone_or_output_id: ID, kind: "play_now" })).status, 200);
  if (o.then) assert.equal((await api("play", { offset: albums.find(a => a.title === "Hi Res").offset, zone_or_output_id: ID, kind: "queue" })).status, 200);
  await until(async () => (await line1()) === "Song 1", 20000, "Song 1 heard");
  const remove = async (...titles) => {
    const q = await api("queue?zone=" + ID);
    const ids = titles.map(title => { const it = q.items.find(i => i.title === title); assert.ok(it, title + " in the queue"); return it.queue_item_id; });
    assert.equal((await api("queue/remove", { zone_or_output_id: ID, queue_item_ids: ids })).status, 200);
  };
  const control = async (command) => assert.equal((await api("control", { zone_or_output_id: ID, command })).status, 200);
  return { player, zone, line1, remove, control };
}

/* What [player] was told to start or carry on playing from log line [from] on: new streams, and unpauses. */
const started = (player, from) => player.log.slice(from).filter(l => l.startsWith("strm s") || l.startsWith("strm u"));

for (const [name, Player, mac] of [["a Bridge", FakeSlimPcm, "02:00:00:00:07:30"], ["a Squeezelite", FakeSlim, "02:00:00:00:07:31"]]) {
  test(`${name} paused: the track it is on taken out, it stays silent on the next until Play (item 730)`, { skip, timeout: 120000 }, async (t) => {
    const w = await playing(t, Player, mac);
    await w.control("pause");
    await until(async () => (await w.zone()).state === "paused", 10000, "paused");
    const from = w.player.log.length;
    await w.remove("Song 1");
    await until(async () => (await w.line1()) === "Song 2", 10000, "on Song 2");
    await sleep(2500);
    const z = await w.zone();
    assert.notEqual(z.state, "playing", "not playing by itself");
    assert.equal((z.now_playing || {}).line1, "Song 2", "on Song 2");
    assert.deepEqual(started(w.player, from), [], "nothing started: " + w.player.log.slice(from).join(" | "));
    // Play: Song 2, from its start.
    await w.control("play");
    await until(async () => (await w.zone()).state === "playing" && (await w.line1()) === "Song 2", 15000, "Song 2 playing after Play");
  });
}

test("a Bridge playing: the track it is on taken out, it plays on from the next, as before (item 730)", { skip, timeout: 120000 }, async (t) => {
  const w = await playing(t, FakeSlimPcm, "02:00:00:00:07:32");
  await w.remove("Song 1");
  await until(async () => (await w.zone()).state === "playing" && (await w.line1()) === "Song 2", 15000, "Song 2 playing");
});

test("a Bridge paused: its whole album taken out, the next album waits for Play (item 730)", { skip, timeout: 120000 }, async (t) => {
  const w = await playing(t, FakeSlimPcm, "02:00:00:00:07:33", { then: true });
  await w.control("pause");
  await until(async () => (await w.zone()).state === "paused", 10000, "paused");
  const from = w.player.log.length;
  await w.remove("Song 1", "Song 2", "Song 3");
  await until(async () => (await w.line1()) === "Hi 1", 10000, "on Hi 1");
  await sleep(2500);
  assert.notEqual((await w.zone()).state, "playing", "not playing by itself");
  assert.deepEqual(started(w.player, from), [], "nothing started: " + w.player.log.slice(from).join(" | "));
  await w.control("play");
  await until(async () => (await w.zone()).state === "playing" && (await w.line1()) === "Hi 1", 15000, "Hi 1 playing after Play");
});
