"use strict";
/*
 * A Qobuz track away from home as Opus (item 580). The app asks for every track away with ?q=opus; a file of the
 * library came as Opus 256 by the owner's chain (item 579), a Qobuz track as the FLAC Qobuz gave, hi-res over the
 * phone's data. Now it is fetched at its original (the hi-res tier, as the chain begins) and made Opus by the same
 * chain: 48 kHz, +3 dB in its header, marked as made so; its play reported as a FLAC's is. Against the stand-in Qobuz.
 */
const ports = require("./ports");
const test = require("node:test");
const assert = require("node:assert");
const path = require("path");
const { spawnSync } = require("child_process");
const { haveFfmpeg, makeLibrary, gen } = require("./fixtures");
const { FakeQobuz } = require("./fake-qobuz");
const { signIn } = require("./auth-helper");
const { createServer, built } = require("./server");

const skip = built() || (!haveFfmpeg() && "ffmpeg is not installed");
const sleep = ms => new Promise(r => setTimeout(r, ms));
async function until(fn, ms = 30000, what = "") {
  const t0 = Date.now();
  for (;;) {
    const v = await Promise.resolve().then(fn).catch(() => null);
    if (v) return v;
    if (Date.now() - t0 > ms) throw new Error("timed out waiting" + (what ? " for " + what : ""));
    await sleep(100);
  }
}

test("item 580: a Qobuz track away from home comes as Opus by the owner's chain, fetched at its original", { skip, timeout: 240000 }, async () => {
  const lib = makeLibrary();
  const hi = path.join(lib.root, "qobuz-files", "hi.flac");
  gen(hi, { rate: 96000, fmt: "s32", codecArgs: ["-bits_per_raw_sample", "24"], seconds: 3 });
  const qobuz = new FakeQobuz({ art: path.join(lib.music, "Artist A", "Album One", "cover.jpg"), albums: [
    { id: 1001, title: "Q Album", artist: "Q Artist", year: 2021, rate: 96000, bits: 24, tracks: [{ id: 5001, title: "Q Song 1", file: hi, duration: 3 }] }
  ] });
  await qobuz.start();
  qobuz.favourites.add("1001");
  const port = ports.port(), base = "http://127.0.0.1:" + port;
  const srv = createServer({ port, musicDir: lib.music, dataDir: lib.data, serverIp: "127.0.0.1", sonosHosts: [], upnpMulticast: false, identify: false,
    qobuzBaseUrl: qobuz.base, qobuzSyncDelayMs: 100000 });
  const ctx = await srv.start();
  const token = await signIn(base);
  const H = { Authorization: "Bearer " + token, "Content-Type": "application/json" };
  const api = async (p, body) => {
    const r = await fetch(base + "/api/" + p, body ? { method: "POST", headers: H, body: JSON.stringify(body) } : { headers: H });
    return Object.assign({ status: r.status }, await r.json().catch(() => ({})));
  };
  try {
    await until(async () => (await api("status")).index_count >= 3, 60000, "the library");
    assert.equal((await api("settings/qobuz/signin", { username: "tester@example.com", password: "pw" })).status, 200);
    await api("settings/qobuz", { import: true });
    await until(async () => !(await api("settings/qobuz")).importing, 30000, "the import");
    assert.equal((await api("settings/qobuz/import", {})).status, 200);
    const id = await until(() => ctx.db.raw.prepare("SELECT id FROM tracks WHERE path = 'qobuz://track/5001'").get()?.id, 30000, "the Qobuz track");

    // As the phone asks away from home: the file as it is, and Opus.
    const r = await fetch(base + "/stream/t" + id + ".orig.flac?q=opus", { headers: H });
    assert.equal(r.status, 200);
    assert.equal(r.headers.get("content-type"), "audio/ogg", "Opus, not the FLAC Qobuz gave");
    const bytes = Buffer.from(await r.arrayBuffer());
    assert.equal(bytes.subarray(0, 4).toString("latin1"), "OggS");
    const head = bytes.indexOf("OpusHead");
    assert.ok(head >= 0, "an Opus file");
    assert.equal(bytes.readUInt32LE(head + 12), 48000, "made at 48 kHz");
    assert.equal(bytes.readInt16LE(head + 16), 768, "+3 dB in its header (Q7.8), as a library file's");
    assert.ok(bytes.includes("MANDARIN=f64"), "made by the owner's chain");
    // It plays: about three seconds, decoded as the phone's libopus would.
    const tmp = path.join(lib.root, "away.opus");
    require("fs").writeFileSync(tmp, bytes);
    const d = spawnSync(process.env.FFMPEG_PATH || "ffmpeg", ["-hide_banner", "-v", "error", "-i", tmp, "-f", "f32le", "-ac", "2", "pipe:1"], { maxBuffer: 64 << 20 });
    assert.equal(d.status, 0, String(d.stderr));
    const seconds = d.stdout.length / 8 / 48000;
    assert.ok(Math.abs(seconds - 3) < 0.1, "about three seconds: " + seconds);

    // Fetched from Qobuz at its original (hi-res up to 96 kHz, format 7), and its play reported.
    assert.deepEqual(qobuz.fileUrlCalls.filter(c => c.track_id === "5001").map(c => c.format_id), [7]);
    await until(() => qobuz.reports.some(x => x.which === "start"), 10000, "the play reported");

    // Asked again: the Opus already made, nothing fetched again.
    const again = await fetch(base + "/stream/t" + id + ".orig.flac?q=opus", { headers: H });
    assert.ok(Buffer.from(await again.arrayBuffer()).equals(bytes), "the same file");
    assert.equal(qobuz.fileUrlCalls.filter(c => c.track_id === "5001").length, 1, "fetched once");
  } finally {
    await srv.stop();
    await qobuz.stop();
  }
});
