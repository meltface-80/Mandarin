"use strict";
/*
 * A Mandarin Bridge's software volume, as Mandarin sets it (item 711). The Bridge for Linux and the Raspberry Pi's
 * played at full scale whatever Mandarin's slider, Fixed volume switch and volume limit said. Now a Bridge that says it
 * has a software volume (its /dac.json's "volume") is given, once, a start-up volume of 10 and a volume limit of 40,
 * and its volume set to 10; it is told its settings (POST /api/volume) as it connects and when they change; set to
 * Fixed volume it is given full scale; and a player that has just started (its hello doesn't say it reconnects) starts
 * at its start-up volume, while one that reconnects is given the volume it had.
 */
const ports = require("./ports");
const test = require("node:test");
const assert = require("node:assert");
const http = require("http");
const path = require("path");
const { haveFfmpeg, makeLibrary, gen } = require("./fixtures");
const { FakeSlim } = require("./fake-slim");
const { signIn } = require("./auth-helper");

const skip = !haveFfmpeg() && "ffmpeg is not installed";
const PORT = ports.port(), SLIM = ports.port(), WEB = ports.port(), B = "http://127.0.0.1:" + PORT, ID = "SLIM_020000000711";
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

test("a Bridge with a software volume: start-up 10, limit 40, told its settings, full scale when fixed (item 711)", { skip, timeout: 120000 }, async (t) => {
  // The Bridge's own web service: its DAC, its volume as it was last told, and what Mandarin tells it.
  const told = [];
  let volume = { software_volume: true, startup_volume: 10, volume_limit: 40, level: 10 };
  const web = http.createServer((req, res) => {
    if (req.url === "/dac.json") { res.setHeader("Content-Type", "application/json"); res.end(JSON.stringify({ model: "Mandarin Bridge", platform: "linux", dac: { rates: [44100, 48000, 96000], bits: [16, 24, 32], dsd: [], volume_control: true, fixed: false }, volume })); return; }
    if (req.url === "/api/volume" && req.method === "POST") {
      let b = ""; req.on("data", d => { b += d; }); req.on("end", () => { const o = JSON.parse(b); told.push(Object.assign({ type: req.headers["content-type"] }, o)); volume = Object.assign({}, volume, o); res.setHeader("Content-Type", "application/json"); res.end(JSON.stringify(volume)); });
      return;
    }
    res.statusCode = 404; res.end();
  });
  await new Promise(r => web.listen(WEB, "127.0.0.1", r));
  const lib = makeLibrary();
  gen(path.join(lib.music, "Artist V", "Volume Album", "01 Volume.flac"), { seconds: 3, tags: { title: "Volume", artist: "Artist V", album: "Volume Album", track: 1 } });
  const { createServer } = require("./server");
  const srv = createServer({ port: PORT, musicDir: lib.music, dataDir: lib.data, serverIp: "127.0.0.1", sonosHosts: [], upnpMulticast: false, identify: false, slimprotoPort: SLIM });
  let player = null;
  t.after(async () => { if (player) player.close(); await srv.stop(); web.close(); });
  await srv.start();
  const token = await signIn(B);
  const call = async (method, p, body) => {
    const r = await fetch(B + "/api/" + p, { method, headers: Object.assign({ Authorization: "Bearer " + token }, body ? { "Content-Type": "application/json" } : {}), body: body ? JSON.stringify(body) : undefined });
    return Object.assign({ status: r.status }, await r.json().catch(() => ({})));
  };
  const caps = "Model=squeezelite,ModelName=Mandarin Bridge,MaxSampleRate=96000,flc,pcm,MandarinBridge=" + WEB;
  const connect = async (reconnect = false) => {
    if (player) player.close();
    player = new FakeSlim({ port: SLIM, name: "Pi Bridge", mac: "02:00:00:00:07:11", caps, seconds: 3 });
    player.reconnect = reconnect;
    await player.connect();
    await until(() => player.gain !== null, 15000, "the gain at its hello");
  };
  const device = async () => { const d = await call("GET", "audio-devices/" + ID); return d.status === 200 ? d : null; };

  // Met for the first time: given a start-up volume of 10 and a limit of 40 once, set to 10, and told them.
  await connect();
  await until(async () => { const d = await device(); return d && d.volume_limit === 40 && d.startup_volume === 10; }, 20000, "its defaults");
  await until(() => player.gain === gain(10), 15000, "set to its start-up volume, 10%");
  assert.equal((await device()).can_startup_volume, true);

  // Its limit changed in Audio Devices: told it, as JSON.
  assert.equal((await call("PATCH", "audio-devices/" + ID, { enabled: true, volume_limit: 30 })).status, 200);
  await until(() => told.some(o => o.volume_limit === 30), 15000, "told its new limit");
  const last = told[told.length - 1];
  assert.equal(last.type.split(";")[0], "application/json");
  assert.deepEqual({ software_volume: last.software_volume, startup_volume: last.startup_volume, volume_limit: last.volume_limit }, { software_volume: true, startup_volume: 10, volume_limit: 30 });

  // Its start-up volume changed: told it; turned up to 25 and reconnecting (a restart of Mandarin's), it keeps 25.
  assert.equal((await call("PATCH", "audio-devices/" + ID, { startup_volume: 15 })).status, 200);
  await until(() => told.some(o => o.startup_volume === 15), 15000, "told its new start-up volume");
  await until(async () => (await call("GET", "zones")).zones.some(z => z.zone_id === ID), 20000, "the room");
  assert.equal((await call("POST", "volume", { output_id: ID, how: "absolute", value: 25 })).status, 200);
  await until(() => player.gain === gain(25), 15000, "the gain at 25%");
  await connect(true);
  assert.deepEqual(player.log.filter(l => l.startsWith("audg")), ["audg " + gain(25)], "reconnecting: the volume it had");
  // Just started (a power cut, an update): its start-up volume, 15.
  await connect(false);
  assert.deepEqual(player.log.filter(l => l.startsWith("audg")), ["audg " + gain(15)], "just started: its start-up volume");
  await until(async () => { const z = (await call("GET", "zone-state?zone=" + ID)).zone; return z && z.outputs[0].volume && z.outputs[0].volume.value === 15; }, 20000, "the room says 15%");

  // Set to Fixed volume: full scale, and told its software volume is off; no start-up volume to set while fixed.
  assert.equal((await call("PATCH", "audio-devices/" + ID, { output: { volume: "fixed" } })).status, 200);
  await until(() => player.gain === 65536, 15000, "full scale when fixed");
  await until(() => told.some(o => o.software_volume === false), 15000, "told its software volume is off");
  assert.equal((await device()).can_startup_volume, false);
  // Back to Mandarin's slider: the slider's level again.
  assert.equal((await call("PATCH", "audio-devices/" + ID, { output: { volume: "upnp" } })).status, 200);
  await until(() => player.gain === gain(15), 15000, "the slider's level again");

  // The defaults are given once: its limit taken off stays off when it connects again.
  assert.equal((await call("PATCH", "audio-devices/" + ID, { volume_limit: null })).status, 200);
  await connect();
  await sleep(1500);
  assert.equal((await device()).volume_limit, null, "its limit taken off stays off");
  assert.equal((await call("PATCH", "audio-devices/" + ID, { startup_volume: 0 })).status, 400, "a start-up volume from 1 to 100");
});

test("a Squeezelite player never set: no start-up volume, no limit, as before (item 711)", { skip, timeout: 60000 }, async (t) => {
  const lib = makeLibrary();
  const port = ports.port(), slim = ports.port(), base = "http://127.0.0.1:" + port;
  const { createServer } = require("./server");
  const srv = createServer({ port, musicDir: lib.music, dataDir: lib.data, serverIp: "127.0.0.1", sonosHosts: [], upnpMulticast: false, identify: false, slimprotoPort: slim });
  const player = new FakeSlim({ port: slim, name: "Squeezelite", mac: "02:00:00:00:07:12" });
  t.after(async () => { player.close(); await srv.stop(); });
  await srv.start();
  const token = await signIn(base);
  await player.connect();
  await until(() => player.gain !== null, 15000, "the gain at its hello");
  assert.equal(player.gain, 65536, "100%, as before");
  const d = await until(async () => { const r = await fetch(base + "/api/audio-devices/SLIM_020000000712", { headers: { Authorization: "Bearer " + token } }); return r.ok && await r.json(); }, 15000, "the device");
  assert.equal(d.volume_limit, null);
  assert.equal(d.startup_volume, null);
});

test("an Android Bridge that says its limit is 80: given 80, not 40, so it plays no quieter at its top (item 727)", { skip, timeout: 60000 }, async (t) => {
  const told = [];
  const volume = { software_volume: true, startup_volume: 10, volume_limit: 80, level: 10, told: null };
  const web = http.createServer((req, res) => {
    if (req.url === "/dac.json") { res.setHeader("Content-Type", "application/json"); res.end(JSON.stringify({ model: "Mandarin Bridge", platform: "android", dac: { rates: [44100, 96000], bits: [16, 24, 32], dsd: [], volume_control: true, fixed: false }, volume })); return; }
    if (req.url === "/api/volume" && req.method === "POST") { let b = ""; req.on("data", d => { b += d; }); req.on("end", () => { told.push(JSON.parse(b)); res.end("{}"); }); return; }
    res.statusCode = 404; res.end();
  });
  const web2 = ports.port();
  await new Promise(r => web.listen(web2, "127.0.0.1", r));
  const lib = makeLibrary();
  const port = ports.port(), slim = ports.port(), base = "http://127.0.0.1:" + port;
  const { createServer } = require("./server");
  const srv = createServer({ port, musicDir: lib.music, dataDir: lib.data, serverIp: "127.0.0.1", sonosHosts: [], upnpMulticast: false, identify: false, slimprotoPort: slim });
  const player = new FakeSlim({ port: slim, name: "Android Bridge", mac: "02:00:00:00:07:27", caps: "Model=mandarinbridge,ModelName=Mandarin Bridge,MaxSampleRate=96000,ServerVolume=cubic,flc,pcm,MandarinBridge=" + web2 });
  t.after(async () => { player.close(); await srv.stop(); web.close(); });
  await srv.start();
  const token = await signIn(base);
  await player.connect();
  const device = async () => { const r = await fetch(base + "/api/audio-devices/SLIM_020000000727", { headers: { Authorization: "Bearer " + token } }); return r.ok ? r.json() : null; };
  const d = await until(async () => { const x = await device(); return x && x.startup_volume === 10 && x; }, 20000, "its defaults");
  assert.equal(d.volume_limit, 80, "the limit it said it has");
  await until(() => told.some(o => o.volume_limit === 80 && o.startup_volume === 10 && o.software_volume === true), 15000, "told them");
});
