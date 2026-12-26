"use strict";
/*
 * The account's favourites as a list (item 658): GET /api/<qobuz|tidal>/favourites, newest favourite first, each album
 * marked as the browser's others are, for the browsers' Favourites tab and Home's Qobuz and Tidal icons. Signed out,
 * refused as the other lists are, and Home's Qobuz and Tidal rows say why they can't be switched on.
 */
const ports = require("./ports");
const test = require("node:test");
const assert = require("node:assert");
const path = require("path");
const { haveFfmpeg, makeLibrary } = require("./fixtures");
const { FakeQobuz } = require("./fake-qobuz");
const { FakeTidal } = require("./fake-tidal");
const { signIn } = require("./auth-helper");

const skip = !haveFfmpeg() && "ffmpeg is not installed";

async function until(fn, ms = 20000, what = "") {
  const t0 = Date.now();
  for (;;) {
    const v = await Promise.resolve().then(fn).catch(() => null);
    if (v) return v;
    if (Date.now() - t0 > ms) throw new Error("timed out waiting " + what);
    await new Promise(r => setTimeout(r, 100));
  }
}

test("each service's favourites, newest first; refused signed out; Home's icons for them unavailable until signed in", { skip, timeout: 120000 }, async (t) => {
  const lib = makeLibrary();
  const file = path.join(lib.music, "Artist A", "Album One", "01 Song 1.flac");
  const q = (id, title) => ({ id, title, artist: "Q Artist", rate: 44100, bits: 16, year: 2021, tracks: [{ id: id.length * 1000 + Number(id.slice(1)), title, file, duration: 3 }] });
  const qobuz = new FakeQobuz({ albums: [q("q100", "Q Old"), q("q200", "Q New"), q("q300", "Q Not a favourite")] });
  const tidal = new FakeTidal({ albums: [
    { id: 2001, title: "T Old", artist: "T Artist", year: 2021, hires: false, tracks: [{ id: 8001, title: "T One", file, duration: 3 }] },
    { id: 2002, title: "T New", artist: "T Artist", year: 2022, hires: false, tracks: [{ id: 9001, title: "T Two", file, duration: 3 }] }
  ] });
  t.after(() => Promise.all([qobuz.stop(), tidal.stop()]));
  await qobuz.start();
  await tidal.start();
  // Favourited in this order: the older first, so newest-first is not the order the service lists them in.
  qobuz.favourites.add("q100"); qobuz.dates.set("q100", 1700000000);
  qobuz.favourites.add("q200"); qobuz.dates.set("q200", 1800000000);
  tidal.favourites.add("2001"); tidal.dates.set("2001", "2025-01-01T00:00:00.000+0000");
  tidal.favourites.add("2002"); tidal.dates.set("2002", "2026-06-01T00:00:00.000+0000");
  const PORT = ports.port(), B = "http://127.0.0.1:" + PORT;
  const { createServer } = require("./server");
  const srv = createServer({ port: PORT, musicDir: lib.music, dataDir: lib.data, serverIp: "127.0.0.1", sonosHosts: [], upnpMulticast: false, identify: false,
    qobuzBaseUrl: qobuz.base, tidalBaseUrl: tidal.base, tidalAuthUrl: tidal.authBase, tidalImagesUrl: tidal.authBase + "/images/", qobuzSyncDelayMs: 100000 });
  await srv.start();
  t.after(() => srv.stop());
  const H = { Authorization: "Bearer " + await signIn(B), "Content-Type": "application/json" };
  const call = async (p, body) => {
    const r = await fetch(B + "/api/" + p, body ? { method: "POST", headers: H, body: JSON.stringify(body) } : { headers: H });
    return { status: r.status, j: await r.json().catch(() => null) };
  };
  const rows = async () => Object.fromEntries((await call("settings/home-rows")).j.rows.map(r => [r.id, r]));

  // Signed out: refused, and Home's icons say why they can't be on.
  for (const s of ["qobuz", "tidal", "spotify"]) assert.deepEqual(await call(s + "/favourites"), { status: 401, j: { error: "Not signed in to " + { qobuz: "Qobuz", tidal: "Tidal", spotify: "Spotify" }[s], connected: false } });
  let r = await rows();
  assert.equal(r.qobuz.unavailable, "Sign in to Qobuz in Settings → Services");
  assert.equal(r.tidal.unavailable, "Sign in to Tidal in Settings → Services");
  assert.equal(r.spotify.unavailable, "Sign in to Spotify in Settings → Services", "Spotify's icon too (item 688)");
  const ids = (await call("settings/home-rows")).j.rows.map(x => x.id);
  assert.deepEqual(ids.slice(ids.indexOf("genres")), ["genres", "qobuz", "tidal", "spotify", "stats"], "after the genres in a new layout, Spotify after Tidal (item 688), Stats the last (item 681)");

  assert.equal((await call("settings/qobuz/signin", { username: "tester@example.com", password: "pw" })).status, 200);
  assert.equal((await call("settings/tidal/signin", {})).status, 200);
  tidal.approve();
  await until(async () => (await call("settings/tidal")).j.connected, 20000, "Tidal signed in");

  const qf = await call("qobuz/favourites");
  assert.equal(qf.status, 200);
  assert.equal(qf.j.connected, true);
  assert.deepEqual(qf.j.albums.map(a => [a.id, a.title, a.favourited]), [["q200", "Q New", true], ["q100", "Q Old", true]], "newest favourite first, marked");
  const tf = await call("tidal/favourites");
  assert.equal(tf.status, 200);
  assert.deepEqual(tf.j.albums.map(a => [String(a.id), a.title, a.favourited]), [["2002", "T New", true], ["2001", "T Old", true]]);
  assert.ok(tf.j.albums.every(a => typeof a.image === "string" && a.image.length), "each with its cover, for Home's icon");

  r = await rows();
  assert.equal(r.qobuz.unavailable, null, "signed in: Qobuz's icon can be on");
  assert.equal(r.tidal.unavailable, null);
  assert.equal(r.qobuz.on, true);
});
