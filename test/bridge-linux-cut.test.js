"use strict";
/*
 * A Bridge holds 10 s of the continuous PCM Mandarin makes (item 724), so the track after the one heard is in it some
 * 10 s before that one ends. The queue edited then (Song 2 taken out while Song 1 plays, Album One's three 3 s tracks
 * all held at once), Mandarin gave Song 1 again from where it was heard and Song 3 after it: the music stopped a
 * moment, mid-track, and part of Song 1 was heard twice. Now (item 741) the Pi's Bridge, whose hello says CutRun=1, is
 * told where in its run Song 1 ends: it lets go of what it holds from there and goes on into Song 3, gapless. What its
 * DAC is handed is all of Song 1 (200 Hz), then all of Song 3 (600 Hz), nothing of Song 2 (400 Hz), no gap, nothing
 * twice: 6 s exactly. Paused, the same, and it stays paused until Play.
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

// A computer with a Chord Mojo on its USB port, as the kernel lists it.
function asound(root) {
  const w = (f, t) => { fs.mkdirSync(path.dirname(path.join(root, f)), { recursive: true }); fs.writeFileSync(path.join(root, f), t); };
  w("cards", " 0 [Mojo           ]: USB-Audio - Chord Mojo\n                      Chord Electronics Ltd Chord Mojo at usb-0000:00:14.0-2, high speed\n");
  w("card0/usbid", "20b1:301f\n");
  w("card0/pcm0p/info", "name: USB Audio\n");
  w("card0/stream0", ["Chord Electronics Ltd Chord Mojo at usb-0000:00:14.0-2, high speed : USB Audio", "", "Playback:", "  Status: Stop",
    "  Interface 1", "    Altset 1", "    Format: S32_LE", "    Channels: 2", "    Endpoint: 0x01 (1 OUT) (ASYNC)", "    Rates: 44100, 48000, 88200, 96000, 176400, 192000", "    Bits: 32", ""].join("\n"));
}

const RATE = 44100, FRAME = 8, SONG = 3 * RATE;

// How often the left channel of the DAC's frames [from, to) crosses zero, a second: twice its frequency.
function crossings(b, from, to) {
  let n = 0, was = 0;
  for (let f = from; f < to; f++) { const v = Math.sign(b.readInt32LE(f * FRAME)); if (v && was && v !== was) n++; if (v) was = v; }
  return n / ((to - from) / RATE);
}
// The longest run of silent frames in [from, to).
function silence(b, from, to) {
  let run = 0, most = 0;
  for (let f = from; f < to; f++) { run = b.readInt32LE(f * FRAME) === 0 && b.readInt32LE(f * FRAME + 4) === 0 ? run + 1 : 0; most = Math.max(most, run); }
  return most;
}

async function room(t, name) {
  const PORT = ports.port(), BRIDGE_PORT = ports.port(), SLIM = ports.port();
  const B = "http://127.0.0.1:" + PORT, BR = "http://127.0.0.1:" + BRIDGE_PORT;
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "musicd-test-bridge-cut-"));
  t.after(() => fs.rmSync(tmp, { recursive: true, force: true }));
  asound(path.join(tmp, "asound"));
  const out = path.join(tmp, "dac.raw");
  const bridge = spawn(BRIDGE, ["--headless", "--port", String(BRIDGE_PORT), "--data", path.join(tmp, "data"), "--asound", path.join(tmp, "asound"), "--device", "file:" + out,
    "--address", "127.0.0.1", "--engine", ENGINE, "--ffmpeg", FFMPEG, "--server", "127.0.0.1:" + SLIM], { stdio: ["ignore", "ignore", "pipe"] });
  const r = { out, said: "" };
  bridge.stderr.on("data", d => { r.said += d; });
  t.after(() => bridge.kill());
  const dac = await until(async () => (await fetch(BR + "/dac.json")).json(), 15000, "the Bridge");
  const lib = makeLibrary();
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
  await until(async () => (await r.api("status")).index_count >= 3, 30000, "the library");
  await until(async () => (await r.api("audio-devices/" + r.ID)).status === 200, 20000, "the Bridge, a device");
  assert.equal((await r.api("audio-devices/" + r.ID, { enabled: true }, "PATCH")).status, 200);
  await until(async () => (await r.api("zones")).zones.some(z => z.zone_id === r.ID), 20000, "its room");
  r.zone = async () => (await r.api("zone-state?zone=" + r.ID)).zone || {};
  r.size = () => fs.existsSync(out) ? fs.statSync(out).size : 0;
  return r;
}

// Album One played, Song 2 taken out of the queue while Song 1 is heard and all three are held; [paused]: paused first.
async function songTwoTakenOut(t, name, paused) {
  const r = await room(t, name);
  try {
    const album = (await r.api("library/albums?sort=album")).albums.find(a => a.title === "Album One");
    assert.equal((await r.api("play", { offset: album.offset, zone_or_output_id: r.ID, kind: "play_now" })).ok, true);
    // Song 1 heard: Song 2, set to follow it then, made into its run after it and held (the Bridge holds 10 s).
    await until(() => r.size() > 1.5 * RATE * FRAME, 10000, "Song 1 heard");
    if (paused) {
      assert.equal((await r.api("control", { zone_or_output_id: r.ID, command: "pause" })).status, 200);
      await until(async () => (await r.zone()).state === "paused", 10000, "paused");
    }
    const q = await r.api("queue?zone=" + r.ID);
    const song2 = q.items.find(i => i.title === "Song 2");
    assert.equal((await r.api("queue/remove", { zone_or_output_id: r.ID, queue_item_ids: [song2.queue_item_id] })).status, 200);
    await until(() => /let go from where the track heard ends, gapless/.test(r.said), 5000, () => "the cut: " + r.said.split("\n").slice(-15).join("\n"));
    if (paused) {
      const at = r.size();
      await sleep(1500);
      assert.equal(r.size(), at, "paused still: nothing more handed to the DAC");
      assert.equal((await r.zone()).state, "paused");
      assert.equal((await r.api("control", { zone_or_output_id: r.ID, command: "play" })).status, 200);
    }
    const said = [];
    await until(async () => { const l = ((await r.zone()).now_playing || {}).line1; if (l && said[said.length - 1] !== l) said.push(l); return l === "Song 3"; }, 20000, () => "Song 3: " + said.join(", "));
    assert.deepEqual(said, ["Song 1", "Song 3"], "the room went from Song 1 to Song 3");
    await until(async () => (await r.zone()).state === "stopped", 15000, "played to the end");
    await sleep(500);
    const b = fs.readFileSync(r.out);
    assert.equal(b.length / FRAME, 2 * SONG, "all of Song 1 and all of Song 3, nothing of Song 2, nothing twice, no gap");
    assert.ok(Math.abs(crossings(b, RATE / 2, SONG - RATE / 2) - 400) < 8, "Song 1, 200 Hz: " + crossings(b, RATE / 2, SONG - RATE / 2));
    assert.ok(Math.abs(crossings(b, SONG + RATE / 2, 2 * SONG - RATE / 2) - 1200) < 8, "then Song 3, 600 Hz: " + crossings(b, SONG + RATE / 2, 2 * SONG - RATE / 2));
    assert.ok(silence(b, SONG - RATE / 10, SONG + RATE / 10) < 4, "no gap between them");
    assert.ok(!/the track again from/.test(r.logs.join("\n")), "Song 1 never given again");
  } catch (e) {
    console.log(r.said.split("\n").slice(-30).join("\n"));
    console.log(r.logs.filter(l => /slimproto/.test(l)).slice(-30).join("\n"));
    throw e;
  }
}

test("the Pi's Bridge playing: Song 2, held after Song 1, taken out: let go of where Song 1 ends, Song 3 on from there, gapless (item 741)", { skip, timeout: 120000 }, async (t) => {
  await songTwoTakenOut(t, "Cut playing", false);
});

test("the Pi's Bridge paused: the same, and it stays paused until Play (item 741)", { skip, timeout: 120000 }, async (t) => {
  await songTwoTakenOut(t, "Cut paused", true);
});

test("too late for the Bridge (that frame being played): Song 3 played from its start at once, nothing of Song 2 (item 741)", { skip: !haveFfmpeg() && "ffmpeg is not installed", timeout: 120000 }, async (t) => {
  const { FakeSlimPcm } = require("./fake-slim-pcm");
  const PORT = ports.port(), SLIM = ports.port(), B = "http://127.0.0.1:" + PORT, mac = "02:00:00:00:07:41";
  const lib = makeLibrary();
  const srv = require("./server").createServer({ port: PORT, musicDir: lib.music, dataDir: lib.data, serverIp: "127.0.0.1", sonosHosts: [], upnpMulticast: false, identify: false, slimprotoPort: SLIM });
  const { logs } = await srv.start();
  t.after(() => srv.stop());
  const player = new FakeSlimPcm({ port: SLIM, name: "Late", mac, late: true });
  await player.connect();
  t.after(() => player.close());
  const token = await signIn(B);
  const api = async (p, body) => {
    const r = await fetch(B + "/api/" + p, { method: body ? (body.method || "POST") : "GET", headers: Object.assign({ Authorization: "Bearer " + token }, body ? { "Content-Type": "application/json" } : {}), body: body ? JSON.stringify(body) : undefined });
    return { status: r.status, ...await r.json().catch(() => ({})) };
  };
  const ID = "SLIM_" + mac.replace(/:/g, "").toUpperCase();
  await until(async () => (await api("status")).index_count >= 3, 30000, "the library");
  await until(async () => (await api("audio-devices")).devices.find(x => x.id === ID), 15000, "the player, a device");
  assert.equal((await api("audio-devices/" + ID, { method: "PATCH", enabled: true })).status, 200);
  await until(async () => (await api("zones")).zones.some(z => z.zone_id === ID), 20000, "its room");
  const line1 = async () => (((await api("zone-state?zone=" + ID)).zone || {}).now_playing || {}).line1;
  const album = (await api("library/albums?sort=album")).albums.find(a => a.title === "Album One");
  assert.equal((await api("play", { offset: album.offset, zone_or_output_id: ID, kind: "play_now" })).status, 200);
  await until(async () => (await line1()) === "Song 1", 20000, "Song 1 heard");
  await sleep(1000);   // Song 2 made into its run after it, and read
  const song2 = (await api("queue?zone=" + ID)).items.find(i => i.title === "Song 2");
  const from = player.log.length;
  assert.equal((await api("queue/remove", { zone_or_output_id: ID, queue_item_ids: [song2.queue_item_id] })).status, 200);
  const log = () => player.log.slice(from).join(" | ");
  // Told where Song 1 ends (its run, the frame Song 2 begins at, a run to follow), and given Song 3's run.
  await until(() => player.log.slice(from).some(l => /^mcut 1 132300 1$/.test(l)), 5000, log);
  // Too late, it said: Song 3 played from its start, now, a run of its own.
  const told = await until(() => { const l = player.log.slice(from), q = l.indexOf("strm q"); return q > 0 && l[q + 1] && l[q + 1].startsWith("strm s p ") ? l[q + 1] : null; }, 5000, log);
  assert.match(told, /^strm s p 1 \/stream\/slim\/[^/]+\/3\.pcm/, log());
  assert.ok(logs.some(l => /run 1: too late to let go of what follows; run 3, the next from its start, now/.test(l)), logs.filter(l => /slimproto/.test(l)).join("\n"));
  const said = ["Song 1"];
  await until(async () => { const l = await line1(); if (l && said[said.length - 1] !== l) said.push(l); return l === "Song 3"; }, 20000, () => "Song 3: " + said.join(", "));
  assert.deepEqual(said, ["Song 1", "Song 3"]);
  assert.ok(!player.log.includes("mtrk Song 2"), log());
});
