"use strict";
/*
 * End to end: a real server, a real scan of real files, and a fake Sonos
 * household on loopback. Covers the path a tap takes — album → Sonos queue →
 * the speaker fetching /stream — including the 24/48 conversion.
 */
const ports = require("./ports");
const test = require("node:test");
const assert = require("node:assert");
const { haveFfmpeg, makeLibrary, probe } = require("./fixtures");
const { FakeHousehold } = require("./fake-sonos");
const { signIn } = require("./auth-helper");

const skip = !haveFfmpeg() && "ffmpeg is not installed";
const sleep = ms => new Promise(r => setTimeout(r, ms));

async function until(fn, ms = 8000) {
  const t0 = Date.now();
  for (;;) {
    const v = await fn();
    if (v) return v;
    if (Date.now() - t0 > ms) throw new Error("timed out waiting");
    await sleep(100);
  }
}

test("MusicD Server end to end", { skip }, async (t) => {
  const lib = makeLibrary();
  const house = new FakeHousehold();
  await house.start();
  const { createServer } = require("./server");
  const PORT = ports.port(), B = "http://127.0.0.1:" + PORT;
  const srv = createServer({
    port: PORT, musicDir: lib.music, dataDir: lib.data, serverIp: "127.0.0.1",
    sonosHosts: [ports.host(0)]
  });
  const ctx = await srv.start();
  const token = await signIn(B);
  const auth = { Authorization: "Bearer " + token };
  const api = async (p, body) => {
    const r = await fetch(B + "/api/" + p, body ? {
      method: "POST", headers: Object.assign({ "Content-Type": "application/json" }, auth), body: JSON.stringify(body)
    } : { headers: auth });
    const j = await r.json().catch(() => ({}));
    return { status: r.status, ...j };
  };

  try {
    await until(async () => (await api("status")).index_count === 3);
    const zones = await until(async () => { const z = await api("zones"); return z.zones.length === 2 && z.zones; });
    const kitchen = zones.find(z => z.display_name === "Kitchen");
    const study = zones.find(z => z.display_name === "Study");
    assert.ok(kitchen && study);
    assert.equal(kitchen.outputs[0].volume.type, "number");

    const albums = (await api("library/albums?sort=album")).albums;
    const hires = albums.find(a => a.title === "Hi Res");
    const cd = albums.find(a => a.title === "Album One");
    assert.equal(hires.quality, "24/96");

    await t.test("a CD-quality album plays bit-perfect", async () => {
      const r = await api("play", { offset: cd.offset, zone_or_output_id: kitchen.zone_id, kind: "play_now" });
      assert.equal(r.ok, true);
      const room = house.room("Kitchen");
      await until(() => room.queue.length === 3);
      assert.equal(room.state, "PLAYING");
      const f = await until(() => room.fetches.find(x => x.done));
      assert.equal(f.status, 200);
      assert.equal(f.type, "audio/flac");
      const info = probe(f.body);
      assert.deepEqual(info, { rate: 44100, channels: 2, bits: 16 });
    });

    await t.test("zone-state shows what is playing, from the library", async () => {
      const s = await until(async () => { const z = await api("zone-state?zone=" + kitchen.zone_id); return z.zone && z.zone.now_playing && z.zone.state === "playing" && z; });
      assert.equal(s.zone.now_playing.line1, "Song 1");
      assert.equal(s.zone.now_playing.line3, "Album One");
      assert.match(s.zone.now_playing.image_key, /^al-/);
      assert.deepEqual(s.zone.now_playing.format, { kind: "lossless", text: "Lossless" });
    });

    await t.test("a 24/96 album reaches the speaker as 24/48 FLAC", async () => {
      await api("play", { offset: hires.offset, zone_or_output_id: study.zone_id, kind: "play_now" });
      const room = house.room("Study");
      const f = await until(() => room.fetches.find(x => x.done && x.body && x.body.length > 1000));
      assert.equal(f.status, 200);
      assert.equal(f.type, "audio/flac");
      assert.deepEqual(probe(f.body), { rate: 48000, channels: 2, bits: 24 });
      // Played again, once the cache file is finished, it comes from it with a length.
      const again = await until(async () => {
        const x = await fetch(room.queue[0].uri);
        const got = { status: x.status, length: Number(x.headers.get("content-length")), body: Buffer.from(await x.arrayBuffer()) };
        return got.length > 1000 && got;
      });
      assert.equal(again.status, 200);
      assert.equal(again.body.length, again.length);
      assert.deepEqual(probe(again.body), { rate: 48000, channels: 2, bits: 24 });
    });

    await t.test("a track range request is honoured for bit-perfect files", async () => {
      const room = house.room("Kitchen");
      const r = await fetch(room.queue[1].uri, { headers: { Range: "bytes=0-99" } });
      assert.equal(r.status, 206);
      assert.equal((await r.arrayBuffer()).byteLength, 100);
    });

    await t.test("queue, next, play-from-here", async () => {
      const q = await api("queue?zone=" + kitchen.zone_id);
      assert.equal(q.items.length, 3);
      assert.equal(q.items[0].title, "Song 1");
      await api("control", { zone_or_output_id: kitchen.zone_id, command: "next" });
      await until(() => house.room("Kitchen").track === 2);
      const q2 = await until(async () => { const x = await api("queue?zone=" + kitchen.zone_id); return x.history.length === 1 && x; });
      assert.equal(q2.items[0].title, "Song 2");
      assert.equal(q2.history[0].track, "Song 1");
      await api("play-from-here", { zone_or_output_id: kitchen.zone_id, queue_item_id: 3 });
      await until(() => house.room("Kitchen").track === 3);
    });

    await t.test("queue and play next add in the right places", async () => {
      await api("play", { offset: cd.offset, zone_or_output_id: kitchen.zone_id, kind: "play_now" });
      await until(() => house.room("Kitchen").queue.length === 3);
      await api("play-track", { offset: hires.offset, track: 1, zone_or_output_id: kitchen.zone_id, kind: "play_next" });
      await api("play", { offset: hires.offset, zone_or_output_id: kitchen.zone_id, kind: "queue" });
      const room = house.room("Kitchen");
      await until(() => room.queue.length === 6);
      const titles = room.queue.map(q => /<dc:title>([^<]*)/.exec(q.meta)[1]);
      assert.deepEqual(titles, ["Song 1", "Hi 2", "Song 2", "Song 3", "Hi 1", "Hi 2"]);
    });

    // The queue's own actions (v0.6.24): picks played next (moved to after
    // the track playing, in the order picked), played now, removed, the
    // queue cleared. The queue from the test above: Song 1 playing, then
    // Hi 2, Song 2, Song 3, Hi 1, Hi 2.
    await t.test("the queue's Play next, Remove, Play now and Clear all", async () => {
      const room = house.room("Kitchen");
      const titles = () => room.queue.map(q => /<dc:title>([^<]*)/.exec(q.meta)[1]);
      assert.equal(room.track, 1);
      const m = await api("queue/move", { zone_or_output_id: kitchen.zone_id, queue_item_ids: [5, 4], kind: "play_next" });
      assert.equal(m.moved, 2);
      assert.deepEqual(titles(), ["Song 1", "Hi 1", "Song 3", "Hi 2", "Song 2", "Hi 2"]);
      assert.equal(room.track, 1, "the track playing stays");
      await api("queue/remove", { zone_or_output_id: kitchen.zone_id, queue_item_ids: [2, 3] });
      assert.deepEqual(titles(), ["Song 1", "Hi 2", "Song 2", "Hi 2"]);
      const n = await api("queue/move", { zone_or_output_id: kitchen.zone_id, queue_item_ids: [3], kind: "play_now" });
      assert.deepEqual(titles(), ["Song 1", "Song 2", "Hi 2", "Hi 2"]);
      assert.equal(n.first, 2);
      await until(() => room.track === 2);
      // The server's own view of the track playing follows at its next poll.
      await until(async () => (await api("queue?zone=" + kitchen.zone_id)).items[0].title === "Song 2");
      await api("queue/clear", { zone_or_output_id: kitchen.zone_id });
      assert.equal(room.queue.length, 0);
      assert.deepEqual((await api("queue?zone=" + kitchen.zone_id)).items, []);
      // The next test starts a queue of its own.
    });

    await t.test("volume, mute and play modes", async () => {
      const out = kitchen.outputs[0].output_id;
      await api("volume", { output_id: out, how: "absolute", value: 33 });
      assert.equal(house.room("Kitchen").volume, 33);
      await api("volume", { output_id: out, how: "relative", value: -3 });
      assert.equal(house.room("Kitchen").volume, 30);
      await api("volume", { zone_or_output_id: kitchen.zone_id, mute: true });
      assert.equal(house.room("Kitchen").muted, true);
      await api("zone-settings", { zone_or_output_id: kitchen.zone_id, shuffle: true, loop: "loop" });
      assert.equal(house.room("Kitchen").playMode, "SHUFFLE");
    });

    await t.test("grouping joins a room to the coordinator, ungrouping frees it", async () => {
      await api("group-outputs", { output_ids: [kitchen.outputs[0].output_id, study.outputs[0].output_id] });
      assert.equal(house.room("Study").coordinator, house.room("Kitchen").uid);
      const z = await until(async () => { const x = await api("zones"); return x.zones.length === 1 && x.zones; });
      assert.equal(z[0].outputs.length, 2);
      assert.equal(z[0].display_name, "Kitchen + Study");
      await api("ungroup-outputs", { output_ids: [study.outputs[0].output_id] });
      await until(async () => (await api("zones")).zones.length === 2);
    });

    await t.test("search, album and extras answer in the interface's shapes", async () => {
      const s = await api("search?q=hi%20res");
      assert.equal(s.results[0].title, "Hi Res");
      const a = await api("album?offset=" + cd.offset);
      assert.equal(a.tracks.length, 3);
      assert.ok(a.actions.some(x => x.kind === "play_now"));
      const img = await fetch(B + "/api/image/" + cd.image_key + "?size=200", { headers: auth });
      assert.equal(img.status, 200);
      assert.equal(img.headers.get("content-type"), "image/jpeg");
    });
    await t.test("the share card has its review until switched off (item 663), and no links (item 336)", async () => {
      const x = await api("album/extras?fast=1&title=Album%20One&artist=Artist%20A");
      assert.equal(x.status, 200);
      // The card's settings: item 566's genres (on until switched off, item 584) and item 663's review, on until switched off.
      assert.deepEqual([x.card, x.links], [{ genres: true, review: true }, undefined]);
      assert.equal((await api("settings/share-links")).status, 404);
      assert.equal((await api("settings/share-links", { card_review: false })).status, 404);
    });
    await t.test("no record labels anywhere (item 492)", async () => {
      // The fixture's Album One is tagged LABEL=Parlophone: kept for matching an edition, never shown or browsed.
      const a = await api("album?offset=" + cd.offset);
      assert.equal(a.album.label, undefined);
      const f = await api("library/facets");
      assert.ok(!f.facets.some(x => x.id === "label"));
      const found = await api("search?q=parlophone");
      assert.deepEqual([found.labels, found.results.length], [undefined, 0]);
      for (const gone of ["filters/labels", "home/label-of-the-week", "settings/labels", "settings/label-folder-depth", "settings/discogs-token", "labels-scan-log"])
        assert.equal((await api(gone)).status, 404, gone);
      assert.ok(!(await api("settings/home-rows")).rows.some(r => r.id === "lotw"));
      // The Android app's Downloaded albums row: first, off until something is downloaded.
      const rows = (await api("settings/home-rows")).rows;
      assert.deepEqual(rows[0], Object.assign({ id: "downloads", on: false }, { unavailable: rows[0].unavailable }));
      const kept = await api("settings/home-rows", { rows: rows.map(r => ({ id: r.id, on: true })) });
      assert.equal(kept.rows[0].id, "downloads");
      assert.equal(kept.rows[0].on, true);
      const ex = await api("album/extras?fast=1&title=Album%20One&artist=Artist%20A");
      assert.ok(!ex.album || !ex.album.label);
    });

    await t.test("album edits are kept in the database, laid over the scan, and survive a rescan", async () => {
      const before = await api("album/edit?offset=" + cd.offset);
      assert.equal(before.title, "Album One");
      // Where its files are, from the music folder's own name (v0.6.3).
      assert.equal(before.folder, require("path").join(require("path").basename(lib.music), "Artist A", "Album One"));
      assert.equal(before.edited, false);

      // A cover from an address: here, another album's picture on this server.
      const artUrl = ctx.auth.signUrl(B + "/api/image/" + hires.image_key + "?size=300");
      const saved = await api("album/edit", { offset: cd.offset, title: "Album One (Fixed)", artist: "Artist A", year: "1999", art_url: artUrl });
      assert.equal(saved.status, 200);
      assert.equal(saved.title, "Album One (Fixed)");
      assert.equal(saved.year, 1999);
      assert.equal(saved.edited, true);
      assert.equal(saved.art.found, true);
      assert.match(saved.image_key, /^al-\d+-e[0-9a-f]+$/);
      assert.equal(saved.scanned.title, "Album One");

      const a = await api("album?offset=" + cd.offset);
      assert.equal(a.album.title, "Album One (Fixed)");
      assert.equal(a.album.year, 1999);
      assert.ok((await api("search?q=fixed")).results.some(r => r.offset === cd.offset));
      // Found by its new names and by the ones in its files (a queue or play
      // history from before the edit still carries those) — with the edited year.
      assert.equal((await api("album/extras?fast=1&title=" + encodeURIComponent("Album One (Fixed)") + "&artist=Artist%20A")).year, "1999");
      assert.equal((await api("album/extras?fast=1&title=Album%20One&artist=Artist%20A")).year, "1999");
      const img = await fetch(B + "/api/image/" + saved.image_key + "?size=200", { headers: auth });
      assert.equal(img.status, 200);
      assert.match(img.headers.get("cache-control"), /immutable/);
      // The address from before the edit now shows the found cover, uncached.
      const oldImg = await fetch(B + "/api/image/" + cd.image_key + "?size=200", { headers: auth });
      assert.equal(oldImg.headers.get("cache-control"), "no-cache");
      assert.ok(Buffer.from(await oldImg.arrayBuffer()).equals(Buffer.from(await img.arrayBuffer())), "old address draws the new cover");

      assert.equal((await api("album/edit", { offset: cd.offset, art_url: "not a url" })).status, 400);
      assert.equal((await api("album/edit", { offset: cd.offset, art_url: B + "/api/health" })).status, 422);

      // Nothing new on disk: "fresh", in the page's words — not something it reads as a failure.
      const rescan = await api("library/rescan", {});
      assert.ok(["fresh", "rebuilt", "scanning"].includes(rescan.status), "rescan answered " + rescan.status);
      await until(async () => !(await api("status")).scan?.running);
      const after = await api("album/edit?offset=" + cd.offset);
      assert.equal(after.title, "Album One (Fixed)");
      assert.equal(after.image_key, saved.image_key);

      // Blank puts back what was scanned; reset drops everything.
      const blank = await api("album/edit", { offset: cd.offset, title: "" });
      assert.equal(blank.title, "Album One");
      assert.equal(blank.year, 1999);
      const reset = await api("album/edit/reset", { offset: cd.offset });
      assert.equal(reset.edited, false);
      assert.equal(reset.image_key, cd.image_key);
      assert.equal(reset.art.found, false);
    });
  } finally {
    await srv.stop();
    await house.stop();
  }
});
