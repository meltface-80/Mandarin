"use strict";
/*
 * The phone's signal path (item 582): the phone says what it received and how it plays it (POST /api/phone/path), and
 * the server checks the bytes against the file it sent. Now playing's signal for the phone says every step, and ticks
 * it only where the phone holds the very bytes sent (and, for the Opus made away, its decoder applies the header's +3 dB
 * and the chain's mark is in what it holds): never on the phone's word alone. Android's audio is never called lossless.
 * Item 585: where the phone gave the header's gain back (float, the DAC's volume, or not at all) and any samples clipped.
 */
const ports = require("./ports");
const test = require("node:test");
const assert = require("node:assert");
const crypto = require("crypto");
const { haveFfmpeg, makeLibrary } = require("./fixtures");
const { signIn } = require("./auth-helper");

const skip = !haveFfmpeg() && "ffmpeg is not installed";
const PORT = ports.port(), B = "http://127.0.0.1:" + PORT;
async function until(fn, ms = 15000) {
  const t0 = Date.now();
  for (;;) {
    const v = await Promise.resolve().then(fn).catch(() => null);
    if (v) return v;
    if (Date.now() - t0 > ms) throw new Error("timed out waiting");
    await new Promise(r => setTimeout(r, 100));
  }
}

test("item 582: the phone says what it received; the server ticks it only for the bytes it sent", { skip, timeout: 120000 }, async () => {
  const lib = makeLibrary();
  const { createServer } = require("./server");
  const srv = createServer({ port: PORT, musicDir: lib.music, dataDir: lib.data, serverIp: "127.0.0.1", sonosHosts: [], upnpMulticast: false, identify: false });
  await srv.start();
  try {
    const token = await signIn(B);
    const H = { Authorization: "Bearer " + token };
    const call = async (method, p, body) => {
      const r = await fetch(B + p, { method, headers: Object.assign({}, H, body ? { "Content-Type": "application/json" } : {}), body: body ? JSON.stringify(body) : undefined });
      return Object.assign({ status: r.status }, await r.json().catch(() => ({})));
    };
    await until(async () => (await call("GET", "/api/status")).index_count === 3);
    const zoneId = (await call("POST", "/api/phone/hello", { name: "Pixel 8" })).zone_id;
    const cd = (await call("GET", "/api/library/albums?sort=album")).albums.find(a => a.title === "Album One");
    assert.equal((await call("POST", "/api/play", { offset: cd.offset, zone_or_output_id: zoneId, kind: "play_now" })).status, 200);
    const load = (await call("GET", "/api/phone/commands?after=0")).commands.find(c => c.op === "load");
    const url = load.items[0].url, id = Number(/\/stream\/t(\d+)/.exec(url)[1]);
    await call("POST", "/api/phone/state", { index: 0, position: 1, duration: 3, state: "playing", volume: 40, format: "original" });
    const signal = async () => (await call("GET", "/api/zone-state?zone=" + zoneId)).zone.now_playing.signal;
    const step = (s, kind) => s.steps.find(x => x.kind === kind);
    const fetched = async u => Buffer.from(await (await fetch(u, { headers: H })).arrayBuffer());
    const sha = b => crypto.createHash("sha256").update(b).digest("hex");

    assert.equal(await signal(), undefined, "nothing said until the phone has reported");
    assert.equal((await call("POST", "/api/phone/path", { form: "original" })).status, 400, "a report of no track");

    // Lossless: the CD FLAC as it is, the same bytes on the phone.
    const flac = await fetched(url);
    const report = { track_id: id, form: "original", bytes: flac.length, sha256: sha(flac), decoder: "c2.android.flac.decoder", pcm: "16", rate: 44100, channels: 2, gain_db: 0, out: "android", out_rate: 44100 };
    assert.equal((await call("POST", "/api/phone/path", report)).status, 200);
    let s = await signal();
    assert.equal(s.lines[0], "FLAC 16/44.1 · as it is ✓", JSON.stringify(s));
    assert.equal(step(s, "output").quality, "lossless");
    assert.match(step(s, "received").detail, /byte for byte \(SHA-256\)/);
    assert.equal(step(s, "received").quality, "lossless");
    assert.match(step(s, "decode").detail, /^By c2\.android\.flac\.decoder: 16-bit at 44\.1 kHz, 2ch — as the phone reports it$/);
    assert.equal(step(s, "output-device").title, "Android’s audio");
    assert.deepEqual(s.lines, ["FLAC 16/44.1 · as it is ✓"], "Android's audio, the path's last step, is no line of Now playing's (item 615)");
    assert.equal(step(s, "output-device").quality, "pending", "Android's mixer: never called lossless");
    assert.ok(!s.steps.some(x => x.kind === "output-device" && x.quality === "lossless"));

    // Not the bytes sent: no tick, said in red.
    const wrong = Buffer.from(flac); wrong[wrong.length - 1] ^= 1;
    await call("POST", "/api/phone/path", Object.assign({}, report, { sha256: sha(wrong) }));
    s = await signal();
    assert.equal(s.lines[0], "FLAC 16/44.1", "no tick for bytes that aren't the server's");
    assert.equal(step(s, "received").title, "Not what was sent");
    assert.equal(step(s, "received").quality, "lossy");
    assert.equal(s.alert, 0);

    // Still arriving: nothing to check yet.
    await call("POST", "/api/phone/path", Object.assign({}, report, { sha256: null, bytes: 1000 }));
    s = await signal();
    assert.equal(step(s, "received").quality, "pending");
    assert.ok(!s.lines[0].endsWith("✓"));

    // Through the app's USB driver at the file's own rate and depth: lossless there.
    await call("POST", "/api/phone/path", Object.assign({}, report, { out: "usb", out_rate: 44100, out_bits: 16 }));
    s = await signal();
    assert.equal(step(s, "output-device").title, "USB DAC");
    assert.equal(step(s, "output-device").quality, "lossless");
    assert.equal(s.lines[1], "USB 16/44.1");

    // Away: the Opus by the owner's chain, its header's +3 dB and the chain's mark read by the decoder.
    const opus = await fetched(url + "&q=opus");
    assert.equal(opus.subarray(0, 4).toString("latin1"), "OggS");
    const opusReport = { track_id: id, form: "opus", bytes: opus.length, sha256: sha(opus), decoder: "libopus", pcm: "float", rate: 48000, channels: 2,
      header_gain_db: 3, made: "MANDARIN=f64", gain_db: -6.5, out: "android", out_rate: 48000 };
    await call("POST", "/api/phone/path", opusReport);
    s = await signal();
    assert.equal(s.lines[0], "Opus 256 · 48 kHz ✓", JSON.stringify(s));
    assert.deepEqual(s.steps.map(x => x.kind), ["source", "float", "headroom", "resample", "encode", "header", "received", "decode", "gain", "output-device"]);
    assert.equal(step(s, "resample").detail, "44.1 → 48 kHz, by SoX’s resampler (soxr) at its very high quality, in 64-bit float");
    assert.equal(step(s, "encode").quality, "lossy");
    assert.match(step(s, "received").detail, /header’s \+3 dB applied by the phone’s decoder, and the chain’s mark in what it holds/);
    assert.equal(step(s, "gain").detail, "−6.5 dB · ReplayGain, on the phone");
    assert.equal(s.lines[1], "ReplayGain −6.5 dB");

    // The decoder applies another gain than the header's: the bytes are the server's, but it isn't what was made. No tick.
    await call("POST", "/api/phone/path", Object.assign({}, opusReport, { header_gain_db: 0 }));
    s = await signal();
    assert.equal(s.lines[0], "Opus 256 · 48 kHz");
    assert.equal(step(s, "received").quality, "lossy");
    assert.match(step(s, "received").detail, /the decoder applies a header gain of 0 dB, the file has \+3 dB/);
    // Android's own decoder, not known to apply the header's gain: said so, no tick, not called wrong.
    await call("POST", "/api/phone/path", Object.assign({}, opusReport, { header_gain_db: null, decoder: "c2.android.opus.decoder" }));
    s = await signal();
    assert.equal(s.lines[0], "Opus 256 · 48 kHz");
    assert.equal(step(s, "received").quality, "pending");
    assert.match(step(s, "received").detail, /the file’s header has \+3 dB, which the phone’s decoder \(c2\.android\.opus\.decoder\) isn’t known to apply/);

    // Item 585: the app's libopus leaves the header's gain to the phone, which gives it back where it can't clip.
    // To Android's audio: in 64-bit float.
    await call("POST", "/api/phone/path", Object.assign({}, opusReport, { gain_by: "float", gain_back_db: 3 }));
    s = await signal();
    assert.equal(s.lines[0], "Opus 256 · 48 kHz ✓", JSON.stringify(s));
    assert.deepEqual(s.steps.map(x => x.kind), ["source", "float", "headroom", "resample", "encode", "header", "received", "decode", "header-gain", "gain", "output-device"]);
    assert.equal(step(s, "header-gain").title, "+3 dB · the header’s gain");
    assert.match(step(s, "header-gain").detail, /^Given back on the phone in 64-bit float/);
    assert.match(step(s, "received").detail, /header’s \+3 dB read by the phone, and the chain’s mark/);
    assert.doesNotMatch(step(s, "decode").detail, /header’s gain applied/);
    // To a USB DAC: by its own volume, all of it, nothing clipped.
    const usbOpus = Object.assign({}, opusReport, { out: "usb", out_rate: 48000, out_bits: 24, gain_by: "dac", gain_back_db: 3, clipped: 0 });
    await call("POST", "/api/phone/path", usbOpus);
    s = await signal();
    assert.equal(s.lines[0], "Opus 256 · 48 kHz ✓");
    assert.match(step(s, "header-gain").detail, /^Given back by the DAC’s own volume, not on the samples, so none is pushed past full scale$/);
    assert.match(step(s, "output-device").detail, /; no sample clipped — as the phone reports it$/);
    assert.equal(s.lines[1], "ReplayGain −6.5 dB · USB 24/48");
    // The DAC's volume near its top: some of it, and said.
    await call("POST", "/api/phone/path", Object.assign({}, usbOpus, { gain_back_db: 1 }));
    s = await signal();
    assert.equal(step(s, "header-gain").title, "+1 dB of the header’s +3 dB");
    assert.match(step(s, "header-gain").detail, /as far as its top, not on the samples: it plays 2 dB quieter than the file’s own level$/);
    assert.equal(s.lines[1], "+2 dB not given back · ReplayGain −6.5 dB · USB 24/48");
    // Fixed volume: none of it; and samples clipped on the way (ReplayGain up, say), counted and said in red.
    await call("POST", "/api/phone/path", Object.assign({}, usbOpus, { gain_by: "none", gain_back_db: 0, clipped: 12 }));
    s = await signal();
    assert.equal(step(s, "header-gain").title, "The header’s +3 dB not given back");
    assert.equal(step(s, "header-gain").quality, "pending");
    assert.match(step(s, "output-device").detail, /; 12 samples over full scale held at it \(clipped\) this track — as the phone reports it$/);
    assert.equal(step(s, "output-device").quality, "lossy");
    assert.equal(s.lines[1], "+3 dB not given back · ReplayGain −6.5 dB · USB 24/48 · Clipped 12");
    // A report of another track than the one playing: nothing said of this one.
    await call("POST", "/api/phone/path", Object.assign({}, report, { track_id: id + 1 }));
    assert.equal(await signal(), undefined);
  } finally {
    await srv.stop();
  }
});
