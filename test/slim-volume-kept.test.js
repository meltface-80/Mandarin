"use strict";
/*
 * A Squeezelite player's volume outlasts a restart of the server (item 690). A Squeezelite on software volume (or a
 * Mandarin Bridge) has no volume of its own: it is the gain Mandarin sends at each hello, and a player met after a
 * start was given 100% — an update put the owner's Pi and DAC at full volume. Set at 30%, the server stopped and
 * started again on the same data, the player is given 30% at its hello. Kept before this (only in its queue), its
 * queue's volume is given back.
 */
const ports = require("./ports");
const test = require("node:test");
const assert = require("node:assert");
const path = require("path");
const { haveFfmpeg, makeLibrary, gen } = require("./fixtures");
const { FakeSlim } = require("./fake-slim");
const { signIn } = require("./auth-helper");

const skip = !haveFfmpeg() && "ffmpeg is not installed";
const PORT = ports.port(), SLIM = ports.port(), B = "http://127.0.0.1:" + PORT, ID = "SLIM_020000000031";
const sleep = ms => new Promise(r => setTimeout(r, ms));
async function until(fn, ms = 15000, what = "") {
  const t0 = Date.now();
  for (;;) {
    const v = await Promise.resolve().then(fn).catch(() => null);
    if (v) return v;
    if (Date.now() - t0 > ms) throw new Error("timed out waiting" + (what ? ": " + what : ""));
    await sleep(100);
  }
}

test("a Squeezelite player's volume is given back after a restart, not 100%", { skip, timeout: 120000 }, async (t) => {
  const lib = makeLibrary();
  gen(path.join(lib.music, "Artist K", "Kept Album", "01 Kept.flac"), { seconds: 3, tags: { title: "Kept", artist: "Artist K", album: "Kept Album", track: 1 } });
  const { createServer } = require("./server");
  const make = () => createServer({ port: PORT, musicDir: lib.music, dataDir: lib.data, serverIp: "127.0.0.1", sonosHosts: [], upnpMulticast: false, identify: false, slimprotoPort: SLIM });
  let srv = make(), player = null;
  t.after(async () => { if (player) player.close(); await srv.stop(); });
  const run = async () => {
    await srv.start();
    const token = await signIn(B);
    const call = async (method, p, body) => {
      const r = await fetch(B + "/api/" + p, { method, headers: Object.assign({ Authorization: "Bearer " + token }, body ? { "Content-Type": "application/json" } : {}), body: body ? JSON.stringify(body) : undefined });
      return Object.assign({ status: r.status }, await r.json().catch(() => ({})));
    };
    player = new FakeSlim({ port: SLIM, name: "Pi DAC", seconds: 3 });
    await player.connect();
    await until(() => player.gain !== null, 15000, "the gain at its hello");
    return call;
  };
  const restart = async () => { player.close(); player = null; await srv.stop(); srv = make(); return run(); };

  // Met for the first time: 100%, as before.
  let call = await run();
  assert.equal(player.gain, 65536, "a player never set: 100%");
  assert.equal((await call("PATCH", "audio-devices/" + ID, { enabled: true })).status, 200);
  await until(async () => (await call("GET", "zones")).zones.some(z => z.zone_id === ID), 20000, "the room");
  assert.equal((await call("POST", "volume", { output_id: ID, how: "absolute", value: 30 })).status, 200);
  await until(() => player.gain === Math.round(0.3 * 65536), 15000, "the gain at 30%");

  // An update: the server stopped and started again. The player is given 30% at its hello, never 100%.
  call = await restart();
  assert.deepEqual(player.log.filter(l => l.startsWith("audg")), ["audg " + Math.round(0.3 * 65536)], "30% at its hello, and no 100% before it");
  await until(async () => { const z = (await call("GET", "zone-state?zone=" + ID)).zone; return z && z.outputs[0].volume && z.outputs[0].volume.value === 30; }, 20000, "the room says 30%");

  // Kept only in its queue (the first start after this update): its queue's volume is given back.
  await until(async () => (await call("POST", "volume", { output_id: ID, how: "absolute", value: 22 })).status === 200, 15000, "set at 22%");
  const album = (await call("GET", "library/albums?sort=album")).albums.find(a => a.title === "Kept Album");
  assert.equal((await call("POST", "play", { offset: album.offset, zone_or_output_id: ID, kind: "play_now" })).status, 200);
  await sleep(1500);   // the queue written (after a moment's pause), with its volume
  player.close(); player = null; await srv.stop();
  const db = new (require("better-sqlite3"))(path.join(lib.data, "musicd.db"));
  const row = db.prepare("SELECT settings FROM audio_devices WHERE id = ?").get(ID);
  const settings = JSON.parse(row.settings);
  assert.equal(settings.kept_volume, 22, "kept in its record");
  delete settings.kept_volume;
  db.prepare("UPDATE audio_devices SET settings = ? WHERE id = ?").run(JSON.stringify(settings), ID);
  assert.equal(JSON.parse(db.prepare("SELECT value FROM settings WHERE key = ?").get("queue:" + ID).value).volume.value, 22, "kept in its queue");
  db.close();
  srv = make();
  await run();
  assert.deepEqual(player.log.filter(l => l.startsWith("audg")), ["audg " + Math.round(0.22 * 65536)], "its queue's 22% at its hello");
});
