"use strict";
/*
 * The Raspberry Pi's Bridge and its volume, end to end (item 711): Mandarin Bridge for Linux started as the Pi image
 * starts it (--headless), played to by Mandarin's own server. It used to play every track at full scale whatever
 * Mandarin's slider, Fixed volume switch and volume limit said. Now: Mandarin gives it, once, a start-up volume of 10
 * and a volume limit of 40 and tells it them; it plays at 10% (the samples scaled, as its engine's gain does, the
 * level its page shows); turned up past the limit it stays at 40%; set to Fixed volume in Mandarin it plays the
 * samples untouched again. Its short page shows the three settings as Mandarin set them, to check against Mandarin's
 * Audio Devices; it has nothing on it to set.
 */
const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { spawn, spawnSync } = require("child_process");
const ports = require("./ports");
const { haveFfmpeg, makeLibrary, FFMPEG } = require("./fixtures");
const { FakeHousehold } = require("./fake-sonos");
const crypto = require("crypto");
const { signIn } = require("./auth-helper");

const ROOT = path.join(__dirname, "..");
const BRIDGE = path.join(ROOT, "bridge", "linux", "bin", "mandarin-bridge");
const ENGINE = path.join(ROOT, "engine", "bin", "mandarin-audio");
const built = fs.existsSync(BRIDGE) && fs.existsSync(ENGINE);
const skip = !haveFfmpeg() ? "ffmpeg is not installed" : !built && !process.env.CI && "bridge/linux/build.sh and engine/build.sh not run";
const PORT = ports.port(), BRIDGE_PORT = ports.port(), SLIM = ports.port();
// Its SlimProto id: six bytes from its UDN, locally administered (Slim.cs).
const slimId = udn => { const h = crypto.createHash("sha256").update(udn).digest().subarray(0, 6); h[0] = (h[0] & 0xfc) | 0x02; return "SLIM_" + h.toString("hex").toUpperCase(); };
const B = "http://127.0.0.1:" + PORT, BR = "http://127.0.0.1:" + BRIDGE_PORT;
const sleep = ms => new Promise(r => setTimeout(r, ms));
async function until(fn, ms = 20000) {
  const t0 = Date.now();
  for (;;) {
    const v = await Promise.resolve().then(fn).catch(() => null);
    if (v) return v;
    if (Date.now() - t0 > ms) throw new Error("timed out waiting");
    await sleep(150);
  }
}

// A computer with a Chord Mojo on its USB port, as the kernel lists it.
function asound(root) {
  const w = (f, t) => { fs.mkdirSync(path.dirname(path.join(root, f)), { recursive: true }); fs.writeFileSync(path.join(root, f), t); };
  w("cards", " 0 [PCH            ]: HDA-Intel - HDA Intel PCH\n                      HDA Intel PCH at 0xf7f10000 irq 32\n" +
    " 1 [Mojo           ]: USB-Audio - Chord Mojo\n                      Chord Electronics Ltd Chord Mojo at usb-0000:00:14.0-2, high speed\n");
  w("card0/pcm0p/info", "name: ALC892 Analog\n");
  w("card1/usbid", "20b1:301f\n");
  w("card1/pcm0p/info", "name: USB Audio\n");
  w("card1/stream0", ["Chord Electronics Ltd Chord Mojo at usb-0000:00:14.0-2, high speed : USB Audio", "", "Playback:", "  Status: Stop",
    "  Interface 1", "    Altset 1", "    Format: S32_LE", "    Channels: 2", "    Endpoint: 0x01 (1 OUT) (ASYNC)", "    Rates: 44100, 48000, 88200, 96000, 176400, 192000, 352800, 384000", "    Bits: 32",
    "  Interface 1", "    Altset 2", "    Format: DSD_U32_BE", "    Channels: 2", "    Rates: 88200, 176400, 352800", "    Bits: 32", ""].join("\n"));
}


test("the Pi's Bridge: software volume, start-up 10, limit 40, as Mandarin sets them, shown on its short page", { skip, timeout: 180000 }, async (t) => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "musicd-test-bridge-volume-"));
  t.after(() => fs.rmSync(tmp, { recursive: true, force: true }));
  asound(path.join(tmp, "asound"));
  const out = path.join(tmp, "dac.raw");
  const bridge = spawn(BRIDGE, ["--headless", "--port", String(BRIDGE_PORT), "--data", path.join(tmp, "data"), "--asound", path.join(tmp, "asound"), "--device", "file:" + out,
    "--address", "127.0.0.1", "--engine", ENGINE, "--ffmpeg", FFMPEG, "--server", "127.0.0.1:" + SLIM], { stdio: ["ignore", "ignore", "pipe"] });
  let said = "";
  bridge.stderr.on("data", d => { said += d; });
  t.after(() => bridge.kill());
  const dac = await until(async () => (await fetch(BR + "/dac.json")).json(), 15000);
  // Before Mandarin says anything: its own start-up volume and limit, software volume on.
  assert.deepEqual([dac.volume.software_volume, dac.volume.startup_volume, dac.volume.volume_limit, dac.volume.level], [true, 10, 40, 10]);
  // Its short page: the three settings and the level now, nothing to set; no Now Playing page.
  const page = await (await fetch(BR + "/")).text();
  for (const w of ["Software volume", "Start-up volume", "Volume limit", "Playing at now", "Settings → Audio Devices"]) assert.ok(page.includes(w), w);
  assert.ok(!/<input|<select|<button/.test(page), "nothing to set on it");
  assert.equal((await fetch(BR + "/now")).status, 404);

  const lib = makeLibrary();
  const house = new FakeHousehold();
  await house.start();
  t.after(() => house.stop());
  const { createServer } = require("./server");
  const srv = createServer({ port: PORT, musicDir: lib.music, dataDir: lib.data, serverIp: "127.0.0.1", sonosHosts: [ports.host(0)], upnpMulticast: false, slimprotoPort: SLIM });
  await srv.start();
  t.after(() => srv.stop());
  const auth = { Authorization: "Bearer " + await signIn(B) };
  const api = async (p, body, method) => {
    const r = await fetch(B + "/api/" + p, body || method ? { method: method || "POST", headers: Object.assign({ "Content-Type": "application/json" }, auth), body: JSON.stringify(body || {}) } : { headers: auth });
    return { status: r.status, ...await r.json().catch(() => ({})) };
  };
  const ID = slimId(dac.udn);
  const state = async () => (await fetch(BR + "/api/state")).json();
  try {
    await until(async () => (await api("status")).index_count >= 3);
    // Mandarin gives it a start-up volume of 10 and a limit of 40 and tells it them (its page says when).
    const d = await until(async () => { const x = await api("audio-devices/" + ID); return x.status === 200 && x.volume_limit === 40 && x.startup_volume === 10 && x; });
    assert.equal(d.volume_fixed, false, "software volume on: Mandarin's slider");
    await until(async () => (await state()).volume.told, 15000);
    assert.equal((await api("audio-devices/" + ID, { enabled: true }, "PATCH")).status, 200);
    await until(async () => (await api("zones")).zones.some(z => z.zone_id === ID));

    // Played at 10%: what reaches the "DAC" is each sample of the track at the engine's gain, as Mandarin's level says,
    // the samples now made so by Mandarin in its stream and handed on by the Bridge (item 725: "server").
    const albums = (await api("library/albums?sort=album")).albums;
    const hi = albums.find(a => a.title === "Hi Res");
    assert.equal((await api("play", { offset: hi.offset, zone_or_output_id: ID, kind: "play_now" })).ok, true);
    const now = await until(async () => { const j = await (await fetch(BR + "/dac.json")).json(); return j.now && j.now.rate === 96000 && j.now; });
    assert.deepEqual([now.volume, now.level, now.untouched], ["server", 10, false]);
    const file = path.join(lib.music, "Artist B", "Hi Res", "01 Hi 1.flac");
    const want = spawnSync(FFMPEG, ["-v", "error", "-i", file, "-f", "s32le", "-c:a", "pcm_s32le", "-"], { maxBuffer: 1 << 26 }).stdout;
    const g = Math.fround(Math.round(0.1 * 65536) / 65536);
    const scaled = Buffer.alloc(want.length);
    for (let i = 0; i + 4 <= want.length; i += 4) scaled.writeInt32LE(Math.floor(want.readInt32LE(i) * g + 0.5), i);
    const got = await until(() => { const b = fs.existsSync(out) ? fs.readFileSync(out) : Buffer.alloc(0); return b.length > want.length / 2 && b; }, 20000);
    const firstSound = scaled.findIndex(x => x !== 0) & ~7;
    const at = got.indexOf(scaled.subarray(firstSound, firstSound + 4096));
    assert.ok(at >= 0, "the track's samples at 10% are in what the engine wrote");
    assert.ok(got.subarray(at, at + 96000 * 4).equals(scaled.subarray(firstSound, firstSound + 96000 * 4)), "a quarter of a second, each sample at 10%");
    assert.equal(got.indexOf(want.subarray(firstSound, firstSound + 4096)), -1, "never at full scale");

    // Turned up past its limit: held at 40, on Mandarin's slider and in the Bridge.
    assert.equal((await api("volume", { output_id: ID, how: "absolute", value: 90 })).status, 200);
    await until(async () => (await state()).volume.level === 40, 15000);

    // Its limit and start-up volume changed in Mandarin: its page shows them.
    assert.equal((await api("audio-devices/" + ID, { volume_limit: 60, startup_volume: 20 }, "PATCH")).status, 200);
    await until(async () => { const v = (await state()).volume; return v.volume_limit === 60 && v.startup_volume === 20; }, 15000);

    // Set to Fixed volume in Mandarin: told its software volume is off, and the samples go untouched again.
    assert.equal((await api("audio-devices/" + ID, { output: { volume: "fixed" } }, "PATCH")).status, 200);
    await until(async () => { const v = (await state()).volume; return v.software_volume === false && v.level === 100 && v.db === 0; }, 15000);
    const fixed = await until(async () => { const j = await (await fetch(BR + "/dac.json")).json(); return j.now && j.now.volume === "fixed" && j.now; });
    assert.equal(fixed.untouched, true);
    assert.equal((await fetch(BR + "/dac.json").then(r => r.json())).dac.fixed, true);
  } catch (e) {
    console.log(said.split("\n").slice(-40).join("\n"));
    throw e;
  }
});

test("the Bridge takes its volume settings only as JSON, from Mandarin or its own page (item 711)", { skip, timeout: 60000 }, async (t) => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "musicd-test-bridge-volume2-"));
  t.after(() => fs.rmSync(tmp, { recursive: true, force: true }));
  fs.mkdirSync(path.join(tmp, "asound"));
  const port = ports.port(), base = "http://127.0.0.1:" + port;
  const start = () => spawn(BRIDGE, ["--headless", "--port", String(port), "--data", path.join(tmp, "data"), "--asound", path.join(tmp, "asound"), "--device", "file:" + path.join(tmp, "dac.raw"),
    "--address", "127.0.0.1", "--engine", ENGINE, "--ffmpeg", FFMPEG, "--server", "127.0.0.1:" + ports.port()], { stdio: ["ignore", "ignore", "ignore"] });
  let b = start();
  t.after(() => b.kill());
  await until(async () => (await fetch(base + "/dac.json")).ok, 15000);
  const post = (body, headers = {}) => fetch(base + "/api/volume", { method: "POST", headers: Object.assign({ "Content-Type": "application/json" }, headers), body: typeof body === "string" ? body : JSON.stringify(body) });
  assert.equal((await post({ startup_volume: 0 })).status, 400, "a start-up volume from 1 to 100");
  assert.equal((await post({ volume_limit: 100 })).status, 400, "a limit from 1 to 99, or none");
  assert.equal((await post({ startup_volume: 20 }, { "Content-Type": "text/plain" })).status, 403, "only JSON");
  assert.equal((await post({ startup_volume: 20 }, { Origin: "http://elsewhere.example" })).status, 403, "not from another site's page");
  const ok = await post({ software_volume: true, startup_volume: 20, volume_limit: null });
  assert.equal(ok.status, 200);
  assert.deepEqual([(await ok.json()).volume_limit, (await (await fetch(base + "/api/state")).json()).volume.level], [null, 20]);
  // Kept: started again, it starts at 20 with no limit before Mandarin says anything.
  b.kill();
  await sleep(500);
  b = start();
  const v = await until(async () => (await (await fetch(base + "/dac.json")).json()).volume, 15000);
  assert.deepEqual([v.startup_volume, v.volume_limit, v.level, v.told], [20, null, 20, null]);
});
