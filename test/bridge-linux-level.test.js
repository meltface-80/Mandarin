"use strict";
/*
 * A Bridge's volume made by Mandarin, in the stream (item 725), as Roon makes it: the server does the work and the
 * Bridge hands its DAC what comes. The Pi's Bridge says it takes it so (ServerVolume=1); its run comes made at the
 * slider's level (lv= on its address) and its engine passes it on untouched. It holds 10 s (item 724), all of it made
 * at the old level: turned up from 10% to 40%, what reaches the DAC is at 40% within half a second, the held audio
 * scaled by the difference (×4), not 10 s later.
 */
const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { spawn } = require("child_process");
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



// The loudest sample of the [n] bytes at [at] of 32-bit audio.
function peak(b, at, n) {
  let p = 0;
  for (let i = at & ~3; i + 4 <= at + n && i + 4 <= b.length; i += 4) p = Math.max(p, Math.abs(b.readInt32LE(i)));
  return p;
}

test("a Bridge's volume made by Mandarin in its stream: a move heard at once, what it holds scaled by the difference", { skip, timeout: 180000 }, async (t) => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "musicd-test-bridge-level-"));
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
  const size = () => fs.existsSync(out) ? fs.statSync(out).size : 0;
  const SECOND = 96000 * 8;
  try {
    await until(async () => (await api("status")).index_count >= 3);
    await until(async () => { const x = await api("audio-devices/" + ID); return x.status === 200 && x.volume_limit === 40 && x.startup_volume === 10; });
    await until(async () => (await state()).volume.told, 15000);
    assert.equal((await api("audio-devices/" + ID, { enabled: true }, "PATCH")).status, 200);
    await until(async () => (await api("zones")).zones.some(z => z.zone_id === ID));

    // Played at its start-up 10%.
    const hi = (await api("library/albums?sort=album")).albums.find(a => a.title === "Hi Res");
    assert.equal((await api("play", { offset: hi.offset, zone_or_output_id: ID, kind: "play_now" })).ok, true);
    // Made by Mandarin (its address says the level, lv=): handed on as it comes.
    await until(async () => { const j = await (await fetch(BR + "/dac.json")).json(); return j.now && j.now.volume === "server"; });
    // Both tracks (8 s) made and held by the Bridge before the slider moves: none of it made at 40%.
    await until(() => size() > SECOND * 1.5, 20000);
    const before = peak(fs.readFileSync(out), size() - SECOND / 4, SECOND / 4);
    assert.ok(before > 0, "playing");

    // Turned up to 40%: within half a second what reaches the DAC is four times as loud.
    assert.equal((await api("volume", { output_id: ID, how: "absolute", value: 40 })).status, 200);
    const moved = size();
    await until(() => size() > moved + SECOND, 10000);
    const after = peak(fs.readFileSync(out), moved + SECOND / 2, SECOND / 4);
    assert.ok(Math.abs(after / before - 4) < 0.05, `heard at 40% at once: ${after} against ${before} at 10%`);
  } catch (e) {
    console.log(said.split("\n").slice(-40).join("\n"));
    throw e;
  }
});
