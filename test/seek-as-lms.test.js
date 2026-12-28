"use strict";
/*
 * A seek as Lyrion Music Server makes it (item 731; its StreamingController's JumpToTime: invalid while stopped,
 * _JumpPaused while paused): a room stopped is not started by a seek; one paused stays paused, at the place sought to,
 * and Play carries on from there. A seek in a stopped room started it (sent its track again), and in an album as one
 * stream (item 300) a seek while paused began the run again, playing.
 */
const ports = require("./ports");
const test = require("node:test");
const assert = require("node:assert");
const path = require("path");
const { haveFfmpeg, makeLibrary, gen } = require("./fixtures");
const { FakeSlimPcm } = require("./fake-slim-pcm");
const { FakeRenderer, idFor } = require("./fake-renderer");
const { signIn } = require("./auth-helper");

const skip = !haveFfmpeg() && "ffmpeg is not installed";
const sleep = ms => new Promise(r => setTimeout(r, ms));
async function until(fn, ms = 15000, what = "") {
  const t0 = Date.now();
  for (;;) {
    const v = await Promise.resolve().then(fn).catch(() => null);
    if (v) return v;
    if (Date.now() - t0 > ms) throw new Error("timed out waiting" + (what ? ": " + what : ""));
    await sleep(50);
  }
}

/* A server (UPnP [o.dev] as a device where given), the library made by [o.more]: its api. */
async function server(t, o = {}) {
  const PORT = ports.port(), SLIM = ports.port(), B = "http://127.0.0.1:" + PORT;
  const lib = makeLibrary();
  if (o.more) o.more(lib);
  const { createServer } = require("./server");
  const srv = createServer({ port: PORT, musicDir: lib.music, dataDir: lib.data, serverIp: "127.0.0.1", sonosHosts: [],
    upnpHosts: o.dev ? [o.dev.location] : [], upnpMulticast: false, identify: false, slimprotoPort: SLIM });
  await srv.start();
  t.after(() => srv.stop());
  const token = await signIn(B);
  const call = async (method, p, body) => {
    const r = await fetch(B + "/api/" + p, { method, headers: Object.assign({ Authorization: "Bearer " + token }, body ? { "Content-Type": "application/json" } : {}), body: body ? JSON.stringify(body) : undefined });
    return Object.assign({ status: r.status }, await r.json().catch(() => ({})));
  };
  const api = (p, body) => call(body ? "POST" : "GET", p, body);
  await until(async () => (await api("status")).index_count >= 3, 30000, "the library");
  return { SLIM, call, api };
}

/* [id] a room on [s]: its zone, and commands to it. */
async function room(s, id, output) {
  await until(async () => (await s.api("audio-devices")).devices.find(x => x.id === id), 20000, "the device");
  assert.equal((await s.call("PATCH", "audio-devices/" + id, Object.assign({ enabled: true }, output ? { output } : {}))).status, 200);
  await until(async () => (await s.api("zones")).zones.some(z => z.zone_id === id), 20000, "its room");
  const zone = async () => (await s.api("zone-state?zone=" + id)).zone || {};
  const control = async (command) => assert.equal((await s.api("control", { zone_or_output_id: id, command })).status, 200);
  const seek = async (seconds) => assert.equal((await s.api("seek", { zone_or_output_id: id, how: "absolute", seconds })).status, 200);
  const play = async (title) => {
    const album = (await s.api("library/albums?sort=album")).albums.find(a => a.title === title);
    assert.equal((await s.api("play", { offset: album.offset, zone_or_output_id: id, kind: "play_now" })).status, 200);
    return album;
  };
  return { zone, control, seek, play };
}

test("a Bridge stopped: a seek starts nothing; paused: it stays paused until Play (item 731)", { skip, timeout: 120000 }, async (t) => {
  const s = await server(t);
  const bridge = new FakeSlimPcm({ port: s.SLIM, name: "Sought", mac: "02:00:00:00:07:34" });
  t.after(() => bridge.close());
  await bridge.connect();
  const r = await room(s, "SLIM_020000000734");
  await r.play("Album One");
  await until(async () => (await r.zone()).state === "playing", 20000, "playing");
  await r.control("pause");
  await until(async () => (await r.zone()).state === "paused", 10000, "paused");
  let from = bridge.log.length;
  await r.seek(1.5);
  await sleep(2000);
  assert.equal((await r.zone()).state, "paused", "paused still");
  assert.ok(!bridge.log.slice(from).some(l => l === "strm u" || /^strm s p 1 /.test(l)), "not played: " + bridge.log.slice(from).join(" | "));
  await r.control("stop");
  await until(async () => (await r.zone()).state === "stopped", 10000, "stopped");
  from = bridge.log.length;
  await r.seek(1);
  await sleep(2000);
  assert.equal((await r.zone()).state, "stopped", "stopped still");
  assert.deepEqual(bridge.log.slice(from).filter(l => l.startsWith("strm")), [], "nothing sent: " + bridge.log.slice(from).join(" | "));
  await r.control("play");
  await until(async () => (await r.zone()).state === "playing", 15000, "Play plays");
});

test("an album as one stream paused: a seek waits for Play, and Play begins the run there (item 731)", { skip, timeout: 120000 }, async (t) => {
  const dev = new FakeRenderer({ name: "Streamer", manufacturer: "Chord Electronics", model: "Poly" });
  await dev.start();
  t.after(async () => { dev.release(); await dev.stop(); });
  const s = await server(t, { dev, more: lib => { for (const i of [1, 2, 3]) gen(path.join(lib.music, "Artist S", "One Stream", `0${i} Side ${i}.flac`), { seconds: 4, freq: 300 * i, tags: { title: `Side ${i}`, artist: "Artist S", album: "One Stream", track: i } }); } });
  const ID = idFor(dev.udn);
  const r = await room(s, ID, { mode: "x2", album_stream: true });
  await r.play("One Stream");
  await until(() => dev.state === "PLAYING", 20000, "playing");
  dev.hold();
  await until(async () => (await r.zone()).state === "playing", 15000, "the room playing");
  await r.control("pause");
  await until(async () => (await r.zone()).state === "paused", 10000, "paused");
  const from = dev.log.length;
  await r.seek(1.5);
  await sleep(2500);
  const z = await r.zone();
  assert.equal(z.state, "paused", "paused still");
  assert.ok(Math.abs(z.now_playing.seek_position - 1.5) < 0.6, "at the place sought to: " + z.now_playing.seek_position);
  assert.ok(!dev.log.slice(from).includes("Play"), "not played: " + dev.log.slice(from).join(" | "));
  await r.control("play");
  await until(() => dev.state === "PLAYING" && /[?&]ss=1\.5/.test(dev.uri), 15000, "the run begun 1.5 s in on Play");
});
