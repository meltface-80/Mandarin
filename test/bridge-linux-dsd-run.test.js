"use strict";
/*
 * DSD in the Pi's Bridge's continuous stream (item 726), as Roon sends DSD to its endpoints. A DSD album went to it as
 * its files, a run each: the Bridge read each file itself, and its DAC was let go and opened again between tracks. Now
 * its hello says ContinuousDsd=1, and Mandarin unpacks the tracks' bits out of their files and runs one on into the
 * next while they are of one rate, as it does PCM: the Bridge hands them to its DAC untouched, as DoP where it takes
 * DSD so (a Chord Mojo), natively where it takes it natively. What the DAC is handed is all of track 1's bits, then all
 * of track 2's, each as its file holds it (a DSF's bytes turned round to the first bit first), nothing between them,
 * the DAC opened once, DoP's markers alternating throughout. Moved within track 2 (the file as stored can't be begun
 * part-way, so Mandarin reads it from its start and lets go of the bits before), its bits from there on. Track 2 of
 * three taken out of the queue while track 1 plays and all are held (item 741): the Bridge lets go of what it holds
 * from where track 1 ends and goes on into track 3, every bit of 1 and 3, nothing of 2, the markers going on.
 */
const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const os = require("os");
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
async function until(fn, ms = 20000, what = "") {
  const t0 = Date.now();
  for (;;) {
    const v = await Promise.resolve().then(fn).catch(() => null);
    if (v) return v;
    if (Date.now() - t0 > ms) throw new Error("timed out waiting" + (what ? ": " + (typeof what === "function" ? what() : what) : ""));
    await sleep(100);
  }
}
const slimId = udn => { const h = crypto.createHash("sha256").update(udn).digest().subarray(0, 6); h[0] = (h[0] & 0xfc) | 0x02; return "SLIM_" + h.toString("hex").toUpperCase(); };

const DSD64 = 2822400, SECOND = DSD64 / 8;   // bytes a channel a second
// Each track's bytes as its DSF holds them (the first bit least significant), left and right, and as the DAC is to be
// handed them (the first bit first). Moved within, the second's last half [l2] ([L2] handed on).
const TRACKS = [{ title: "01 First", seconds: 2, l: 0x01, r: 0x03, L: 0x80, R: 0xc0 }, { title: "02 Second", seconds: 2, l: 0x0f, r: 0x07, L: 0xf0, R: 0xe0 }];
const MOVED = [TRACKS[0], { ...TRACKS[1], seconds: 4, l2: 0x1f, L2: 0xf8 }];
const THREE = [{ ...TRACKS[0], seconds: 3 }, { ...TRACKS[1], seconds: 3 }, { title: "03 Third", seconds: 3, l: 0x3f, r: 0x05, L: 0xfc, R: 0xa0 }];

// A DSD64 stereo DSF of track [k], each channel's bytes all [l] and [r] ([l2] on the left for its last half), in
// 4096-byte blocks, as Sony's spec lays it out.
function dsf(file, k) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const block = 4096, samples = DSD64 * k.seconds, bytes = samples / 8, groups = Math.ceil(bytes / block);
  const data = Buffer.alloc(groups * block * 2);
  for (let i = 0; i < bytes; i++) {
    const g = Math.floor(i / block), at = i % block;
    data[g * 2 * block + at] = k.l2 && i >= bytes / 2 ? k.l2 : k.l;
    data[(g * 2 + 1) * block + at] = k.r;
  }
  const dsd = Buffer.alloc(28), fmt = Buffer.alloc(52), dh = Buffer.alloc(12);
  dsd.write("DSD ", 0); dsd.writeBigUInt64LE(28n, 4); dsd.writeBigUInt64LE(BigInt(28 + 52 + 12 + data.length), 12);
  fmt.write("fmt ", 0); fmt.writeBigUInt64LE(52n, 4); fmt.writeUInt32LE(1, 12); fmt.writeUInt32LE(0, 16);
  fmt.writeUInt32LE(2, 20); fmt.writeUInt32LE(2, 24); fmt.writeUInt32LE(DSD64, 28); fmt.writeUInt32LE(1, 32);
  fmt.writeBigUInt64LE(BigInt(samples), 36); fmt.writeUInt32LE(block, 44);
  dh.write("data", 0); dh.writeBigUInt64LE(BigInt(12 + data.length), 4);
  fs.writeFileSync(file, Buffer.concat([dsd, fmt, dh, data]));
}

// A computer with one USB DAC on its port, as the kernel lists it: a Chord Mojo, PCM alone (its DSD as DoP), or with
// [native] a raw-DSD altset as well.
function asound(root, native) {
  const w = (f, t) => { fs.mkdirSync(path.dirname(path.join(root, f)), { recursive: true }); fs.writeFileSync(path.join(root, f), t); };
  w("cards", " 0 [Mojo           ]: USB-Audio - Chord Mojo\n                      Chord Electronics Ltd Chord Mojo at usb-0000:00:14.0-2, high speed\n");
  w("card0/usbid", "20b1:301f\n");
  w("card0/pcm0p/info", "name: USB Audio\n");
  w("card0/stream0", ["Chord Electronics Ltd Chord Mojo at usb-0000:00:14.0-2, high speed : USB Audio", "", "Playback:", "  Status: Stop",
    "  Interface 1", "    Altset 1", "    Format: S32_LE", "    Channels: 2", "    Endpoint: 0x01 (1 OUT) (ASYNC)", "    Rates: 44100, 48000, 88200, 96000, 176400, 192000", "    Bits: 32",
    ...native ? ["  Interface 1", "    Altset 2", "    Format: SPECIAL DSD_U32_BE", "    Channels: 2", "    Rates: 88200, 176400", "    Bits: 32"] : [], ""].join("\n"));
}

async function room(t, native, tracks = TRACKS) {
  const PORT = ports.port(), BRIDGE_PORT = ports.port(), SLIM = ports.port();
  const B = "http://127.0.0.1:" + PORT, BR = "http://127.0.0.1:" + BRIDGE_PORT;
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "musicd-test-bridge-dsd-run-"));
  t.after(() => fs.rmSync(tmp, { recursive: true, force: true }));
  asound(path.join(tmp, "asound"), native);
  const out = path.join(tmp, "dac.raw");
  const bridge = spawn(BRIDGE, ["--headless", "--port", String(BRIDGE_PORT), "--data", path.join(tmp, "data"), "--asound", path.join(tmp, "asound"), "--device", "file:" + out,
    "--address", "127.0.0.1", "--engine", ENGINE, "--ffmpeg", FFMPEG, "--server", "127.0.0.1:" + SLIM], { stdio: ["ignore", "ignore", "pipe"] });
  const r = { out, said: "" };
  bridge.stderr.on("data", d => { r.said += d; });
  t.after(() => bridge.kill());
  const dac = await until(async () => (await fetch(BR + "/dac.json")).json(), 15000, "the Bridge");
  const lib = makeLibrary();
  for (const k of tracks) dsf(path.join(lib.music, "Artist D", "DSD Run", k.title + ".dsf"), k);
  const srv = require("./server").createServer({ port: PORT, musicDir: lib.music, dataDir: lib.data, serverIp: "127.0.0.1", sonosHosts: [], upnpMulticast: false, identify: false, slimprotoPort: SLIM });
  const { logs } = await srv.start();
  r.logs = logs;
  t.after(() => srv.stop());
  const auth = { Authorization: "Bearer " + await signIn(B) };
  r.api = async (p, body, method) => {
    const x = await fetch(B + "/api/" + p, body || method ? { method: method || "POST", headers: Object.assign({ "Content-Type": "application/json" }, auth), body: JSON.stringify(body || {}) } : { headers: auth });
    return { status: x.status, ...await x.json().catch(() => ({})) };
  };
  r.ID = slimId(dac.udn);
  await until(async () => (await r.api("status")).index_count >= 4, 30000, "the library, the DSD album with it");
  await until(async () => (await r.api("audio-devices/" + r.ID)).status === 200, 20000, "the Bridge, a device");
  assert.equal((await r.api("audio-devices/" + r.ID, { enabled: true }, "PATCH")).status, 200);
  await until(async () => (await r.api("zones")).zones.some(z => z.zone_id === r.ID), 20000, "its room");
  r.zone = async () => (await r.api("zone-state?zone=" + r.ID)).zone || {};
  r.play = async () => {
    const album = (await r.api("library/albums?sort=album")).albums.find(a => a.title === "DSD Run");
    assert.ok(album, "the DSD album in the library");
    assert.equal((await r.api("play", { offset: album.offset, zone_or_output_id: r.ID, kind: "play_now" })).ok, true);
  };
  r.ended = async () => {
    await until(async () => (await r.zone()).state === "stopped", 30000, "played to the end");
    await sleep(500);
    return fs.readFileSync(out);
  };
  r.dump = () => {
    console.log(r.said.split("\n").slice(-30).join("\n"));
    console.log(r.logs.filter(l => /slimproto/.test(l)).slice(-30).join("\n"));
  };
  return r;
}

// The DAC's frames ([per] of each channel's bytes in a 32-bit word each: DoP 2, native 4) read back to each channel's
// bytes: { l, r, n, at } byte runs (DSD's silence, 0x69, dropped), and every DoP marker in order.
function readBack(b, dop) {
  const frames = b.length / 8, runs = [], markers = [];
  for (let f = 0; f < frames; f++) {
    const lw = b.subarray(f * 8, f * 8 + 4), rw = b.subarray(f * 8 + 4, f * 8 + 8);
    if (dop) {
      assert.equal(lw[3], rw[3], "both channels' words carry one marker: frame " + f);
      markers.push(lw[3]);
    }
    const l = dop ? lw[2] : lw[0], r = dop ? rw[2] : rw[0];
    const same = dop ? lw[1] === l && rw[1] === r : lw.every(x => x === l) && rw.every(x => x === r);
    assert.ok(same, "each word one track's bytes: frame " + f + " " + lw.toString("hex") + " " + rw.toString("hex"));
    const last = runs[runs.length - 1];
    if (last && last.l === l && last.r === r) last.n++; else runs.push({ l, r, n: 1, at: f });
  }
  return { runs: runs.filter(x => !(x.l === 0x69 && x.r === 0x69)), markers };
}

// DoP's markers alternating in [markers] from frame [from] to [to].
function alternating(markers, from = 1, to = markers.length) {
  for (let i = Math.max(1, from); i < to; i++) if (markers[i] === markers[i - 1]) return "frame " + i + " of " + markers.length;
  return null;
}

for (const native of [false, true]) {
  const how = native ? "natively (DSD_U32_BE)" : "as DoP";
  test(`the Pi's Bridge, a DSD album ${how}: one run, every bit of both tracks as their files hold them, gapless, the DAC opened once (item 726)`, { skip, timeout: 120000 }, async (t) => {
    const r = await room(t, native);
    try {
      await r.play();
      const b = await r.ended();
      const per = native ? 4 : 2, got = readBack(b, !native);
      assert.deepEqual(got.runs.map(x => [x.l, x.r, x.n]), TRACKS.map(k => [k.L, k.R, k.seconds * SECOND / per]), "track 1's bits, then track 2's, all of them, nothing between");
      if (!native) assert.equal(alternating(got.markers), null, "DoP's markers alternating throughout");
      assert.equal((r.said.match(/\[player\] the DAC open at/g) || []).length, 1, "the DAC opened once: " + r.said);
      assert.match(r.said, new RegExp(`the DAC open at ${native ? 88200 : 176400} Hz`));
      assert.ok(r.logs.some(l => /run 1: DSD64 as it is$/.test(l)), "one run of DSD64 as it is: " + r.logs.filter(l => /slimproto/.test(l)).join("\n"));
      assert.ok(r.logs.some(l => /run 1 \(DSD64\) made to its end, 2 track\(s\)/.test(l)), "both tracks in it");
    } catch (e) { r.dump(); throw e; }
  });
}

test("the Pi's Bridge, moved within a DSD track of a run: its bits from there on (item 726)", { skip, timeout: 120000 }, async (t) => {
  const r = await room(t, false, MOVED);
  try {
    await r.play();
    await until(async () => ((await r.zone()).now_playing || {}).line1 === "Second", 20000, "track 2 heard");
    assert.equal((await r.api("seek", { zone_or_output_id: r.ID, how: "absolute", seconds: 2 })).status, 200);
    const got = readBack(await r.ended(), true);
    const k = MOVED[1], runs = got.runs.map(x => [x.l, x.r, x.n]);
    // Track 1, the second's first half cut short by the move, then its last half from 2 s on, all of it, to the end.
    assert.equal(runs.length, 3, JSON.stringify(runs));
    assert.deepEqual(runs[0], [0x80, 0xc0, SECOND], "track 1, all of it");
    assert.deepEqual(runs[1].slice(0, 2), [k.L, k.R], "then the second");
    assert.ok(runs[1][2] < SECOND, "cut short by the move: " + runs[1][2] + " frames, not " + SECOND);
    assert.deepEqual(runs[2], [k.L2, k.R, SECOND], "then the second from 2 s on, all of its last half (DoP: two bytes a channel a frame)");
    assert.equal(alternating(got.markers, got.runs[2].at + 1), null, "DoP's markers alternating from the move on");
  } catch (e) { r.dump(); throw e; }
});

test("the Pi's Bridge, track 2 of a DSD run taken out while track 1 plays: track 3 on from where track 1 ends, every bit (items 741, 726)", { skip, timeout: 120000 }, async (t) => {
  const r = await room(t, false, THREE);
  try {
    await r.play();
    // Track 1 heard, tracks 2 and 3 made into its run after it and held (the Bridge holds 10 s).
    await until(() => fs.existsSync(r.out) && fs.statSync(r.out).size > 1.5 * 176400 * 8, 15000, "track 1 heard");
    const second = (await r.api("queue?zone=" + r.ID)).items.find(i => i.title === "Second");
    assert.ok(second, "track 2 in the queue");
    assert.equal((await r.api("queue/remove", { zone_or_output_id: r.ID, queue_item_ids: [second.queue_item_id] })).status, 200);
    await until(() => /let go from where the track heard ends, gapless/.test(r.said), 5000, () => "the cut: " + r.said.split("\n").slice(-15).join("\n"));
    const got = readBack(await r.ended(), true);
    assert.deepEqual(got.runs.map(x => [x.l, x.r, x.n]), [THREE[0], THREE[2]].map(k => [k.L, k.R, k.seconds * SECOND / 2]), "all of track 1, then all of track 3, nothing of track 2");
    assert.equal(alternating(got.markers), null, "DoP's markers alternating throughout, on from the last kept of track 1");
    assert.ok(!/the track again from/.test(r.logs.join("\n")), "track 1 never given again");
  } catch (e) { r.dump(); throw e; }
});
