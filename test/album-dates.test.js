"use strict";
/*
 * An album page's dates (item 664; server/Mandarin.Server/AlbumDates.cs): /api/album says the original release
 * (`original_date`), the same whichever version is shown: the earliest year among its versions, to the day where one
 * of them knows it; and this version's own year where it differs (`version_year`): the pressing's year written by
 * hand or its match's, else its own (a streamed album's, its service's day), for its name's brackets.
 */
const ports = require("./ports");
const test = require("node:test");
const assert = require("node:assert");
const path = require("path");
const { makeLibrary, haveFfmpeg, gen } = require("./fixtures");
const { signIn } = require("./auth-helper");
const { scanned } = require("./scanned");

const skip = require("./server").built() || (!haveFfmpeg() && "ffmpeg is not installed");
const PORT = ports.port(), B = "http://127.0.0.1:" + PORT;

test("the original's date under every version, each version's own year beside its name", { skip, timeout: 120000 }, async (t) => {
  const lib = makeLibrary();
  const kob = (dir, date, freq) => [1, 2].forEach(i => gen(path.join(lib.music, "Miles Davis", dir, `0${i}.flac`), { seconds: 2, freq: freq + 40 * i,
    tags: { title: "T" + i, artist: "Miles Davis", album: "Kind of Blue", track: i, date, MUSICBRAINZ_RELEASEGROUPID: "g-kob" } }));
  kob("Kind of Blue (1959)", "1959-08-17", 300);
  kob("Kind of Blue (Mono)", "2019", 500);

  const { createServer } = require("./server");
  const srv = createServer({ port: PORT, musicDir: lib.music, dataDir: lib.data, serverIp: "127.0.0.1", sonosHosts: [], upnpMulticast: false, identify: false });
  await srv.start();
  t.after(() => srv.stop());
  const token = await signIn(B);
  const H = { Authorization: "Bearer " + token };
  const api = async (p, body) => (await fetch(B + "/api/" + p, body ? { method: "POST", headers: { ...H, "Content-Type": "application/json" }, body: JSON.stringify(body) } : { headers: H })).json();
  await scanned(B, H, st => st.index_count >= 3, "the library");
  const albums = (await api("library/albums?sort=album")).albums;
  const kobs = albums.filter(a => a.title === "Kind of Blue");
  assert.equal(kobs.length, 1, "two versions, one tile: " + JSON.stringify(albums.map(a => a.title)));
  const versions = (await api("album?offset=" + kobs[0].offset)).versions;
  assert.equal(versions.length, 2);
  const first = versions.find(v => v.year === 1959).offset, mono = versions.find(v => v.year === 2019).offset;
  const dates = async offset => { const a = (await api("album?offset=" + offset)).album; return [a.original_date, a.version_year]; };

  assert.deepEqual(await dates(first), ["1959-08-17", undefined], "the original: its own day, no brackets");
  assert.deepEqual(await dates(mono), ["1959-08-17", 2019], "a reissue: the original's day under it, its own year beside its name");

  // This pressing's year written by hand (Edit album, item 420): the original's version's brackets say it.
  const ed = await api("album/edit?offset=" + first);
  const r = await api("album/edit", { offset: first, title: ed.title, artist: ed.artist, year: ed.year, version: { year: "2016" } });
  assert.ok(!r.error, JSON.stringify(r));
  assert.deepEqual(await dates(first), ["1959-08-17", 2016]);

  // An album of one version: its own date, nothing in brackets.
  const one = albums.find(a => a.title === "Album One");
  assert.deepEqual(await dates(one.offset), [String((await api("album?offset=" + one.offset)).album.year), undefined]);
});
