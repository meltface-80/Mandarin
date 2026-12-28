"use strict";
/*
 * A Mandarin Bridge's volume, made by the server in its stream (item 725: Renderers/Slim/SlimLevel.cs), on that
 * Bridge's own curve (item 727). The Pi's says ServerVolume=1 in its hello: its runs are made at the slider's share of
 * full scale. Android's says ServerVolume=cubic: at that share cubed, as its DAC's own volume went (10% at −60 dB, 50% at
 * −18 dB), worked out in whole numbers from audg's gain (16.16) so the Bridge, working it out alike, has the same: at
 * 10% 66 (6554³ / 2³²), at 50% 8192. A run's level is on its address (lv=), and it is made 32-bit.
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

/* The levels the runs to a Bridge whose hello says ServerVolume=[curve] are made at, played at 10% and then at 50%. */
async function levels(t, curve, mac) {
  const PORT = ports.port(), SLIM = ports.port(), B = "http://127.0.0.1:" + PORT;
  const lib = makeLibrary();
  const { createServer } = require("./server");
  const srv = createServer({ port: PORT, musicDir: lib.music, dataDir: lib.data, serverIp: "127.0.0.1", sonosHosts: [], upnpMulticast: false, identify: false, slimprotoPort: SLIM });
  await srv.start();
  const caps = "Model=mandarinbridge,ModelName=Mandarin Bridge,Firmware=0.3.34,MaxSampleRate=192000,ContinuousPcm=1,ServerVolume=" + curve + ",flc,pcm,wav,dsf,dff";
  const bridge = new FakeSlimPcm({ port: SLIM, name: "Curve", mac, caps });
  t.after(async () => { bridge.close(); await srv.stop(); });
  const token = await signIn(B);
  const call = async (method, p, body) => {
    const r = await fetch(B + "/api/" + p, { method, headers: Object.assign({ Authorization: "Bearer " + token }, body ? { "Content-Type": "application/json" } : {}), body: body ? JSON.stringify(body) : undefined });
    return Object.assign({ status: r.status }, await r.json().catch(() => ({})));
  };
  const api = (p, body) => call(body ? "POST" : "GET", p, body);
  await until(async () => (await api("status")).index_count >= 3, 30000, "the library");
  await bridge.connect();
  const ID = "SLIM_" + mac.replace(/:/g, "").toUpperCase();
  await until(async () => (await api("audio-devices")).devices.find(x => x.id === ID), 15000, "the Bridge, a device");
  assert.equal((await call("PATCH", "audio-devices/" + ID, { enabled: true, volume: "upnp" })).status, 200);
  await until(async () => (await api("zones")).zones.some(z => z.zone_id === ID), 20000, "its room");
  const album = (await api("library/albums?sort=album")).albums.find(a => a.title === "Album One");
  const at = async (v) => {
    assert.equal((await api("volume", { output_id: ID, how: "absolute", value: v })).status, 200);
    const n = bridge.log.filter(l => l.startsWith("strm s p")).length;
    assert.equal((await api("play", { offset: album.offset, zone_or_output_id: ID, kind: "play_now" })).status, 200);
    const line = await until(() => bridge.log.filter(l => l.startsWith("strm s p"))[n], 20000, "a run at " + v + "%");
    return { lv: Number((line.match(/[?&]lv=(\d+)/) || [])[1]), bits: bridge.requests.at(-1) && bridge.streams.at(-1).bytesPerSecond / 44100 / 2 * 8 };
  };
  return [await at(10), await at(50)];
}

test("Android's Bridge (ServerVolume=cubic): its runs made at the slider's share cubed, 32-bit", { skip, timeout: 120000 }, async (t) => {
  const [ten, fifty] = await levels(t, "cubic", "02:00:00:00:07:27");
  assert.deepEqual(ten, { lv: 66, bits: 32 }, "at 10%: −60 dB");
  assert.deepEqual(fifty, { lv: 8192, bits: 32 }, "at 50%: −18 dB");
});

test("the Pi's Bridge (ServerVolume=1): its runs made at the slider's share, as before", { skip, timeout: 120000 }, async (t) => {
  const [ten, fifty] = await levels(t, "1", "02:00:00:00:07:25");
  assert.deepEqual(ten, { lv: 6554, bits: 32 }, "at 10%");
  assert.deepEqual(fifty, { lv: 32768, bits: 32 }, "at 50%");
});
