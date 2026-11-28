"use strict";
/*
 * Item 544's planning, asked of the C# server (`mandarin-server score`, as test/streams-csharp.test.js asks it): a
 * track of more than two channels to a device that plays that many ("channels" in its target) keeps them — the file
 * itself where it can, else converted with them (ffmpeg's -ac, its own cache name) — with no DSP and no upsampling,
 * both made for two; more channels than the device plays, or a device that says nothing, folds to stereo as always.
 */
const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const path = require("path");
const { spawnSync } = require("child_process");

const BIN = process.env.MANDARIN_SERVER_BIN || path.join(__dirname, "..", "server", "bin", "mandarin-server");
const skip = !fs.existsSync(BIN) && "the C# server isn't built (server/build.sh)";
const score = (job) => {
  const r = spawnSync(BIN, ["score"], { input: JSON.stringify(Object.assign({ fn: "plans" }, job)) + "\n", maxBuffer: 64 * 1024 * 1024 });
  assert.equal(r.status, 0, String(r.stderr));
  const out = JSON.parse(String(r.stdout).split("\n")[0]);
  assert.ok(!out.error, out.error);
  return out;
};

const AVR = { name: "Denon AVR", rates: [44100, 48000, 88200, 96000], maxBits: 24, containers: ["flac", "wav"], channels: 8 };
const FIVE_ONE = { path: "/m/a.flac", codec: "FLAC", sampleRate: 48000, bitsPerSample: 24, channels: 6 };
const EQ = { enabled: true, peq: { bands: [{ type: "peak", freq: 1000, gain: -6, q: 1.41 }] } };

test("kept as it is where the device plays its channels; folded where it doesn't", { skip }, () => {
  const [asIs, hi, eq, up, more, none] = score({ plan: [
    [FIVE_ONE, AVR],
    [Object.assign({}, FIVE_ONE, { sampleRate: 192000 }), AVR],
    [FIVE_ONE, Object.assign({ dsp: EQ }, AVR)],
    [FIVE_ONE, Object.assign({ mode: "max" }, AVR)],
    [Object.assign({}, FIVE_ONE, { channels: 8 }), Object.assign({}, AVR, { channels: 6 })],
    [FIVE_ONE, Object.assign({}, AVR, { channels: undefined })],
  ] }).plan;
  assert.deepEqual([asIs.transcode, asIs.reason], [false, "bit-perfect"], "the file itself");
  assert.equal(hi.transcode, true); assert.equal(hi.rate, 96000); assert.equal(hi.channels, 6, "brought to a rate it takes, its six channels kept");
  assert.equal(hi.reason, "192 kHz is not a rate Denon AVR takes");
  assert.equal(eq.transcode, false, "no DSP on six channels: the file itself");
  assert.equal(up.transcode, false, "no upsampling of six channels");
  assert.equal(more.transcode, true); assert.equal(more.channels, undefined, "eight to a device of six: folded");
  assert.equal(more.reason, "8 channels, folded down to stereo");
  assert.equal(none.reason, "6 channels, folded down to stereo", "a device that says nothing: two");
});

test("a conversion that keeps six channels writes six, under a cache name of its own", { skip }, () => {
  const p = { transcode: true, hq: true, mime: "audio/flac", ext: "flac", rate: 96000, bits: 24, reason: "x", channels: 6 };
  const folded = Object.assign({}, p, { channels: undefined });
  const out = score({ args: [["/m/a.flac", p, "/tmp/o.flac", false], ["/m/a.flac", folded, "/tmp/o.flac", false]], keys: [[{ id: 7, mtime: 1 }, p], [{ id: 7, mtime: 1 }, folded]] });
  const ac = (args) => args[args.indexOf("-ac") + 1];
  assert.equal(ac(out.args[0]), "6");
  assert.equal(ac(out.args[1]), "2");
  assert.equal(out.keys[0], "7-1-96000-24-hq-c6");
  assert.equal(out.keys[1], "7-1-96000-24-hq");
});
