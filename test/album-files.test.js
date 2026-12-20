"use strict";
/*
 * An album's Extra (item 662; server/Mandarin.Server/AlbumFiles.cs, AlbumFileRoutes.cs, AlbumThumbs.cs): every
 * picture and PDF in its folder and every folder inside it, for the Android app's Extra tab and viewer.
 *
 *   - what is listed: booklets first, then pictures, the album's own folder first, then the folders inside it
 *     (any depth), each by name in natural order; every picture whatever its name or format; never another album's
 *     folder, a NAS's own folder, a name starting with a dot, a link, the audio or a text file;
 *   - a set split into disc folders: the folder above the discs, its box covers and each disc's scans;
 *   - a single loose in an artist's folder never lists that artist's albums' files;
 *   - a tile: a small picture as it is, a large one or a TIFF as a JPEG 480 at most; a view: a JPEG 3200 at most;
 *   - the file itself sent with nosniff and a sandbox, a Range honoured;
 *   - nothing else: an id made up, a path, another album's file, not signed in, all refused;
 *   - the book button lists the PDFs Extra lists.
 */
const ports = require("./ports");
const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const path = require("path");
const { spawnSync } = require("child_process");
const { makeLibrary, haveFfmpeg, gen, pdf } = require("./fixtures");
const { signIn } = require("./auth-helper");
const { scanned } = require("./scanned");

const FFMPEG = process.env.FFMPEG_PATH || "ffmpeg";
const havePoppler = () => spawnSync("pdftoppm", ["-v"]).status === 0;
const skip = require("./server").built()
  || (!haveFfmpeg() && "ffmpeg is not installed") || (!havePoppler() && !process.env.CI && "poppler (pdftoppm) is not installed");
const PORT = ports.port(), B = "http://127.0.0.1:" + PORT;

/* A picture made by ffmpeg: a colour at a size, in the file's own format. */
function picture(file, size, colour = "blue", noisy = false) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  // Noisy: a picture too big to be its own tile (past 256 KB).
  const src = `color=c=${colour}:s=${size}` + (noisy ? ",noise=alls=100:allf=t" : "");
  const r = spawnSync(FFMPEG, ["-loglevel", "error", "-y", "-f", "lavfi", "-i", src, "-frames:v", "1", ...(noisy ? ["-q:v", "1"] : []), file]);
  assert.equal(r.status, 0, String(r.stderr));
}

/* A JPEG's or PNG's width and height. */
function size(buf) {
  const p = spawnSync(process.env.FFPROBE_PATH || "ffprobe", ["-v", "error", "-show_entries", "stream=width,height", "-of", "csv=p=0", "-i", "pipe:0"], { input: buf });
  return String(p.stdout).trim();
}

test("an album's Extra: its pictures and booklets, listed and served by the C# server", { skip, timeout: 180000 }, async (t) => {
  const lib = makeLibrary();
  const one = path.join(lib.music, "Artist A", "Album One");
  // Album One: a booklet, its cover (makeLibrary's), scans at two depths, a TIFF, and what isn't Extra.
  fs.writeFileSync(path.join(one, "Booklet.pdf"), pdf(["0 0 1"]));
  picture(path.join(one, "Scans", "page 10.png"), "64x64");
  picture(path.join(one, "Scans", "page 2.png"), "64x64");
  picture(path.join(one, "Scans", "Inner", "deep.jpg"), "2000x1000", "green", true);
  picture(path.join(one, "Scans", "tray.tif"), "900x900", "red");
  fs.writeFileSync(path.join(one, "Scans", "notes.txt"), "not a picture");
  fs.writeFileSync(path.join(one, ".hidden.jpg"), "hidden");
  picture(path.join(one, "@eaDir", "thumb.jpg"), "16x16");
  fs.symlinkSync(path.join(lib.music, "Artist B"), path.join(one, "Linked"));
  // A bonus disc of another album inside Album One's folder: another album's, passed over with its cover.
  gen(path.join(one, "Other", "01 Other.flac"), { tags: { title: "Other", artist: "Artist C", album: "Other", track: 1, date: "2003" } });
  picture(path.join(one, "Other", "cover.jpg"), "32x32");
  // A single loose in the artist's folder: Album One's files aren't its.
  gen(path.join(lib.music, "Artist A", "Single.flac"), { tags: { title: "Single", artist: "Artist A", album: "Single", track: 1, date: "2001" } });
  // makeLibrary's set "Best Of" in Comp/CD1 and Comp/CD2: the box's covers above the discs, a disc's scan in it.
  picture(path.join(lib.music, "Comp", "Box Covers", "front.jpg"), "40x40");
  picture(path.join(lib.music, "Comp", "CD2", "Scans", "cd2.jpg"), "40x40");

  const { createServer } = require("./server");
  const srv = createServer({ port: PORT, musicDir: lib.music, dataDir: lib.data, serverIp: "127.0.0.1", sonosHosts: [], upnpMulticast: false, identify: false });
  await srv.start();
  t.after(() => srv.stop());
  const token = await signIn(B);
  const H = { headers: { Authorization: "Bearer " + token } };
  await scanned(B, H.headers, st => st.index_count >= 5, "5 albums in");
  const albums = (await (await fetch(B + "/api/library/albums?sort=album", H)).json()).albums;
  const find = (title) => albums.find(a => a.title === title);
  const [albumOne, single, bestOf, hiRes] = ["Album One", "Single", "Best Of", "Hi Res"].map(find);
  assert.ok(albumOne && single && bestOf && hiRes, "the albums: " + JSON.stringify(albums.map(a => a.title)));

  const list = async (offset) => {
    const r = await fetch(`${B}/api/album/files?offset=${offset}`, H);
    assert.equal(r.status, 200);
    return (await r.json()).items;
  };
  let items;

  await t.test("listed: booklets first, the album's own folder first, nearer first, names in natural order", async () => {
    items = await list(albumOne.offset);
    assert.deepEqual(items.map(i => [i.kind, i.folder, i.name]), [
      ["pdf", "", "Booklet"],
      ["image", "", "cover"],
      ["image", "Scans", "page 2"],
      ["image", "Scans", "page 10"],
      ["image", "Scans", "tray"],
      ["image", "Scans/Inner", "deep"],
    ]);
    assert.equal(items[0].pages, 1);
    assert.match(items[0].id, /^[0-9a-f]{16}$/);
    assert.equal(items.find(i => i.name === "tray").show, "jpeg", "a TIFF through the server's JPEG");
    assert.equal(items.find(i => i.name === "deep").show, "file");
    assert.ok(items.every(i => typeof i.bytes === "number" && i.bytes > 0));
    assert.ok(!JSON.stringify(items).includes(lib.music), "no path on disk is sent");
  });

  await t.test("a set: the box's covers above its discs and each disc's scans; a loose single: none of the albums beside it", async () => {
    assert.deepEqual((await list(bestOf.offset)).map(i => [i.folder, i.name]), [["Box Covers", "front"], ["CD2/Scans", "cd2"]]);
    assert.deepEqual(await list(single.offset), [], "Album One's files aren't the single's");
    assert.deepEqual(await list(hiRes.offset), []);
    assert.deepEqual(await list(999999), []);
  });

  const ask = (what, offset, id, h = H) => fetch(`${B}/api/album/${what}?offset=${offset}&id=${encodeURIComponent(id)}`, h);
  const byName = (n) => items.find(i => i.name === n);

  await t.test("tiles: a small picture as it is; a large one, and a TIFF, a JPEG 480 at most", async () => {
    const small = await ask("file/thumb", albumOne.offset, byName("page 2").id);
    assert.equal(small.status, 200);
    assert.equal(small.headers.get("content-type"), "image/png", "small and shown as it is");
    const large = await ask("file/thumb", albumOne.offset, byName("deep").id);
    assert.equal(large.headers.get("content-type"), "image/jpeg");
    assert.equal(size(Buffer.from(await large.arrayBuffer())), "480,240");
    const tiff = await ask("file/thumb", albumOne.offset, byName("tray").id);
    assert.equal(tiff.headers.get("content-type"), "image/jpeg");
    assert.equal(size(Buffer.from(await tiff.arrayBuffer())), "480,480");
    assert.equal(fs.readdirSync(path.join(lib.data, "album-thumbs")).length, 2, "the two made are kept");
    assert.equal((await ask("file/thumb", albumOne.offset, items[0].id)).status, 404, "a booklet has no tile");
  });

  await t.test("a view: a JPEG 3200 at most, never bigger than the picture", async () => {
    const tiff = await ask("file/view", albumOne.offset, byName("tray").id);
    assert.equal(tiff.headers.get("content-type"), "image/jpeg");
    assert.equal(size(Buffer.from(await tiff.arrayBuffer())), "900,900");
  });

  await t.test("the file itself: its type, nosniff and a sandbox, a Range honoured", async () => {
    const r = await ask("file", albumOne.offset, items[0].id);
    assert.equal(r.status, 200);
    assert.equal(r.headers.get("content-type"), "application/pdf");
    assert.equal(r.headers.get("x-content-type-options"), "nosniff");
    assert.match(r.headers.get("content-security-policy"), /sandbox/);
    const part = await fetch(`${B}/api/album/file?offset=${albumOne.offset}&id=${items[0].id}`, { headers: { ...H.headers, Range: "bytes=0-3" } });
    assert.equal(part.status, 206);
    assert.equal(Buffer.from(await part.arrayBuffer()).toString(), "%PDF");
  });

  await t.test("nothing else: an id made up, a path, another album's file, not signed in", async () => {
    assert.equal((await ask("file", albumOne.offset, "0123456789abcdef")).status, 404);
    assert.equal((await ask("file", albumOne.offset, "../../etc/passwd")).status, 404);
    assert.equal((await ask("file", hiRes.offset, items[0].id)).status, 404, "Album One's booklet asked for as Hi Res's");
    assert.equal((await ask("file", albumOne.offset, items[0].id, {})).status, 401);
    assert.equal((await fetch(`${B}/api/album/files?offset=${albumOne.offset}`)).status, 401);
  });

  await t.test("the book button lists Extra's PDFs, by the same id", async () => {
    const booklets = (await (await fetch(`${B}/api/album/booklets?offset=${albumOne.offset}`, H)).json()).booklets;
    assert.deepEqual(booklets.map(b => [b.id, b.name, b.pages]), [[items[0].id, "Booklet", 1]]);
  });
});
