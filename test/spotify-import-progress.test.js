"use strict";
/*
 * Spotify's import says how far it is, and the library fills as it goes (bug list item 594), against a Spotify on
 * loopback (test/fake-spotify.js). The owner's 17,631 saved albums took 47 minutes to bring in, and all that while the
 * settings said only "Bringing your Spotify albums into the library…" and nothing was on the walls, so it looked as if
 * nothing was happening:
 *   - while the saved list is read, the status says so, with the albums read so far of how many the list holds;
 *   - while the albums are brought in, so many of so many;
 *   - albums are on the walls before the import has ended (the library told as they come in, here every moment);
 *   - once it ends, nothing more is said of its progress, and every album is in.
 */
const ports = require("./ports");
const test = require("node:test");
const assert = require("node:assert/strict");
const { makeLibrary } = require("./fixtures");
const { signIn } = require("./auth-helper");
const { FakeSpotify } = require("./fake-spotify");
const { built } = require("./server");

const sleep = ms => new Promise(r => setTimeout(r, ms));
async function until(fn, ms = 30000, what = "") {
  const t0 = Date.now();
  for (;;) {
    const v = await Promise.resolve().then(fn).catch(() => null);
    if (v) return v;
    if (Date.now() - t0 > ms) throw new Error("timed out waiting for " + what);
    await sleep(50);
  }
}

const ALBUMS = Array.from({ length: 12 }, (_, i) => ({ id: "p" + i, name: "Album " + String(i).padStart(2, "0"), artist: "Artist " + (i % 3), date: "2020-01-01",
  tracks: [{ id: "p" + i + "t1", name: "Song 1" }, { id: "p" + i + "t2", name: "Song 2" }] }));
const SAVED = ALBUMS.map((a, i) => ({ id: a.id, added_at: new Date(Date.UTC(2026, 0, 1 + i)).toISOString() }));

test("Spotify's import: how far it is, said; the library filled as it goes", { skip: built(), timeout: 120000 }, async (t) => {
  const spotify = await new FakeSpotify({ albums: ALBUMS, saved: SAVED, page: 2 }).start();
  const lib = makeLibrary();
  const PORT = ports.port(), B = "http://127.0.0.1:" + PORT;
  // A page of the list every half second (six pages), a cover every half second (an album a moment): slow enough to watch.
  const srv = require("./server").createServer({ port: PORT, musicDir: lib.music, dataDir: lib.data, serverIp: "127.0.0.1", sonosHosts: [], upnpMulticast: false,
    identify: false, spotifyBaseUrl: spotify.apiUrl, spotifyAuthUrl: spotify.accountsUrl, qobuzSyncDelayMs: 1e9, serviceWatchMs: 1e9, spotifyPaceMs: 0,
    spotifyIntervalMs: 500, serviceToldMs: 0 });
  await srv.start();
  let H;
  const get = async p => {
    const r = await fetch(B + "/api/" + p, { headers: H });
    return r.json();
  };
  const post = async (p, b) => (await fetch(B + "/api/" + p, { method: "POST", headers: Object.assign({ "Content-Type": "application/json" }, H), body: JSON.stringify(b || {}) })).status;
  try {
    H = { Authorization: "Bearer " + await signIn(B) };
    const begun = await (await fetch(B + "/api/settings/spotify/signin", { method: "POST", headers: Object.assign({ "Content-Type": "application/json" }, H), body: "{}" })).json();
    assert.equal(await post("settings/spotify/signin/finish", { address: spotify.approve(begun.url) }), 200);
    spotify.imgDelayMs = 500;

    await t.test("reading the list, then bringing the albums in: said with how many of how many", async () => {
      const seen = [];
      let onWalls = 0;
      assert.equal(await post("settings/spotify", { import: true }), 200);
      await until(async () => {
        const s = await get("settings/spotify");
        if (s.importing && s.progress) {
          seen.push(s.progress);
          if (s.progress.phase === "bringing" && !onWalls) {
            const n = (await get("library/albums?sort=album&count=50")).albums.filter(a => a.source === "spotify").length;
            if (n > 0 && (await get("settings/spotify")).importing) onWalls = n;
          }
        }
        return !s.importing && s.last_import && s;
      }, 60000, "the import");
      const reading = seen.filter(p => p.phase === "reading" && p.of > 0);
      assert.ok(reading.length > 0, "the list's reading said: " + JSON.stringify(seen.slice(0, 5)));
      // A page (two) at a time, up to all twelve: twelve of twelve is said between the list's last page and the bringing in.
      assert.ok(reading.every(p => p.of === 12 && p.done > 0 && p.done <= 12 && p.done % 2 === 0), "so many read of the list's twelve: " + JSON.stringify(reading));
      assert.ok(reading.some(p => p.done < 12), "said part way through the list: " + JSON.stringify(reading));
      const bringing = seen.filter(p => p.phase === "bringing");
      assert.ok(bringing.length > 0, "the albums' bringing in said");
      assert.ok(bringing.every(p => p.of === 12 && p.done >= 0 && p.done < 12), JSON.stringify(bringing));
      assert.ok(bringing.some(p => p.done > 0), "it moved on");
      assert.ok(onWalls > 0 && onWalls < 12, "albums on the walls while the import ran: " + onWalls);
    });

    await t.test("once it ends: nothing more said of its progress, every album in", async () => {
      const s = await get("settings/spotify");
      assert.equal(s.progress, undefined);
      assert.deepEqual([s.last_import.albums, s.kept], [12, 12]);
      assert.equal((await get("library/albums?sort=album&count=50")).albums.filter(a => a.source === "spotify").length, 12);
    });
  } finally {
    await srv.stop();
    await spotify.stop();
  }
});
