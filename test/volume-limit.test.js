"use strict";
/*
 * A volume limit on every audio device (item 691): the most a device is ever set to, from 1 to 99, or none. Set under
 * where the device is, it is turned down at once; any volume asked above it is held there; a restart's kept volume too;
 * the app is told it as the volume's soft_limit (its slider stops there). A renderer turned up past it with its own
 * remote is set back when Mandarin next reads it. Taken off, the device goes up again.
 */
const ports = require("./ports");
const test = require("node:test");
const assert = require("node:assert");
const path = require("path");
const { haveFfmpeg, makeLibrary, gen } = require("./fixtures");
const { FakeSlim } = require("./fake-slim");
const { FakeRenderer, idFor } = require("./fake-renderer");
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
const gain = pct => Math.round(pct / 100 * 65536);

test("a volume limit: turned down to it, held there, said as the soft limit, a remote's set back, taken off", { skip, timeout: 150000 }, async (t) => {
  const lib = makeLibrary();
  gen(path.join(lib.music, "Artist L", "Limit Album", "01 Limit.flac"), { seconds: 3, tags: { title: "Limit", artist: "Artist L", album: "Limit Album", track: 1 } });
  const telly = new FakeRenderer({ name: "Lounge Telly" });
  await telly.start();
  const { createServer } = require("./server");
  const make = () => createServer({ port: PORT, musicDir: lib.music, dataDir: lib.data, serverIp: "127.0.0.1", sonosHosts: [], upnpHosts: [telly.location], upnpMulticast: false, identify: false, slimprotoPort: SLIM });
  let srv = make(), player = null;
  t.after(async () => { if (player) player.close(); await srv.stop(); await telly.stop(); });
  let token;
  const call = async (method, p, body) => {
    const r = await fetch(B + "/api/" + p, { method, headers: Object.assign({ Authorization: "Bearer " + token }, body ? { "Content-Type": "application/json" } : {}), body: body ? JSON.stringify(body) : undefined });
    return Object.assign({ status: r.status }, await r.json().catch(() => ({})));
  };
  const soft = async id => { const z = (await call("GET", "zone-state?zone=" + id)).zone; return z && z.outputs[0].volume && z.outputs[0].volume.soft_limit; };
  const start = async () => {
    await srv.start();
    token = await signIn(B);
    player = new FakeSlim({ port: SLIM, name: "Pi DAC", seconds: 3 });
    await player.connect();
    await until(() => player.gain !== null, 15000, "the gain at its hello");
  };
  await start();
  const TELLY = idFor(telly.udn);
  for (const id of [ID, TELLY]) {
    await until(async () => (await call("GET", "audio-devices")).devices.some(d => d.id === id), 20000, id + " a device");
    assert.equal((await call("PATCH", "audio-devices/" + id, { enabled: true })).status, 200);
    await until(async () => (await call("GET", "zones")).zones.some(z => z.zone_id === id), 20000, id + "'s room");
  }

  // The Squeezelite player at 60%; no limit yet: 100 is its soft limit.
  assert.equal((await call("POST", "volume", { output_id: ID, how: "absolute", value: 60 })).status, 200);
  await until(() => player.gain === gain(60), 15000, "60%");
  assert.equal(await soft(ID), 100);
  let dev = await call("GET", "audio-devices/" + ID);
  assert.equal(dev.can_limit_volume, true);
  assert.equal(dev.volume_limit, null);

  // Only a whole number from 1 to 99, or null.
  for (const bad of [0, 100, 45.5, "40", true]) assert.equal((await call("PATCH", "audio-devices/" + ID, { volume_limit: bad })).status, 400, JSON.stringify(bad) + " refused");

  // A limit of 40 under its 60%: turned down to it when next read, and said as its soft limit.
  assert.equal((await call("PATCH", "audio-devices/" + ID, { volume_limit: 40 })).status, 200);
  await until(() => player.gain === gain(40), 15000, "turned down to its limit");
  assert.equal((await call("GET", "audio-devices/" + ID)).volume_limit, 40);
  await until(async () => (await soft(ID)) === 40, 15000, "its soft limit 40");

  // Anything asked above it is held there: an absolute 80, a step up.
  const since = player.log.length;
  assert.equal((await call("POST", "volume", { output_id: ID, how: "absolute", value: 80 })).status, 200);
  assert.equal((await call("POST", "volume", { output_id: ID, how: "relative_step", value: 5 })).status, 200);
  await sleep(500);
  assert.ok(player.log.slice(since).filter(l => l.startsWith("audg")).every(l => Number(l.split(" ")[1]) <= gain(40)), "never above 40%");
  assert.equal(player.gain, gain(40), "held at 40%");
  assert.equal((await call("POST", "volume", { output_id: ID, how: "absolute", value: 25 })).status, 200);
  await until(() => player.gain === gain(25), 15000, "under it as asked");

  // A renderer turned up past its limit with its own remote: set back when it is next read.
  assert.equal((await call("PATCH", "audio-devices/" + TELLY, { volume_limit: 30 })).status, 200);
  telly.volume = 70;
  await until(() => telly.volume === 30, 30000, "the renderer set back to its limit");
  await until(async () => { const z = (await call("GET", "zone-state?zone=" + TELLY)).zone; return z && z.outputs[0].volume.value === 30; }, 15000, "its room says 30%");

  // A restart: the kept volume, held at its limit.
  assert.equal((await call("POST", "volume", { output_id: ID, how: "absolute", value: 35 })).status, 200);
  await until(() => player.gain === gain(35), 15000, "35%");
  player.close(); player = null; await srv.stop();
  const db = new (require("better-sqlite3"))(path.join(lib.data, "musicd.db"));
  const row = db.prepare("SELECT settings FROM audio_devices WHERE id = ?").get(ID);
  const settings = Object.assign(JSON.parse(row.settings), { kept_volume: 90 });   // kept from before its limit
  db.prepare("UPDATE audio_devices SET settings = ? WHERE id = ?").run(JSON.stringify(settings), ID);
  db.close();
  srv = make();
  await start();
  assert.deepEqual(player.log.filter(l => l.startsWith("audg")), ["audg " + gain(40)], "its kept 90% held at its limit at its hello");

  // Taken off: it goes up again.
  assert.equal((await call("PATCH", "audio-devices/" + ID, { volume_limit: null })).status, 200);
  await until(async () => (await soft(ID)) === 100, 15000, "no soft limit");
  assert.equal((await call("POST", "volume", { output_id: ID, how: "absolute", value: 80 })).status, 200);
  await until(() => player.gain === gain(80), 15000, "80% with no limit");
});
