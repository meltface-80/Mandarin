"use strict";
/*
 * Mandarin Bridge for Linux on HDMI (item 545): a Raspberry Pi 4 with a receiver on its HDMI port (its /proc/asound
 * written here: vc4hdmi0, no USB DAC) and the receiver's ELD as amixer reads it (a stand-in amixer here: a Denon,
 * eight channels of LPCM to 192 kHz). The Bridge lists the HDMI output, named for the receiver, and says its eight
 * channels in /dac.json; Mandarin plays a 5.1 album to it with its six channels kept (item 544), and the engine hands
 * the "receiver" (a file here) each frame in ALSA's order: FL FR RL RR FC LFE, not the file's FL FR FC LFE BL BR. Set
 * to stereo on the Bridge's page (a TV that would say two), it says two.
 */
const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const os = require("os");
const path = require("path");
const crypto = require("crypto");
const { spawn, spawnSync } = require("child_process");
const ports = require("./ports");
const { haveFfmpeg, makeLibrary, FFMPEG } = require("./fixtures");
const { signIn } = require("./auth-helper");

const ROOT = path.join(__dirname, "..");
const BRIDGE = path.join(ROOT, "bridge", "linux", "bin", "mandarin-bridge");
const ENGINE = path.join(ROOT, "engine", "bin", "mandarin-audio");
const built = fs.existsSync(BRIDGE) && fs.existsSync(ENGINE);
const skip = !haveFfmpeg() ? "ffmpeg is not installed" : !built && !process.env.CI && "bridge/linux/build.sh and engine/build.sh not run";
const PORT = ports.port(), BRIDGE_PORT = ports.port(), SLIM = ports.port();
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

// A Denon receiver's ELD: version 2, its name, LPCM 8 channels at 32–192 kHz in 16/20/24 bits, and AC-3 (not LPCM).
function eld() {
  const name = Buffer.from("DENON-AVR");
  const head = Buffer.alloc(20);
  head[0] = 0x10; head[2] = 8; head[4] = (2 << 5) | name.length; head[5] = 2 << 4; head[7] = 0x4f;
  return Buffer.concat([head, name, Buffer.from([0x0f, 0x7f, 0x07, 0x15, 0x07, 0x50])]);
}

function pi(root, amixer) {
  const w = (f, t) => { fs.mkdirSync(path.dirname(path.join(root, f)), { recursive: true }); fs.writeFileSync(path.join(root, f), t); };
  w("cards", " 0 [vc4hdmi0       ]: vc4-hdmi - vc4-hdmi-0\n                      vc4-hdmi-0\n");
  w("card0/pcm0p/info", "name: MAI PCM i2s-hifi-0\n");
  const values = [...eld()].map(b => "0x" + b.toString(16).padStart(2, "0")).join(",");
  fs.writeFileSync(amixer, `#!/bin/sh
case "$*" in
  "-c vc4hdmi0 controls") echo "numid=1,iface=MIXER,name='PCM Playback Volume'"; echo "numid=3,iface=PCM,name='ELD'" ;;
  "-c vc4hdmi0 cget numid=3") echo "numid=3,iface=PCM,name='ELD'"; echo "  ; type=BYTES,access=r--v----,values=${eld().length}"; echo "  : values=${values}" ;;
  *) exit 1 ;;
esac
`, { mode: 0o755 });
}

test("Mandarin Bridge on HDMI: the receiver's channels said, a 5.1 album played to it in ALSA's order", { skip, timeout: 180000 }, async (t) => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "musicd-test-hdmi-"));
  t.after(() => fs.rmSync(tmp, { recursive: true, force: true }));
  const amixer = path.join(tmp, "amixer");
  pi(path.join(tmp, "asound"), amixer);
  const out = path.join(tmp, "receiver.raw");
  const bridge = spawn(BRIDGE, ["--port", String(BRIDGE_PORT), "--data", path.join(tmp, "data"), "--asound", path.join(tmp, "asound"), "--amixer", amixer,
    "--device", "file:" + out, "--address", "127.0.0.1", "--engine", ENGINE, "--ffmpeg", FFMPEG, "--server", "127.0.0.1:" + SLIM], { stdio: ["ignore", "ignore", "pipe"] });
  let said = "";
  bridge.stderr.on("data", d => { said += d; });
  t.after(() => bridge.kill());
  const dac = await until(async () => (await fetch(BR + "/dac.json")).json(), 15000);
  assert.deepEqual([dac.dac.device, dac.dac.hdmi, dac.dac.channels, dac.dac.rates, dac.dac.dsd],
    ["DENON-AVR (HDMI)", true, 8, [44100, 48000, 88200, 96000, 176400, 192000], []], JSON.stringify(dac.dac));
  const page = await (await fetch(BR + "/api/state")).json();
  assert.equal(page.hdmi, true);
  assert.equal(page.hdmi_channels_said, 8);
  assert.match(said, /the engine on alsa:hdmi:CARD=vc4hdmi0,DEV=0|the engine on file:/, said);

  // A 5.1 album: each channel its own steady level, so the order the "receiver" gets is plain to see.
  const lib = makeLibrary();
  const dir = path.join(lib.music, "Artist S", "Surround");
  fs.mkdirSync(dir, { recursive: true });
  const levels = [0.1, 0.2, 0.3, 0.4, 0.5, 0.6];   // FL FR FC LFE BL BR, as the file holds them
  const flac = path.join(dir, "01 Levels.flac");
  const made = spawnSync(FFMPEG, ["-loglevel", "error", "-f", "lavfi", "-i", `aevalsrc=${levels.join("|")}:s=48000:d=4:c=5.1`, "-c:a", "flac", "-sample_fmt", "s32",
    "-bits_per_raw_sample", "24", "-metadata", "title=Levels", "-metadata", "artist=Artist S", "-metadata", "album=Surround", flac]);
  assert.equal(made.status, 0, String(made.stderr));
  const { createServer } = require("./server");
  const srv = createServer({ port: PORT, musicDir: lib.music, dataDir: lib.data, serverIp: "127.0.0.1", sonosHosts: [], upnpMulticast: false, slimprotoPort: SLIM });
  await srv.start();
  t.after(() => srv.stop());
  const auth = { Authorization: "Bearer " + await signIn(B) };
  const api = async (p, body, method) => {
    const r = await fetch(B + "/api/" + p, body || method ? { method: method || "POST", headers: Object.assign({ "Content-Type": "application/json" }, auth), body: JSON.stringify(body || {}) } : { headers: auth });
    return { status: r.status, ...await r.json().catch(() => ({})) };
  };
  const ID = slimId(dac.udn);
  await until(async () => (await api("status")).index_count >= 4, 30000);
  await until(async () => (await api("audio-devices")).devices.find(x => x.id === ID));
  assert.equal((await api("audio-devices/" + ID, { enabled: true }, "PATCH")).status, 200);
  // Its volume fixed, as for a DAC or amplifier with its own (item 711: a Bridge has a software volume, on by default),
  // so the samples go untouched.
  assert.equal((await api("audio-devices/" + ID, { output: { volume: "fixed" } }, "PATCH")).status, 200);
  await until(async () => (await (await fetch(BR + "/dac.json")).json()).dac.fixed === true);
  await until(async () => (await api("zones")).zones.some(z => z.zone_id === ID));
  const album = (await api("library/albums?sort=album")).albums.find(a => a.title === "Surround");
  assert.equal((await api("play", { offset: album.offset, zone_or_output_id: ID, kind: "play_now" })).ok, true);

  // What the "receiver" got: six 32-bit words a frame, in ALSA's order.
  const want = spawnSync(FFMPEG, ["-v", "error", "-i", flac, "-f", "s32le", "-c:a", "pcm_s32le", "-"], { maxBuffer: 1 << 26 }).stdout;
  const word = (b, frame, ch) => b.readInt32LE((frame * 6 + ch) * 4);
  const fileOrder = [0, 1, 2, 3, 4, 5].map(c => word(want, 1000, c));
  const got = await until(() => { const b = fs.existsSync(out) ? fs.readFileSync(out) : Buffer.alloc(0); return b.length > 48000 * 24 && b; }, 30000);
  const frames = Math.floor(got.length / 24);
  let at = -1;
  for (let f = 0; f < frames && at < 0; f++) if (word(got, f, 0) === fileOrder[0] && word(got, f, 1) === fileOrder[1]) at = f;
  assert.ok(at >= 0, "the album's frames reached the receiver, six channels a frame");
  assert.deepEqual([0, 1, 2, 3, 4, 5].map(c => word(got, at + 100, c)), [0, 1, 4, 5, 2, 3].map(k => fileOrder[k]), "FL FR RL RR FC LFE: ALSA's order");

  // Its Now Playing screen (item 546): the track as Mandarin said it, its length, and how it goes out.
  const now = await until(async () => { const j = await (await fetch(BR + "/api/now")).json(); return j.state === "playing" && j.title === "Levels" && j; }, 15000);
  assert.deepEqual([now.artist, now.album, now.channels, now.bits, now.rate, now.output, now.hdmi], ["Artist S", "Surround", 6, 24, 48000, "DENON-AVR (HDMI)", true], JSON.stringify(now));
  assert.ok(Math.abs(now.duration - 4) < 0.1, "its length, from Mandarin: " + now.duration);
  const screen = await (await fetch(BR + "/now")).text();
  assert.match(screen, /<title>Now Playing — Mandarin Bridge<\/title>/);
  assert.match(screen, /fetch\("\/api\/now"/);

  // A TV that would say stereo with a soundbar behind it, or the other way: the channels set on the Bridge's page.
  const set = await fetch(BR + "/api/settings", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ hdmi_channels: "2" }) });
  assert.equal(set.status, 200);
  await until(async () => (await (await fetch(BR + "/dac.json")).json()).dac.channels === 2, 10000);
});
