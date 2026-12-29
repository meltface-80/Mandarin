"use strict";
/*
 * A track taken out of the queue is never heard, though the player already had it (item 723). A Mandarin Bridge's run
 * (Renderers/Slim/SlimRuns.cs) has the track to follow made into it as soon as the one before is made, long before it
 * is heard; a Squeezelite (SlimPlayer.cs) is given it as soon as it has read the one playing. Song 2 taken out while
 * Song 1 plays, what the player holds after Song 1 is no longer what follows: Song 1 is given again from where it is
 * heard, and Song 3 follows it. On the Pi's Bridge, the Kaiser Chiefs taken out of the queue went on playing while the
 * screens said Mansun. A Squeezelite 2.0 is told to drop what it holds after Song 1 (strm f), as LMS's flushStreamingSong
 * does, Song 1 untouched (item 733); one before it, whose flush stopped the track playing too, has Song 1 given again.
 */
const ports = require("./ports");
const test = require("node:test");
const assert = require("node:assert");
const { haveFfmpeg, makeLibrary } = require("./fixtures");
const { FakeSlim } = require("./fake-slim");
const { FakeSlimPcm } = require("./fake-slim-pcm");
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

/* A server with [player] as a room, Album One playing on it: what the test asks of it. */
async function playing(t, Player, mac, o = {}) {
  const PORT = ports.port(), SLIM = ports.port(), B = "http://127.0.0.1:" + PORT;
  const lib = makeLibrary();
  const { createServer } = require("./server");
  const srv = createServer({ port: PORT, musicDir: lib.music, dataDir: lib.data, serverIp: "127.0.0.1", sonosHosts: [], upnpMulticast: false, identify: false, slimprotoPort: SLIM });
  const { logs } = await srv.start();
  const player = new Player(Object.assign({ port: SLIM, name: "Edited", mac }, o));
  t.after(async () => { player.close(); await srv.stop(); });
  const token = await signIn(B);
  const call = async (method, p, body) => {
    const r = await fetch(B + "/api/" + p, { method, headers: Object.assign({ Authorization: "Bearer " + token }, body ? { "Content-Type": "application/json" } : {}), body: body ? JSON.stringify(body) : undefined });
    return Object.assign({ status: r.status }, await r.json().catch(() => ({})));
  };
  const api = (p, body) => call(body ? "POST" : "GET", p, body);
  await until(async () => (await api("status")).index_count >= 3, 30000, "the library");
  await player.connect();
  const ID = "SLIM_" + mac.replace(/:/g, "").toUpperCase();
  await until(async () => (await api("audio-devices")).devices.find(x => x.id === ID), 15000, "the player, a device");
  assert.equal((await call("PATCH", "audio-devices/" + ID, { enabled: true })).status, 200);
  await until(async () => (await api("zones")).zones.some(z => z.zone_id === ID), 20000, "its room");
  const line1 = async () => (((await api("zone-state?zone=" + ID)).zone || {}).now_playing || {}).line1;
  const album = (await api("library/albums?sort=album")).albums.find(a => a.title === "Album One");
  assert.equal((await api("play", { offset: album.offset, zone_or_output_id: ID, kind: "play_now" })).status, 200);
  await until(async () => (await line1()) === "Song 1", 20000, "Song 1 heard");
  const remove = async (title) => {
    const q = await api("queue?zone=" + ID);
    const it = q.items.find(i => i.title === title);
    assert.ok(it, title + " in the queue: " + q.items.map(i => i.title).join(", "));
    assert.equal((await api("queue/remove", { zone_or_output_id: ID, queue_item_ids: [it.queue_item_id] })).status, 200);
  };
  // What the room says it plays, until Song 3: each title once.
  const heardUntilSong3 = async () => {
    const said = [];
    await until(async () => { const l = await line1(); if (l && said[said.length - 1] !== l) said.push(l); return l === "Song 3"; }, 20000, "Song 3");
    await sleep(2000);   // what the player itself goes on to (the room said Mansun while the Bridge played the Kaiser Chiefs)
    return said;
  };
  return { player, logs, remove, heardUntilSong3 };
}

test("a Bridge: Song 2 taken out of the queue after it was made into the run is not heard; Song 3 follows Song 1", { skip, timeout: 120000 }, async (t) => {
  const { player, logs, remove, heardUntilSong3 } = await playing(t, FakeSlimPcm, "02:00:00:00:00:61");
  // Song 2 made into the run already: more than Song 1's 3 s of samples (4 bytes a frame at 44.1 kHz) given.
  await until(() => player.streams[0].bytes > 3.2 * 44100 * 4, 10000, "Song 2 in the run");
  await remove("Song 2");
  assert.deepEqual(await heardUntilSong3(), ["Song 1", "Song 3"]);
  assert.ok(!player.log.includes("mtrk Song 2"), "the Bridge never came to Song 2: " + player.log.join(" | "));
  const again = player.log.findIndex((l, i) => i > 0 && l.startsWith("strm s p 1 ") && player.log[i - 1] === "strm q");
  assert.ok(again > 0, "Song 1 given again, playing on: " + player.log.join(" | "));
  assert.ok(player.log.slice(again).includes("mtrk Song 3"), "Song 3 in that run");
  assert.match(logs.join("\n"), /run 2: the track again from [0-9.]+ s, as what follows it changed/);
});

test("a Squeezelite: Song 2 taken out of the queue after it was given is not heard; Song 3 follows Song 1", { skip, timeout: 120000 }, async (t) => {
  const { player, remove, heardUntilSong3 } = await playing(t, FakeSlim, "02:00:00:00:00:62", { seconds: 3 });
  // Song 2 given already: Squeezelite has read Song 1 and holds Song 2 to go on into.
  await until(() => player.log.filter(l => l.startsWith("strm s ")).length === 2, 10000, "Song 2 given");
  const song2 = player.log.filter(l => l.startsWith("strm s "))[1].split(" ")[4];
  const heard = new Set();
  const watch = setInterval(() => { if (player.playing) heard.add(player.playing.path); }, 20);
  t.after(() => clearInterval(watch));
  await remove("Song 2");
  assert.deepEqual(await heardUntilSong3(), ["Song 1", "Song 3"]);
  assert.ok(!heard.has(song2), "Song 2 never played: " + [...heard].join(", "));
  const at = player.log.lastIndexOf("strm q");
  assert.ok(at > 0 && /\bss=/.test(player.log[at + 1]), "Song 1 given again from where it was: " + player.log.join(" | "));
});

test("a Squeezelite 2.0: Song 2 taken out of the queue after it was given is dropped by a flush, Song 1 untouched; Song 3 follows (item 733)", { skip, timeout: 120000 }, async (t) => {
  const caps = "Model=squeezelite,ModelName=SqueezeLite,MaxSampleRate=192000,Firmware=2.0.0-1613,dsf,dff,flc,pcm,mp3";
  const { player, remove, heardUntilSong3 } = await playing(t, FakeSlim, "02:00:00:00:00:63", { seconds: 3, caps });
  await until(() => player.log.filter(l => l.startsWith("strm s ")).length === 2, 10000, "Song 2 given");
  const song2 = player.log.filter(l => l.startsWith("strm s "))[1].split(" ")[4];
  const heard = new Set();
  const watch = setInterval(() => { if (player.playing) heard.add(player.playing.path); }, 20);
  t.after(() => clearInterval(watch));
  const from = player.log.length;
  await remove("Song 2");
  assert.deepEqual(await heardUntilSong3(), ["Song 1", "Song 3"]);
  assert.ok(!heard.has(song2), "Song 2 never played: " + [...heard].join(", "));
  const after = player.log.slice(from);
  assert.ok(after.includes("strm f"), "what follows Song 1 flushed: " + after.join(" | "));
  assert.ok(!after.includes("strm q") && !after.some(l => /\bss=/.test(l)), "Song 1 never stopped or given again: " + after.join(" | "));
});
