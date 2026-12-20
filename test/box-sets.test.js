"use strict";
/*
 * Box sets (item 659; server/Mandarin.Server/BoxDiscs.cs, as Rouen's box-sets.md): an album whose tracks lie on two
 * discs or more answers /api/album with `box`, its discs in order, each with its number, its title (its files' own
 * DISCSUBTITLE, else its folder's name without the disc's part, "CD2 - Get Your Wings", else none), its tracks' count and length, its folder
 * below the box's, and its cover (a picture named cover, front or folder in its folder); an album of one disc has none.
 */
const ports = require("./ports");
const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const path = require("path");
const { spawnSync } = require("child_process");
const { makeLibrary, haveFfmpeg, gen } = require("./fixtures");
const { signIn } = require("./auth-helper");
const { scanned } = require("./scanned");

const FFMPEG = process.env.FFMPEG_PATH || "ffmpeg";
const skip = require("./server").built() || (!haveFfmpeg() && "ffmpeg is not installed");
const PORT = ports.port(), B = "http://127.0.0.1:" + PORT;

function picture(file) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  spawnSync(FFMPEG, ["-loglevel", "error", "-y", "-f", "lavfi", "-i", "color=c=blue:s=40x40", "-frames:v", "1", file]);
}

test("a box set's discs: numbered, titled, counted, timed, each its folder and cover", { skip, timeout: 120000 }, async (t) => {
  const lib = makeLibrary();
  const box = path.join(lib.music, "Aerosmith", "Box of Fire");
  const tags = (disc, track, more = {}) => ({ title: `T${disc}-${track}`, artist: "Aerosmith", album: "Box of Fire", disc, track, date: "1994", ...more });
  gen(path.join(box, "CD1", "01.flac"), { seconds: 3, tags: tags(1, 1) });
  gen(path.join(box, "CD1", "02.flac"), { seconds: 3, tags: tags(1, 2) });
  gen(path.join(box, "CD2 - Get Your Wings", "01.flac"), { seconds: 4, tags: tags(2, 1) });
  gen(path.join(box, "CD3", "01.flac"), { seconds: 2, tags: tags(3, 1, { DISCSUBTITLE: "Toys in the Attic (Remastered)" }) });
  picture(path.join(box, "Box Covers", "front.jpg"));
  picture(path.join(box, "CD1", "Scans", "cover.jpg"));
  picture(path.join(box, "CD1", "Scans", "back.jpg"));

  const { createServer } = require("./server");
  const srv = createServer({ port: PORT, musicDir: lib.music, dataDir: lib.data, serverIp: "127.0.0.1", sonosHosts: [], upnpMulticast: false, identify: false });
  await srv.start();
  t.after(() => srv.stop());
  const token = await signIn(B);
  const H = { headers: { Authorization: "Bearer " + token } };
  await scanned(B, H.headers, st => st.index_count >= 4, "4 albums in");
  const albums = (await (await fetch(B + "/api/library/albums?sort=album", H)).json()).albums;
  const page = async (title) => {
    const a = albums.find(x => x.title === title);
    assert.ok(a, "the albums: " + JSON.stringify(albums.map(x => x.title)));
    return (await fetch(`${B}/api/album?offset=${a.offset}`, H)).json();
  };

  await t.test("its discs in order: the files' own title, else the folder's without its disc, else none", async () => {
    const p = await page("Box of Fire");
    const files = (await (await fetch(`${B}/api/album/files?offset=${p.offset}`, H)).json()).items;
    const cd1Cover = files.find(f => f.folder === "CD1/Scans" && f.name === "cover");
    assert.ok(cd1Cover, JSON.stringify(files));
    assert.deepEqual(p.box, [
      { n: 1, title: null, tracks: 2, length: 6, folder: "CD1", cover: cd1Cover.id },
      { n: 2, title: "Get Your Wings", tracks: 1, length: 4, folder: "CD2 - Get Your Wings", cover: null },
      { n: 3, title: "Toys in the Attic (Remastered)", tracks: 1, length: 2, folder: "CD3", cover: null },
    ]);
    assert.deepEqual(p.tracks.map(x => x.disc), [1, 1, 2, 3], "each track says its disc");
  });

  await t.test("two discs in one folder each: a box, no folders; one disc: no box", async () => {
    const best = await page("Best Of");
    assert.deepEqual(best.box.map(d => [d.n, d.title, d.folder]), [[1, null, "CD1"], [2, null, "CD2"]]);
    assert.equal((await page("Album One")).box, undefined);
  });
});
