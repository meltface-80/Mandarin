"use strict";
/*
 * The queue goes with the phone, home and away (bug list item 570, as Mallard's items 144, 166, 219-221 have it;
 * server/Mandarin.Server/Playback/Handover.cs and Handover.Moves.cs). The server keeps the owner's switches
 * (/api/settings/transfer) and the last zone that played; leaving home the phone takes that zone's queue, NOT PLAYING
 * (/api/phone/take), the zone stopped and cleared only when Stop Transfer Zone Playing is on; home again the trip's
 * list waits in the Default Home Zone for Play (/api/phone/give), unless that zone is playing, and the phone stops.
 *
 * Away is a request forwarded for a Tailscale address (test/away.test.js), the rooms test/fake-sonos.js's, the
 * renderer test/fake-renderer.js's.
 */
const ports = require("./ports");
const test = require("node:test");
const assert = require("node:assert");
const { haveFfmpeg, makeLibrary } = require("./fixtures");
const { FakeHousehold } = require("./fake-sonos");
const { FakeRenderer, idFor } = require("./fake-renderer");
const { signIn, reauth, post } = require("./auth-helper");
const { firstScan } = require("./helpers");
const { built, createServer } = require("./server");
const { score } = require("./score");
const fs = require("fs");
const os = require("os");
const path = require("path");

const skip = built() || (!haveFfmpeg() && "ffmpeg is not installed");
const PORT = ports.port();
const B = "http://127.0.0.1:" + PORT;
const TAILNET = "100.101.102.103";
const KITCHEN = "RINCON_KITCHEN01400", STUDY = "RINCON_STUDY001400";

async function until(fn, ms = 10000, what = "") {
  const t0 = Date.now();
  for (;;) {
    const v = await Promise.resolve().then(fn).catch(() => null);
    if (v) return v;
    if (Date.now() - t0 > ms) throw new Error("timed out waiting" + (what ? " for " + what : ""));
    await new Promise(r => setTimeout(r, 100));
  }
}

test("the queue goes with the phone, home and away", { skip, timeout: 180000 }, async (t) => {
  const lib = makeLibrary();
  const house = new FakeHousehold();
  await house.start();
  const wiim = new FakeRenderer({ name: "WiiM Pro", manufacturer: "Linkplay Technology Inc.", model: "WiiM Pro" });
  await wiim.start();
  const srv = createServer({ port: PORT, musicDir: lib.music, dataDir: lib.data, serverIp: "127.0.0.1", sonosHosts: [ports.host(0)],
    upnpHosts: [wiim.location], upnpMulticast: false });
  await srv.start();
  const phoneToken = await signIn(B);   // kind "android"
  const browserToken = await (async () => {
    const SRP = require("../public/srp");
    const ch = await post(B, "/api/auth/challenge", { username: "tester" });
    const s = SRP.clientStart();
    const p = SRP.clientProof("tester", "correct horse battery staple", ch.salt, ch.iterations, s, ch.B);
    return (await post(B, "/api/auth/verify", { id: ch.id, A: s.A, M1: p.M1, want_token: true, kind: "browser", device_name: "Laptop" })).token;
  })();
  const call = async (token, away, method, p, body) => {
    const headers = { Authorization: "Bearer " + token };
    if (away) headers["X-Forwarded-For"] = TAILNET;
    if (body) headers["Content-Type"] = "application/json";
    const r = await fetch(B + p, { method, headers, body: body ? JSON.stringify(body) : undefined });
    return Object.assign({ status: r.status }, await r.json().catch(() => ({})));
  };
  const home = (m, p, b) => call(browserToken, false, m, p, b);
  const phoneHome = (m, p, b) => call(phoneToken, false, m, p, b);
  const phoneAway = (m, p, b) => call(phoneToken, true, m, p, b);
  const prefs = (b) => home("POST", "/api/settings/transfer", b);
  const kitchen = house.room("Kitchen"), study = house.room("Study");
  const WIIM = idFor(wiim.udn);
  let seq = 0;
  /* The commands the phone has been sent since it last asked. */
  const commands = async (away) => {
    const got = await (away ? phoneAway : phoneHome)("GET", `/api/phone/commands?after=${seq}`);
    seq = got.seq;
    return got.commands;
  };
  const playing = (id) => until(async () => (await home("GET", "/api/zone-state?zone=" + id)).zone.state === "playing", 15000, id + " playing");

  try {
    await firstScan(B, browserToken, 3);
    await until(async () => (await home("GET", "/api/zones")).zones.filter(z => !z.is_phone).length === 2, 15000, "the rooms");
    const albums = (await home("GET", "/api/library/albums?sort=album")).albums;
    const one = albums.find(a => a.title === "Album One"), hiRes = albums.find(a => a.title === "Hi Res");
    const hello = await phoneHome("POST", "/api/phone/hello", { name: "Pixel 8" });
    const PHONE = hello.zone_id;
    seq = hello.seq;

    await t.test("the switches: their defaults, a change refused, a change kept", async () => {
      const d = await home("GET", "/api/settings/transfer");
      assert.equal(d.status, 200);
      assert.deepEqual({ out: d.out, stopHome: d.stopHome, in: d.in, homeRoom: d.homeRoom, lastZone: d.lastZone },
        { out: true, stopHome: false, in: true, homeRoom: "", lastZone: "" });
      assert.equal((await prefs({ stopHome: "yes" })).status, 400, "a switch is true or false");
      assert.equal((await prefs({ homeRoom: 5 })).status, 400, "a zone is named by its id");
      assert.equal((await prefs({})).status, 400, "nothing to change");
      assert.equal((await home("GET", "/api/settings/transfer")).stopHome, false, "nothing changed by a refusal");
      const r = await prefs({ stopHome: true, homeRoom: KITCHEN });
      assert.equal(r.ok, true);
      assert.equal(r.stopHome, true);
      assert.equal(r.homeRoom, KITCHEN);
      // Shared: what the page set, the phone reads, away too.
      const seen = await phoneAway("GET", "/api/settings/transfer");
      assert.deepEqual([seen.out, seen.stopHome, seen.in, seen.homeRoom], [true, true, true, KITCHEN]);
      assert.equal((await prefs({ stopHome: false, homeRoom: "" })).ok, true);
    });

    await t.test("the last zone that played, playing or not", async () => {
      assert.equal((await home("POST", "/api/play", { offset: one.offset, zone_or_output_id: STUDY, kind: "play_now" })).status, 200);
      await until(async () => (await home("GET", "/api/settings/transfer")).lastZone === STUDY, 15000, "Study kept");
      assert.equal((await home("POST", "/api/play-from-here", { zone_or_output_id: STUDY, queue_item_id: 2 })).status, 200);
      assert.equal((await home("POST", "/api/zone-settings", { zone_or_output_id: STUDY, loop: "loop" })).status, 200);
      await until(async () => { const z = (await home("GET", "/api/zone-state?zone=" + STUDY)).zone; return z.state === "playing" && /Song 2/.test(z.now_playing.line1) && z.settings.loop === "loop"; }, 15000, "Study on Song 2, repeating");
      assert.equal((await home("POST", "/api/control", { zone_or_output_id: STUDY, command: "pause" })).status, 200);
      await until(async () => (await home("GET", "/api/zone-state?zone=" + STUDY)).zone.state === "paused", 15000, "Study paused");
      assert.equal((await home("GET", "/api/settings/transfer")).lastZone, STUDY, "paused, still the last that played");
    });

    await t.test("only the Android app takes or gives", async () => {
      assert.equal((await home("POST", "/api/phone/take", {})).status, 403);
      assert.equal((await home("POST", "/api/phone/give", {})).status, 403);
    });

    await t.test("leaving home: the last zone's queue on the phone, NOT PLAYING, at its track and place, with its repeat", async () => {
      await commands(true);   // the phone has gone away
      const r = await phoneAway("POST", "/api/phone/take", { room: KITCHEN });
      assert.equal(r.status, 200, JSON.stringify(r));
      assert.equal(r.room, STUDY, "the last zone that played, not the room kept for home");
      assert.equal(r.name, "Study");
      assert.equal(r.count, 3);
      assert.equal(r.index, 1);
      assert.equal(r.loop, "loop");
      assert.equal(r.stopped, false);
      const got = await commands(true);
      const load = got.find(c => c.op === "load");
      assert.ok(load, JSON.stringify(got));
      assert.equal(load.play, false, "held, not played");
      assert.equal(load.index, 1);
      assert.deepEqual(load.items.map(i => i.title), ["Song 1", "Song 2", "Song 3"]);
      assert.ok(load.seconds >= 0);
      const mode = got.find(c => c.op === "mode");
      assert.deepEqual([mode.shuffle, mode.loop], [false, "loop"]);
      assert.ok(!got.some(c => c.op === "play"), "nothing told to play");
      const z = (await phoneAway("GET", "/api/zone-state?zone=" + PHONE)).zone;
      assert.equal(z.state, "paused");
      assert.equal(z.now_playing.line1, "Song 2");
      // Stop Transfer Zone Playing off: Study keeps its queue, as it was.
      assert.equal(study.queue.length, 3);
      assert.equal(study.state, "PAUSED_PLAYBACK");
    });

    await t.test("a phone away is never the last zone that played; its playing is its trip's", async () => {
      assert.equal((await phoneAway("POST", "/api/phone/state", { index: 1, position: 2, duration: 3, state: "playing", volume: 40 })).status, 200);
      assert.equal((await phoneAway("POST", "/api/phone/state", { index: 1, position: 2.5, duration: 3, state: "paused", volume: 40 })).status, 200);
      assert.equal((await home("GET", "/api/settings/transfer")).lastZone, STUDY);
    });

    await t.test("home again: the list waits in the Default Home Zone for Play; the phone stops and keeps it", async () => {
      assert.equal((await prefs({ homeRoom: KITCHEN })).ok, true);
      const r = await phoneHome("POST", "/api/phone/give", { room: STUDY });
      assert.equal(r.status, 200, JSON.stringify(r));
      assert.equal(r.room, KITCHEN);
      assert.equal(r.count, 3);
      assert.equal(r.index, 1);
      assert.deepEqual(kitchen.queue.map(q => /Song (\d)/.exec(q.meta)[1]), ["1", "2", "3"]);
      assert.equal(kitchen.track, 2, "at the phone's track");
      assert.ok(kitchen.position >= 2 && kitchen.position <= 3, "and its place: " + kitchen.position);
      assert.notEqual(kitchen.state, "PLAYING", "not played");
      assert.ok(!kitchen.log.includes("Play"), "never told to play");
      const got = await commands(false);
      assert.ok(got.some(c => c.op === "stop"), JSON.stringify(got));
      assert.equal((await phoneHome("GET", "/api/queue?zone=" + PHONE)).items.length + (await phoneHome("GET", "/api/queue?zone=" + PHONE)).history.length, 3, "This phone keeps the trip's list");
      // Home without a trip (nothing taken or played since): nothing goes anywhere.
      const again = await phoneHome("POST", "/api/phone/give", { room: STUDY });
      assert.equal(again.none, true);
    });

    await t.test("Stop Transfer Zone Playing: the zone then stops and its queue is cleared", async () => {
      assert.equal((await prefs({ stopHome: true })).ok, true);
      assert.equal((await home("POST", "/api/play", { offset: one.offset, zone_or_output_id: STUDY, kind: "play_now" })).status, 200);
      await playing(STUDY);
      await until(async () => (await home("GET", "/api/settings/transfer")).lastZone === STUDY, 15000, "Study kept");
      await commands(true);
      const r = await phoneAway("POST", "/api/phone/take", { room: KITCHEN });
      assert.equal(r.status, 200, JSON.stringify(r));
      assert.equal(r.room, STUDY);
      assert.equal(r.stopped, true);
      assert.equal(study.state, "STOPPED");
      assert.deepEqual(study.queue, []);
      assert.equal((await commands(true)).find(c => c.op === "load").play, false);
    });

    await t.test("a home zone playing is left to it, and says so; the phone stops and keeps its queue", async () => {
      assert.equal((await home("POST", "/api/play", { offset: hiRes.offset, zone_or_output_id: KITCHEN, kind: "play_now" })).status, 200);
      await playing(KITCHEN);
      const r = await phoneHome("POST", "/api/phone/give", { room: STUDY });
      assert.equal(r.status, 409);
      assert.equal(r.error, "Kitchen is playing");
      assert.equal(r.playing, true);
      assert.equal(kitchen.state, "PLAYING");
      assert.equal(kitchen.queue.length, 2, "Kitchen keeps what it plays");
      assert.ok((await commands(false)).some(c => c.op === "stop"));
      assert.equal((await phoneHome("GET", "/api/zone-state?zone=" + PHONE)).zone.now_playing.line1, "Song 1");
    });

    await t.test("Away from Home Transfer Queue off: home again, the phone stops and keeps its queue", async () => {
      assert.equal((await prefs({ in: false, stopHome: false })).ok, true);
      await commands(true);
      const taken = await phoneAway("POST", "/api/phone/take", {});
      assert.equal(taken.room, KITCHEN, "Kitchen played last");
      assert.equal(kitchen.state, "PLAYING", "and plays on");
      const r = await phoneHome("POST", "/api/phone/give", {});
      assert.deepEqual([r.none, r.off], [true, true]);
      assert.ok((await commands(false)).some(c => c.op === "stop"));
      assert.equal((await phoneHome("GET", "/api/zone-state?zone=" + PHONE)).zone.now_playing.line1.startsWith("Hi "), true);
    });

    await t.test("Transfer Queue off: leaving home takes nothing", async () => {
      assert.equal((await prefs({ out: false, in: true })).ok, true);
      const r = await phoneAway("POST", "/api/phone/take", {});
      assert.deepEqual([r.none, r.off], [true, true]);
      assert.equal((await phoneHome("POST", "/api/phone/give", {})).none, true, "and so no trip");
    });

    await t.test("to a renderer: held, stopped; Play starts it at its track and place", async () => {
      await until(async () => (await home("GET", "/api/audio-devices")).devices.some(d => d.id === WIIM), 20000, "the WiiM");
      assert.equal((await home("PATCH", "/api/audio-devices/" + WIIM, { enabled: true })).status, 200);
      assert.equal((await prefs({ out: true, homeRoom: WIIM })).ok, true);
      await commands(true);
      assert.equal((await phoneAway("POST", "/api/phone/take", {})).room, KITCHEN);
      await phoneAway("POST", "/api/phone/state", { index: 1, position: 2, duration: 4, state: "paused", volume: 40 });
      const r = await phoneHome("POST", "/api/phone/give", {});
      assert.equal(r.status, 200, JSON.stringify(r));
      assert.equal(r.room, WIIM);
      assert.equal(r.index, 1);
      assert.ok(!wiim.log.includes("Play"), "never told to play");
      const z = (await home("GET", "/api/zone-state?zone=" + WIIM)).zone;
      assert.equal(z.state, "stopped");
      assert.equal(z.now_playing.line1, "Hi 2");
      assert.equal((await home("POST", "/api/control", { zone_or_output_id: WIIM, command: "play" })).status, 200);
      await until(() => wiim.state === "PLAYING", 10000, "the WiiM playing");
      assert.match(wiim.uri, new RegExp(`/stream/t${z.now_playing.track_id}\\.`));
      assert.ok(wiim.log.includes("Seek"), "from where it was held: " + wiim.log.join(","));
    });
    await t.test("the switches go with the server's settings into a backup", async () => {
      const kept = await prefs({ out: true, stopHome: true, in: false, homeRoom: STUDY });
      const H = { Authorization: "Bearer " + browserToken, "Content-Type": "application/json" };
      const s = await (await fetch(B + "/api/backup/save", { method: "POST", headers: H, body: JSON.stringify({ include: { settings: true } }) })).json();
      assert.equal(s.ok, true, JSON.stringify(s));
      await reauth(B, browserToken);
      const dl = await fetch(B + "/api/backup/download/" + s.backup.id, { headers: H });
      const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "transfer-")), "b.tar.gz");
      fs.writeFileSync(file, Buffer.from(await dl.arrayBuffer()));
      const read = score({ fn: "backup", reads: [{ file, db: file + ".db" }] }).read[0];
      assert.deepEqual(read.parts.server.settings.transferQueue, { out: true, stopHome: true, in: false, homeRoom: STUDY });
      assert.equal(kept.in, false);
    });
  } finally {
    await srv.stop();
    await house.stop();
    await wiim.stop();
  }
});
