"use strict";
/*
 * A Mandarin Bridge's room says it is playing only once the Bridge is heard (item 712). Told to play a run, the Bridge
 * says so at once (STMr), before any of it is heard; it begins it (STMs) once its first samples are in and the DAC has
 * started, which for a Spotify track being made takes seconds. Mandarin said the room was playing from STMr and moved
 * its position on from then, so the app's progress ran a few seconds ahead, then went back to the start as the sound
 * began. Until STMs the room is loading at 0 s; from STMs, playing, its position from the Bridge's; how long it took
 * from the track set to heard is logged, for a slow start to be seen in the log. A stand-in Bridge
 * here (test/fake-slim-pcm.js), its first sound held back as a slow making holds it.
 */
const ports = require("./ports");
const test = require("node:test");
const assert = require("node:assert");
const { haveFfmpeg, makeLibrary } = require("./fixtures");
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

test("a Bridge's room is loading at 0 s until the Bridge is heard, then playing from there (item 712)", { skip, timeout: 90000 }, async (t) => {
  const lib = makeLibrary();
  const { createServer } = require("./server");
  const srv = createServer({ port: PORT, musicDir: lib.music, dataDir: lib.data, serverIp: "127.0.0.1", sonosHosts: [], upnpMulticast: false, identify: false, slimprotoPort: SLIM });
  const { logs } = await srv.start();
  const bridge = new FakeSlimPcm({ port: SLIM, name: "Late Bridge", mac: "02:00:00:00:00:53", firstSoundMs: 2500 });
  t.after(async () => { bridge.close(); await srv.stop(); });
  const token = await signIn(B);
  const call = async (method, p, body) => {
    const r = await fetch(B + "/api/" + p, { method, headers: Object.assign({ Authorization: "Bearer " + token }, body ? { "Content-Type": "application/json" } : {}), body: body ? JSON.stringify(body) : undefined });
    return Object.assign({ status: r.status }, await r.json().catch(() => ({})));
  };
  const api = (p, body) => call(body ? "POST" : "GET", p, body);
  await until(async () => (await api("status")).index_count >= 3, 30000, "the library");
  await bridge.connect();
  const ID = "SLIM_020000000053";
  await until(async () => (await api("audio-devices")).devices.find(x => x.id === ID), 15000, "the Bridge, a device");
  assert.equal((await call("PATCH", "audio-devices/" + ID, { enabled: true })).status, 200);
  await until(async () => (await api("zones")).zones.some(z => z.zone_id === ID), 20000, "its room");
  const album = (await api("library/albums?sort=album")).albums.find(a => a.title === "Album One");
  assert.equal((await api("play", { offset: album.offset, zone_or_output_id: ID, kind: "play_now" })).status, 200);

  // The room read every 100 ms from Play until a second after the Bridge is heard.
  const seen = [];
  await until(async () => {
    const z = (await api("zone-state?zone=" + ID)).zone || {};
    seen.push({ at: Date.now(), state: z.state, line1: (z.now_playing || {}).line1, pos: (z.now_playing || {}).seek_position || 0 });
    return bridge.heardAt !== null && Date.now() - bridge.heardAt > 1000;
  }, 20000, "the Bridge heard");
  assert.ok(bridge.log.includes("strm u"), "Play said: " + bridge.log.join(" | "));
  const before = seen.filter(s => s.at < bridge.heardAt), after = seen.filter(s => s.at > bridge.heardAt + 600);
  assert.ok(before.length >= 10, "read while the Bridge was not yet heard");
  for (const s of before) {
    assert.notEqual(s.state, "playing", "not playing before it is heard: " + JSON.stringify(s));
    assert.equal(s.pos, 0, "its position held at the start: " + JSON.stringify(s));
  }
  assert.ok(before.some(s => s.state === "loading"), "loading meanwhile: " + JSON.stringify(before.map(s => s.state)));
  assert.ok(after.length > 0 && after.every(s => s.state === "playing" && s.line1 === "Song 1"), "playing once heard: " + JSON.stringify(after));
  assert.match(logs.join("\n"), /\[slimproto\] run 1: heard [2-9]\.\d s after it was set/, "how long it took, logged");
  for (const s of after) assert.ok(s.pos <= (s.at - bridge.heardAt) / 1000 + 0.5, `its position from the Bridge's, never ahead: ${s.pos} s at ${(s.at - bridge.heardAt) / 1000} s`);
});
