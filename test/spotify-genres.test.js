"use strict";
/*
 * A Spotify album's genres (bug list item 597), on its page and its share card as any album's, against a Spotify and a
 * MusicBrainz on loopback. Spotify gives an album none, and an app in Development Mode no artist's either, so every
 * Spotify album was without:
 *   - an artist the library has albums of with genres (Artist A's "Rock", of the fixtures' files): theirs, at once;
 *   - an artist it hasn't: MusicBrainz's for them, asked in the background, the most voted first, three at most,
 *     capitalised as a library writes them, on the album's page and its share card (/api/album/extras);
 *   - an artist MusicBrainz doesn't know: none, and not asked again at once;
 *   - each artist asked once, however many albums of theirs are kept.
 */
const ports = require("./ports");
const http = require("http");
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
    await sleep(100);
  }
}

/* MusicBrainz on loopback: an artist search and an artist with its genres; what was asked, recorded. */
function fakeMusicBrainz() {
  const asked = [];
  const artists = { "Iron Maiden": { id: "mb-im", genres: [{ name: "hard rock", count: 5 }, { name: "heavy metal", count: 20 }, { name: "new wave of british heavy metal", count: 12 }, { name: "rock", count: 1 }] } };
  const server = http.createServer((req, res) => {
    const u = new URL(req.url, "http://x");
    asked.push(u.pathname + u.search);
    const send = j => { res.writeHead(200, { "Content-Type": "application/json" }); res.end(JSON.stringify(j)); };
    if (u.pathname === "/ws/2/artist/" || u.pathname === "/ws/2/artist") {
      const name = (/artist:"(.*)"/.exec(u.searchParams.get("query") || "") || [])[1] || "";
      const a = artists[name.replace(/\\(.)/g, "$1")];
      return send({ artists: a ? [{ id: a.id, name, score: 100 }] : [] });
    }
    const m = /^\/ws\/2\/artist\/([^/]+)$/.exec(u.pathname);
    const a = m && Object.values(artists).find(x => x.id === m[1]);
    if (a) return send({ id: a.id, genres: a.genres });
    res.writeHead(404); res.end("{}");
  });
  return new Promise(r => server.listen(0, "127.0.0.1", () => r({ baseUrl: "http://127.0.0.1:" + server.address().port + "/ws/2", asked, stop: () => new Promise(d => { server.closeAllConnections(); server.close(() => d()); }) })));
}

const ALBUMS = [
  { id: "g1", name: "The Number of the Beast", artist: "Iron Maiden", date: "1982-03-22", tracks: [{ id: "g1t1", name: "Invaders" }] },
  { id: "g2", name: "Powerslave", artist: "Iron Maiden", date: "1984-09-03", tracks: [{ id: "g2t1", name: "Aces High" }] },
  { id: "g3", name: "Elsewhere", artist: "Artist A", date: "2001", tracks: [{ id: "g3t1", name: "Away" }] },
  { id: "g4", name: "Unknown Pleasures", artist: "Nobody Known", date: "1979", tracks: [{ id: "g4t1", name: "Disorder" }] }
];
const SAVED = ALBUMS.map((a, i) => ({ id: a.id, added_at: new Date(Date.UTC(2026, 0, 1 + i)).toISOString() }));

test("Spotify's albums: their artists' genres, from the library's own, else MusicBrainz's", { skip: built(), timeout: 120000 }, async (t) => {
  const spotify = await new FakeSpotify({ albums: ALBUMS, saved: SAVED, page: 10 }).start();
  const mb = await fakeMusicBrainz();
  const lib = makeLibrary();
  const PORT = ports.port(), B = "http://127.0.0.1:" + PORT;
  const srv = require("./server").createServer({ port: PORT, musicDir: lib.music, dataDir: lib.data, serverIp: "127.0.0.1", sonosHosts: [], upnpMulticast: false,
    identify: false, mbBaseUrl: mb.baseUrl, spotifyBaseUrl: spotify.apiUrl, spotifyAuthUrl: spotify.accountsUrl, qobuzSyncDelayMs: 1e9, serviceWatchMs: 1e9,
    spotifyPaceMs: 0, spotifyGenresMs: 300 });
  await srv.start();
  let H;
  const get = async p => (await fetch(B + "/api/" + p, { headers: H })).json();
  const post = async (p, b) => (await fetch(B + "/api/" + p, { method: "POST", headers: Object.assign({ "Content-Type": "application/json" }, H), body: JSON.stringify(b || {}) })).json();
  const spotifyAlbums = async () => (await get("library/albums?sort=album&count=50")).albums.filter(a => a.source === "spotify");
  const page = async title => (await get("album?offset=" + (await spotifyAlbums()).find(a => a.title === title).offset)).album;
  try {
    H = { Authorization: "Bearer " + await signIn(B) };
    await until(async () => (await get("library/albums?count=50")).albums.some(a => a.title === "Album One"), 30000, "the files scanned");
    const begun = await post("settings/spotify/signin");
    await post("settings/spotify/signin/finish", { address: spotify.approve(begun.url) });
    await post("settings/spotify", { import: true });
    await until(async () => (await spotifyAlbums()).length === 4, 30000, "the import");

    await t.test("an artist the library has with genres: theirs", async () => {
      assert.deepEqual((await page("Elsewhere")).genres, ["Rock"]);
      const artistAsks = mb.asked.filter(p => p.startsWith("/ws/2/artist"));
      assert.ok(!artistAsks.some(p => /Artist A/.test(decodeURIComponent(p))), "MusicBrainz not asked of them: " + artistAsks.join(", "));
    });

    await t.test("an artist it hasn't: MusicBrainz's, the most voted first, three at most, on the page and the share card", async () => {
      const al = await until(async () => { const a = await page("Powerslave"); return a.genres.length > 0 && a; }, 30000, "MusicBrainz's genres");
      assert.deepEqual(al.genres, ["Heavy Metal", "New Wave Of British Heavy Metal", "Hard Rock"]);
      assert.deepEqual((await page("The Number of the Beast")).genres, ["Heavy Metal", "New Wave Of British Heavy Metal", "Hard Rock"]);
      const extras = await get("album/extras?title=" + encodeURIComponent("Powerslave") + "&artist=" + encodeURIComponent("Iron Maiden") + "&fast=1");
      assert.deepEqual([extras.genres, extras.card.genres], [["Heavy Metal", "New Wave Of British Heavy Metal", "Hard Rock"], true]);
    });

    await t.test("an artist MusicBrainz doesn't know: none; each artist asked once", async () => {
      await sleep(1500);   // several rounds of the asking
      assert.deepEqual((await page("Unknown Pleasures")).genres, []);
      const searches = mb.asked.filter(p => p.startsWith("/ws/2/artist/?") || p.startsWith("/ws/2/artist?"));
      assert.equal(searches.filter(p => /Iron/.test(decodeURIComponent(p))).length, 1, "Iron Maiden searched once: " + searches.join(", "));
      assert.equal(searches.filter(p => /Nobody/.test(decodeURIComponent(p))).length, 1, "Nobody Known searched once");
    });
  } finally {
    await srv.stop();
    await spotify.stop();
    await mb.stop();
  }
});
