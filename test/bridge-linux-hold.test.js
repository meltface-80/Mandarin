"use strict";
/*
 * A Mandarin Bridge is a transport for the stream Mandarin makes, as a Roon endpoint is (item 724). Its engine filled
 * a 64 MB buffer as fast as the server would send (three minutes at CD rate), so the music played on for minutes
 * after the server went away for an update. Now the engine holds only --hold-s seconds ahead of the DAC (the Bridge
 * starts it with 10), taking the stream no faster than the DAC plays it; and when its connection to Mandarin ends,
 * the Bridge drops what it holds and the DAC goes silent at once.
 */
const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const os = require("os");
const http = require("http");
const path = require("path");
const crypto = require("crypto");
const { spawn } = require("child_process");
const ports = require("./ports");
const { haveFfmpeg, makeLibrary, FFMPEG } = require("./fixtures");
const { signIn } = require("./auth-helper");

const ROOT = path.join(__dirname, "..");
const BRIDGE = path.join(ROOT, "bridge", "linux", "bin", "mandarin-bridge");
const ENGINE = path.join(ROOT, "engine", "bin", "mandarin-audio");
const built = fs.existsSync(BRIDGE) && fs.existsSync(ENGINE);
const skip = !haveFfmpeg() ? "ffmpeg is not installed" : !built && !process.env.CI && "bridge/linux/build.sh and engine/build.sh not run";
const sleep = ms => new Promise(r => setTimeout(r, ms));
async function until(fn, ms = 20000) {
  const t0 = Date.now();
  for (;;) {
    const v = await Promise.resolve().then(fn).catch(() => null);
    if (v) return v;
    if (Date.now() - t0 > ms) throw new Error("timed out waiting");
    await sleep(100);
  }
}
const slimId = udn => { const h = crypto.createHash("sha256").update(udn).digest().subarray(0, 6); h[0] = (h[0] & 0xfc) | 0x02; return "SLIM_" + h.toString("hex").toUpperCase(); };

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

test("the engine holds only --hold-s seconds of a stream ahead of the DAC, and takes it no faster than it plays", { skip, timeout: 60000 }, async (t) => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "musicd-test-hold-"));
  t.after(() => fs.rmSync(tmp, { recursive: true, force: true }));
  // An endless run of 32-bit stereo at 384 kHz (3 MB a second), sent as fast as the engine will read it.
  const PERSEC = 384000 * 2 * 4;
  let sent = 0;
  const server = http.createServer((req, res) => {
    res.writeHead(200, { "Content-Type": "application/octet-stream" });
    const chunk = Buffer.alloc(1 << 16, 1);
    const pump = () => { while (!res.destroyed && res.write(chunk)) sent += chunk.length; if (!res.destroyed) { sent += chunk.length; res.once("drain", pump); } };
    pump();
  });
  await new Promise(r => server.listen(0, "127.0.0.1", r));
  t.after(() => { server.closeAllConnections(); server.close(); });
  const engine = spawn(ENGINE, ["--device", "file:" + path.join(tmp, "dac.raw"), "--ffmpeg", FFMPEG, "--settle-ms", "0", "--hold-s", "2"], { stdio: ["pipe", "pipe", "pipe"] });
  t.after(() => engine.kill());
  let ahead = -1, said = "";
  engine.stderr.on("data", d => { said += d; });
  engine.stdout.on("data", d => { for (const l of String(d).split("\n")) { try { const e = JSON.parse(l); if (e.ev === "pos" && e.state === "PLAYING") ahead = e.ahead; } catch { /* part of a line */ } } });
  engine.stdin.write(JSON.stringify({ cmd: "play", uri: `http://127.0.0.1:${server.address().port}/run.pcm#pcm=s32le:384000:2`, offset: 0, paused: false }) + "\n");
  await until(() => ahead >= 0, 15000);
  const t0 = Date.now();
  await sleep(3000);
  const played = (Date.now() - t0) / 1000 + 1;
  assert.ok(ahead > 0.5 && ahead <= 2.3, "about 2 s held ahead of the DAC: " + ahead + " " + said);
  // What was sent: what played, what is held, and little more (the sockets' buffers): not the 60 MB the buffer takes.
  assert.ok(sent < (played + 2) * PERSEC + 6e6, `sent ${(sent / PERSEC).toFixed(1)} s of it in ${played.toFixed(1)} s`);
});

test("the Pi's Bridge holds 10 s, and goes silent at once when Mandarin goes away", { skip, timeout: 180000 }, async (t) => {
  const PORT = ports.port(), BRIDGE_PORT = ports.port(), SLIM = ports.port();
  const B = "http://127.0.0.1:" + PORT, BR = "http://127.0.0.1:" + BRIDGE_PORT;
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "musicd-test-bridge-hold-"));
  t.after(() => fs.rmSync(tmp, { recursive: true, force: true }));
  asound(path.join(tmp, "asound"));
  const out = path.join(tmp, "dac.raw");
  const bridge = spawn(BRIDGE, ["--headless", "--port", String(BRIDGE_PORT), "--data", path.join(tmp, "data"), "--asound", path.join(tmp, "asound"), "--device", "file:" + out,
    "--address", "127.0.0.1", "--engine", ENGINE, "--ffmpeg", FFMPEG, "--server", "127.0.0.1:" + SLIM], { stdio: ["ignore", "ignore", "pipe"] });
  let said = "";
  bridge.stderr.on("data", d => { said += d; });
  t.after(() => bridge.kill());
  const dac = await until(async () => (await fetch(BR + "/dac.json")).json(), 15000);
  const lib = makeLibrary();
  const { createServer } = require("./server");
  const srv = createServer({ port: PORT, musicDir: lib.music, dataDir: lib.data, serverIp: "127.0.0.1", sonosHosts: [], upnpMulticast: false, identify: false, slimprotoPort: SLIM });
  await srv.start();
  let up = true;
  t.after(() => up && srv.stop());
  const auth = { Authorization: "Bearer " + await signIn(B) };
  const api = async (p, body, method) => {
    const r = await fetch(B + "/api/" + p, body || method ? { method: method || "POST", headers: Object.assign({ "Content-Type": "application/json" }, auth), body: JSON.stringify(body || {}) } : { headers: auth });
    return { status: r.status, ...await r.json().catch(() => ({})) };
  };
  const ID = slimId(dac.udn);
  try {
    await until(async () => (await api("status")).index_count >= 3, 30000);
    await until(async () => (await api("audio-devices/" + ID)).status === 200);
    assert.equal((await api("audio-devices/" + ID, { enabled: true }, "PATCH")).status, 200);
    await until(async () => (await api("zones")).zones.some(z => z.zone_id === ID));
    assert.match(said, /\[player\] the engine on file:.*, 10 s held/);
    // Hi Res: two tracks of 4 s, 96 kHz, all of it held at once by a Bridge that holds 10 s.
    const hi = (await api("library/albums?sort=album")).albums.find(a => a.title === "Hi Res");
    assert.equal((await api("play", { offset: hi.offset, zone_or_output_id: ID, kind: "play_now" })).ok, true);
    await until(async () => { const j = await (await fetch(BR + "/dac.json")).json(); return j.now && j.now.rate === 96000 && fs.existsSync(out) && fs.statSync(out).size > 96000 * 8; });
    await sleep(1500);
    up = false;
    await srv.stop();
    // Gone: the DAC handed nothing more (a moment for the Bridge to hear it, then still), and the Bridge says so.
    await until(() => /stopped: Mandarin is gone/.test(said), 10000);
    await sleep(300);
    const at = fs.statSync(out).size;
    await sleep(2000);
    const more = (fs.statSync(out).size - at) / (96000 * 8);
    assert.ok(more < 0.1, `the DAC was handed ${more.toFixed(2)} s more after Mandarin went`);
  } catch (e) {
    console.log(said.split("\n").slice(-40).join("\n"));
    throw e;
  }
});

test("the Android Bridge holds 10 s too, and drops what it holds when Mandarin goes away", () => {
  const kt = f => fs.readFileSync(path.join(ROOT, "bridge/android/app/src/main/java/com/musicd/server/android", f), "utf8");
  const service = kt("DacService.kt"), slim = kt("Slim.kt");
  assert.match(service, /private const val AHEAD_MS = 10 \* 1000\n/);
  assert.match(service, /\.setBufferDurationsMs\(AHEAD_MS, AHEAD_MS, 1_500, 3_000\)/, "ExoPlayer fills to the hold and no further");
  // The connection's end: stopped, as Mandarin's 'q' stops it.
  assert.match(slim, /server = null; out = null\n\s+if \(running\) dropped\(\)/);
  assert.match(slim, /private fun dropped\(\) \{\n\s+onMain \{ flushed = true; waiting = false; startedUri = null \}\n\s+transport\.stop\(\)/);
});
