"use strict";
/*
 * A Mandarin Bridge holds 10 s of the continuous PCM Mandarin makes (item 724), so the first seconds of the track after
 * the one heard are in it before that one ends. The queue edited then, the server says where in its run the track
 * heard ends and what follows (item 741): the engine lets go of what it holds of the run from that frame, never reads
 * the rest, and goes on into the next from there, gapless. What reaches the DAC is the track heard to its last frame,
 * then the new next, and nothing of the old: here, frame for frame. Not yet read so far, it is read on to that frame
 * first. Too late (that frame handed to the device), nothing changes and it says so.
 */
const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const os = require("os");
const http = require("http");
const path = require("path");
const { spawn } = require("child_process");
const { haveFfmpeg, FFMPEG } = require("./fixtures");

const ROOT = path.join(__dirname, "..");
const ENGINE = path.join(ROOT, "engine", "bin", "mandarin-audio");
const skip = !haveFfmpeg() ? "ffmpeg is not installed" : !fs.existsSync(ENGINE) && !process.env.CI && "engine/build.sh not run";
const sleep = ms => new Promise(r => setTimeout(r, ms));
async function until(fn, ms = 20000) {
  const t0 = Date.now();
  for (;;) {
    const v = await Promise.resolve().then(fn).catch(() => null);
    if (v) return v;
    if (Date.now() - t0 > ms) throw new Error("timed out waiting");
    await sleep(50);
  }
}

const RATE = 48000, FRAME = 8;   // 32-bit stereo
const ONE = 0x01000000, OLD = 0x02000000, NEW = 0x03000000;
// [frames] frames of the sample [v], both channels.
const frames = (v, n) => { const b = Buffer.alloc(n * FRAME); for (let i = 0; i < n * 2; i++) b.writeInt32LE(v, i * 4); return b; };

// A run as Mandarin makes it: [heard] frames of the track heard, then the old next, sent as fast as it is read, without
// end; and the new next, [after] frames, then its end. Each run's stream, and whether it was let go.
async function runs(t, heard, after) {
  const gone = { a: false };
  const server = http.createServer((req, res) => {
    res.writeHead(200, { "Content-Type": "application/octet-stream" });
    if (req.url.startsWith("/b")) { res.end(frames(NEW, after)); return; }
    res.on("close", () => { gone.a = true; });
    const old = frames(OLD, 4096);
    let first = frames(ONE, heard);
    const pump = () => {
      while (!res.destroyed) {
        const chunk = first ?? old;
        first = null;
        if (!res.write(chunk)) { res.once("drain", pump); return; }
      }
    };
    pump();
  });
  await new Promise(r => server.listen(0, "127.0.0.1", r));
  t.after(() => { server.closeAllConnections(); server.close(); });
  const at = `http://127.0.0.1:${server.address().port}`;
  return { a: `${at}/a.pcm#pcm=s32le:${RATE}:2`, b: `${at}/b.pcm#pcm=s32le:${RATE}:2`, gone };
}

// An engine playing into a file at the DAC's pace, holding [hold] s; what it says.
function engine(t, hold) {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "musicd-test-cut-"));
  const out = path.join(tmp, "dac.raw");
  const p = spawn(ENGINE, ["--device", "file:" + out, "--ffmpeg", FFMPEG, "--settle-ms", "0", "--hold-s", String(hold)], { stdio: ["pipe", "pipe", "pipe"] });
  t.after(() => { p.kill(); fs.rmSync(tmp, { recursive: true, force: true }); });
  const e = { out, evs: [], ahead: -1, said: "", tell: c => p.stdin.write(JSON.stringify(c) + "\n") };
  p.stderr.on("data", d => { e.said += d; });
  let part = "";
  p.stdout.on("data", d => {
    const lines = (part + d).split("\n");
    part = lines.pop();
    for (const l of lines) { try { const v = JSON.parse(l); e.evs.push(v); if (v.ev === "pos" && v.state === "PLAYING") e.ahead = v.ahead; } catch { /* not JSON */ } }
  });
  return e;
}

// What the DAC was handed, as runs of one sample value: [[value, frames], …].
function heard(file) {
  const b = fs.readFileSync(file);
  const out = [];
  for (let i = 0; i + FRAME <= b.length; i += FRAME) {
    const l = b.readInt32LE(i), r = b.readInt32LE(i + 4);
    assert.equal(l, r, `frame ${i / FRAME}: both channels the same`);
    if (out.length && out[out.length - 1][0] === l) out[out.length - 1][1]++; else out.push([l, 1]);
  }
  return out;
}
const hex = v => "0x" + (v >>> 0).toString(16);
const said = runs => runs.map(([v, n]) => `${hex(v)}×${n}`).join(", ");

test("the old next already held: let go from the frame the track heard ends, the new next on from there, gapless", { skip, timeout: 60000 }, async (t) => {
  const s = await runs(t, 2 * RATE, RATE);
  const e = engine(t, 10);
  e.tell({ cmd: "play", uri: s.a, offset: 0, paused: false });
  await until(() => e.ahead > 3, 15000);   // the old next's first seconds held
  e.tell({ cmd: "cut", uri: s.a, frame: 2 * RATE, next: s.b });
  const cut = await until(() => e.evs.find(v => v.ev === "cut"));
  assert.equal(cut.ok, true, e.said);
  await until(() => e.evs.some(v => v.ev === "ended"), 15000);
  assert.deepEqual(said(heard(e.out)), said([[ONE, 2 * RATE], [NEW, RATE]]), "the track heard to its last frame, then the new next, nothing of the old");
  assert.ok(s.gone.a, "the run's stream let go");
});

test("not yet read so far: read on to that frame, then the new next from there", { skip, timeout: 60000 }, async (t) => {
  const s = await runs(t, 3 * RATE, RATE);
  const e = engine(t, 1);
  e.tell({ cmd: "play", uri: s.a, offset: 0, paused: false });
  await until(() => e.ahead > 0.2, 15000);
  e.tell({ cmd: "cut", uri: s.a, frame: 3 * RATE, next: s.b });
  const cut = await until(() => e.evs.find(v => v.ev === "cut"));
  assert.equal(cut.ok, true, e.said);
  await until(() => e.evs.some(v => v.ev === "ended"), 15000);
  assert.deepEqual(said(heard(e.out)), said([[ONE, 3 * RATE], [NEW, RATE]]));
});

test("nothing to follow: the run ends at that frame", { skip, timeout: 60000 }, async (t) => {
  const s = await runs(t, RATE, RATE);
  const e = engine(t, 10);
  e.tell({ cmd: "play", uri: s.a, offset: 0, paused: false });
  await until(() => e.ahead > 2, 15000);
  e.tell({ cmd: "cut", uri: s.a, frame: RATE, next: "" });
  assert.equal((await until(() => e.evs.find(v => v.ev === "cut"))).ok, true);
  await until(() => e.evs.some(v => v.ev === "ended"), 15000);
  assert.deepEqual(said(heard(e.out)), said([[ONE, RATE]]));
});

test("nothing to follow, then one given before the end: gone on into there, gapless", { skip, timeout: 60000 }, async (t) => {
  const s = await runs(t, RATE, RATE);
  const e = engine(t, 10);
  e.tell({ cmd: "play", uri: s.a, offset: 0, paused: false });
  await until(() => e.ahead > 2, 15000);
  e.tell({ cmd: "cut", uri: s.a, frame: RATE, next: "" });
  assert.equal((await until(() => e.evs.find(v => v.ev === "cut"))).ok, true);
  e.tell({ cmd: "next", uri: s.b });
  await until(() => e.evs.some(v => v.ev === "ended"), 15000);
  assert.deepEqual(said(heard(e.out)), said([[ONE, RATE], [NEW, RATE]]));
});

test("too late (the frame handed to the DAC): nothing changes, and it says so", { skip, timeout: 60000 }, async (t) => {
  const s = await runs(t, RATE / 2, RATE);
  const e = engine(t, 10);
  e.tell({ cmd: "play", uri: s.a, offset: 0, paused: false });
  await until(() => e.evs.some(v => v.ev === "pos" && v.state === "PLAYING" && v.seconds > 0.8), 15000);
  e.tell({ cmd: "cut", uri: s.a, frame: RATE / 2, next: s.b });
  assert.equal((await until(() => e.evs.find(v => v.ev === "cut"))).ok, false);
  await sleep(500);
  const h = heard(e.out);
  assert.deepEqual(h.slice(0, 2).map(([v]) => hex(v)), [hex(ONE), hex(OLD)], "played on into the old: " + said(h));
  assert.ok(!h.some(([v]) => v === NEW));
  assert.ok(!s.gone.a, "its stream read on");
});
