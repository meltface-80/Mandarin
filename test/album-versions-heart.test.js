"use strict";
/*
 * One heart for an album, whichever of its versions holds it (item 554, Library.Hearts.cs): the original Metallic 'KO
 * and its 2015 remaster are one album with two versions; a heart given to the version that isn't the main one shows on
 * both versions' pages, Favourites lists the album once (its main version), and taking the heart off on the other
 * version takes it off the album. A heart given on the main, then the other, is still one album in Favourites.
 */
const ports = require("./ports");
const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { gen, haveFfmpeg } = require("./fixtures");
const { signIn } = require("./auth-helper");
const { start, built } = require("./server");

const skip = built() || (!haveFfmpeg() && "ffmpeg is not installed");

async function until(fn, ms = 60000, what = "") {
  const t0 = Date.now();
  for (;;) {
    const v = await Promise.resolve().then(fn).catch(() => null);
    if (v) return v;
    if (Date.now() - t0 > ms) throw new Error("timed out waiting" + (what ? " for " + what : ""));
    await new Promise(r => setTimeout(r, 150));
  }
}

function album(music, { artist, title, year, hires }) {
  for (let i = 1; i <= 2; i++) {
    const tags = { title: `${title} ${i}`, artist, album_artist: artist, album: title, track: i, date: String(year) };
    const how = hires ? { rate: 96000, fmt: "s32", codecArgs: ["-bits_per_raw_sample", "24"] } : {};
    gen(path.join(music, artist, `${title} (${year})`, `0${i}.flac`), { seconds: 1, freq: 300 + i * 50, tags, ...how });
  }
}

test("one heart for an album across its versions: shown on each, listed once, taken off from any", { skip, timeout: 150000 }, async (t) => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "musicd-test-heart-"));
  const music = path.join(root, "music");
  album(music, { artist: "Iggy and The Stooges", title: "Metallic 'KO", year: 1976 });
  album(music, { artist: "Iggy and The Stooges", title: "Metallic 'KO (2015 Remaster)", year: 1976, hires: true });
  album(music, { artist: "Solo", title: "Debut", year: 1999 });
  const srv = await start({ port: ports.port(), musicDir: music, dataDir: path.join(root, "data") });
  t.after(async () => { await srv.stop(); fs.rmSync(root, { recursive: true, force: true }); });
  const H = { Authorization: "Bearer " + await signIn(srv.base), "Content-Type": "application/json" };
  const get = async p => (await fetch(srv.base + p, { headers: H })).json();
  const heart = async (offset, on) => (await fetch(srv.base + "/api/favourites", { method: "POST", headers: H, body: JSON.stringify({ offset, on }) })).json();
  await until(async () => { const s = await get("/api/status"); return s && s.index_count === 3 && !s.scanning; }, 60000, "the library");

  const ko = (await get("/api/library/albums?sort=album&count=100")).albums.find(a => a.title.startsWith("Metallic"));
  const versions = (await get("/api/album?offset=" + ko.offset)).versions;
  const main = versions.find(v => v.main), other = versions.find(v => !v.main);
  assert.equal(main.offset, ko.offset, "the remaster (24/96) the main");
  const fav = async () => (await get("/api/favourites")).albums.map(a => a.offset);
  const hearted = async (offset) => !!(await get("/api/album?offset=" + offset)).album.favourite;

  // Hearted on the version that isn't the main: the album's heart, on both pages and in the lists.
  assert.equal((await heart(other.offset, true)).ok, true);
  await until(async () => (await fav()).length === 1, 10000, "Favourites");
  assert.deepEqual(await fav(), [ko.offset], "Favourites lists the album once, as its main version");
  assert.deepEqual([await hearted(main.offset), await hearted(other.offset)], [true, true], "hearted on every version's page");
  const tile = (await get("/api/library/albums?sort=album&count=100")).albums.find(a => a.offset === ko.offset);
  assert.equal(tile.favourite, true, "the wall's tile hearted");

  // The main hearted too, and another album after: still one tile for the album, the newest first.
  await heart(main.offset, true);
  const debut = (await get("/api/library/albums?sort=album&count=100")).albums.find(a => a.title === "Debut");
  await new Promise(r => setTimeout(r, 20));
  await heart(debut.offset, true);
  await until(async () => (await fav()).length === 2, 10000, "Favourites with Debut");
  assert.deepEqual(await fav(), [debut.offset, ko.offset]);

  // Off on the main: the album's heart off on every version, whichever held it.
  await heart(main.offset, false);
  await until(async () => (await fav()).length === 1, 10000, "the heart taken off");
  assert.deepEqual(await fav(), [debut.offset]);
  assert.deepEqual([await hearted(main.offset), await hearted(other.offset)], [false, false]);
});
