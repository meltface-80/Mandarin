"use strict";
/*
 * Multichannel as it is (item 544): a track of more than two channels (a 5.1 FLAC) goes to a player that plays that
 * many with its channels kept, and to any other folded to stereo, as always. A Squeezelite says how many it plays in
 * its hello ("mch=8", as squeezelite-multichannel does); a Mandarin Bridge in its /dac.json ("channels": its HDMI
 * output's, item 545), and over its continuous PCM the stream says the track's channels (strm 'p', the channels byte).
 * Stand-ins here: test/fake-slim.js and test/fake-slim-pcm.js, a /dac.json beside the Bridge.
 */
const ports = require("./ports");
const test = require("node:test");
const assert = require("node:assert");
const http = require("http");
const path = require("path");
const fs = require("fs");
const { spawnSync } = require("child_process");
const { haveFfmpeg, makeLibrary, probe, FFMPEG } = require("./fixtures");
const { FakeSlim } = require("./fake-slim");
const { FakeSlimPcm } = require("./fake-slim-pcm");
const { signIn } = require("./auth-helper");

const skip = !haveFfmpeg() && "ffmpeg is not installed";
const PORT = ports.port(), SLIM = ports.port(), B = "http://127.0.0.1:" + PORT;
const sleep = ms => new Promise(r => setTimeout(r, ms));
async function until(fn, ms = 15000, what = "") {
  const t0 = Date.now();
  for (;;) {
    const v = await Promise.resolve().then(fn).catch(() => null);
    if (v) return v;
    if (Date.now() - t0 > ms) throw new Error("timed out waiting" + (what ? ": " + what : ""));
    await sleep(100);
  }
}

/* A Bridge taking continuous PCM that keeps each strm's channels byte. */
class ChannelsBridge extends FakeSlimPcm {
  frame(op, b) { if (op === "strm" && String.fromCharCode(b[0]) === "s" && String.fromCharCode(b[2]) === "p") (this.channels = this.channels || []).push(b[5] - 48); return super.frame(op, b); }
}

test("a 5.1 track as it is to a player that plays six channels, folded to stereo for one that plays two", { skip, timeout: 180000 }, async (t) => {
  const lib = makeLibrary();
  const surround = path.join(lib.music, "Artist S", "Surround");
  fs.mkdirSync(surround, { recursive: true });
  const made = spawnSync(FFMPEG, ["-loglevel", "error", "-f", "lavfi", "-i",
    "aevalsrc=0.1*sin(440*2*PI*t)|0.1*sin(550*2*PI*t)|0.1*sin(660*2*PI*t)|0.05*sin(60*2*PI*t)|0.1*sin(770*2*PI*t)|0.1*sin(880*2*PI*t):s=48000:d=4:c=5.1",
    "-c:a", "flac", "-sample_fmt", "s32", "-bits_per_raw_sample", "24",
    "-metadata", "title=Five One", "-metadata", "artist=Artist S", "-metadata", "album=Surround", "-metadata", "track=1",
    path.join(surround, "01 Five One.flac")]);
  assert.equal(made.status, 0, String(made.stderr));
  const DAC = { attached: true, permission: true, device: "Denon AVR (HDMI)", rates: [44100, 48000, 96000, 192000], bits: [16, 24, 32], dsd: [], channels: 8, volume_control: false, fixed: true };
  const web = http.createServer((req, res) => {
    if (req.url === "/dac.json") { res.writeHead(200, { "Content-Type": "application/json" }); return res.end(JSON.stringify({ model: "Mandarin Bridge", version: "0.3.30", platform: "linux", updates: false, dac: DAC, now: null })); }
    res.writeHead(404); res.end();
  });
  await new Promise(r => web.listen(0, "127.0.0.1", r));
  const { createServer } = require("./server");
  const srv = createServer({ port: PORT, musicDir: lib.music, dataDir: lib.data, serverIp: "127.0.0.1", sonosHosts: [], upnpMulticast: false, identify: false, slimprotoPort: SLIM });
  await srv.start();
  const plain = new FakeSlim({ port: SLIM, name: "Two", mac: "02:00:00:00:00:61", seconds: 2 });
  const mch = new FakeSlim({ port: SLIM, name: "Eight", mac: "02:00:00:00:00:62", seconds: 2,
    caps: "Model=squeezelite,ModelName=SqueezeLite,MaxSampleRate=192000,flc,pcm,mch=8,mch8" });
  const bridge = new ChannelsBridge({ port: SLIM, name: "HDMI Bridge", mac: "02:00:00:00:00:63",
    caps: `Model=mandarinbridge,ModelName=Mandarin Bridge,Firmware=0.3.30,MaxSampleRate=192000,MandarinBridge=${web.address().port},ContinuousPcm=1,flc,pcm,wav` });
  t.after(async () => { plain.close(); mch.close(); bridge.close(); await srv.stop(); web.close(); });
  const token = await signIn(B);
  const call = async (method, p, body) => {
    const r = await fetch(B + "/api/" + p, { method, headers: Object.assign({ Authorization: "Bearer " + token }, body ? { "Content-Type": "application/json" } : {}), body: body ? JSON.stringify(body) : undefined });
    return Object.assign({ status: r.status }, await r.json().catch(() => ({})));
  };
  const api = (p, body) => call(body ? "POST" : "GET", p, body);
  await until(async () => (await api("status")).index_count >= 4, 30000, "the library");
  const album = await until(async () => (await api("library/albums?sort=album")).albums.find(a => a.title === "Surround"), 15000, "the 5.1 album");
  for (const p of [plain, mch, bridge]) await p.connect();
  const ids = { plain: "SLIM_020000000061", mch: "SLIM_020000000062", bridge: "SLIM_020000000063" };
  await until(async () => { const d = await api("audio-devices/" + ids.bridge); return d.caps && d.caps.mandarin && d; }, 15000, "the Bridge's DAC read");
  for (const id of Object.values(ids)) {
    await until(async () => (await api("audio-devices")).devices.find(x => x.id === id), 15000, id);
    assert.equal((await call("PATCH", "audio-devices/" + id, { enabled: true })).status, 200);
  }
  await until(async () => { const z = (await api("zones")).zones; return Object.values(ids).every(id => z.some(x => x.zone_id === id)); }, 20000, "their rooms");

  // A stream a player was given, fetched whole and read for its channels.
  const given = async (p) => {
    const line = await until(() => p.log.find(l => l.startsWith("strm s ")), 20000, p.name + "'s stream");
    const r = await fetch(B + line.split(" ")[4]);
    return probe(Buffer.from(await r.arrayBuffer()));
  };
  assert.equal((await api("play", { offset: album.offset, zone_or_output_id: ids.mch, kind: "play_now" })).status, 200);
  const six = await given(mch);
  assert.equal(six && six.channels, 6, "the player that plays eight: the 5.1 file's six channels, as they are");
  assert.equal(six.rate, 48000);
  assert.equal((await api("play", { offset: album.offset, zone_or_output_id: ids.plain, kind: "play_now" })).status, 200);
  const two = await given(plain);
  assert.equal(two && two.channels, 2, "a player that says nothing of its channels: stereo, as always");

  // The Bridge's continuous PCM: the stream says six channels.
  assert.equal((await api("play", { offset: album.offset, zone_or_output_id: ids.bridge, kind: "play_now" })).status, 200);
  await until(() => bridge.channels && bridge.channels.length, 20000, "the Bridge's run");
  assert.deepEqual(bridge.channels, [6], "strm 'p' with six channels");
});
