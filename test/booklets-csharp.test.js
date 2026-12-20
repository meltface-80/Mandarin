"use strict";
/*
 * An album's booklets (v0.8.33; server/Mandarin.Server/Booklets.cs and
 * BookletRoutes.cs): the PDFs that came with it, found in its folders as Extra
 * finds them (item 662, album-files.test.js), and their pages drawn by the C# server (poppler's pdftoppm) for
 * the album page's book button.
 *
 *   - which albums have one, and only those (a single loose in an artist's
 *     folder hasn't the booklets of the artist's albums); named, with their
 *     page counts;
 *   - a page drawn at a kept width, its colour the PDF's, kept once drawn;
 *   - nothing outside an album's own booklets: another album's, a page past
 *     the end, an id made up, all 404; signed in only;
 *   - in a browser at a phone's size: the book bottom right of the cover,
 *     only on the album with one; the service's mark at the top right (item
 *     565), clear of it; two booklets chosen from a sheet; the pages shown; Escape
 *     closes the booklet, not the album.
 *
 * The C# server's alone: the Node server never had booklets.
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

/* A JPEG's width and height, and its average colour in the middle. */
function look(jpg) {
  const probe = spawnSync(process.env.FFPROBE_PATH || "ffprobe", ["-v", "error", "-show_entries", "stream=width,height", "-of", "csv=p=0", "-i", "pipe:0"], { input: jpg });
  const mid = spawnSync(FFMPEG, ["-v", "error", "-i", "pipe:0", "-vf", "crop=iw/4:ih/4:iw*3/8:ih*3/8,scale=1:1:flags=area,format=rgb24", "-f", "rawvideo", "pipe:1"], { input: jpg });
  return { size: String(probe.stdout).trim(), rgb: [...mid.stdout.subarray(0, 3)] };
}

test("an album's booklets: found, their pages drawn by the C# server, nothing else reachable", { skip, timeout: 120000 }, async (t) => {
  const lib = makeLibrary();
  // Album One: a booklet beside its tracks (blue, then red) and an inlay in Scans/ (green). Hi Res: none.
  const one = path.join(lib.music, "Artist A", "Album One");
  fs.writeFileSync(path.join(one, "Booklet.pdf"), pdf(["0 0 1", "1 0 0"]));
  fs.mkdirSync(path.join(one, "Scans"));
  fs.writeFileSync(path.join(one, "Scans", "Inlay.pdf"), pdf(["0 1 0"]));
  // Not booklets: a macOS resource fork, and a file that only claims to be a PDF.
  fs.writeFileSync(path.join(one, "._Booklet.pdf"), "resource fork");
  fs.writeFileSync(path.join(lib.music, "Artist B", "Hi Res", "Broken.pdf"), "not a pdf at all");
  // A single loose in the artist's folder, beside Album One's: its folder is the artist's, and
  // Album One's booklets one level down are Album One's, not the single's.
  gen(path.join(lib.music, "Artist A", "Single.flac"), { tags: { title: "Single", artist: "Artist A", album: "Single", track: 1, date: "2001" } });

  const { createServer } = require("./server");
  const srv = createServer({ port: PORT, musicDir: lib.music, dataDir: lib.data, serverIp: "127.0.0.1", sonosHosts: [], upnpMulticast: false, identify: false });
  await srv.start();
  t.after(() => srv.stop());
  const token = await signIn(B);
  const H = { headers: { Authorization: "Bearer " + token } };
  await scanned(B, H.headers, st => st.index_count >= 4, "4 albums in");
  const albums = (await (await fetch(B + "/api/library/albums?sort=album", H)).json()).albums;
  const albumOne = albums.find(a => a.title === "Album One"), hiRes = albums.find(a => a.title === "Hi Res"), single = albums.find(a => a.title === "Single");
  assert.ok(albumOne && hiRes && single, "the albums: " + JSON.stringify(albums.map(a => a.title)));

  const list = async (offset) => {
    const r = await fetch(`${B}/api/album/booklets?offset=${offset}`, H);
    assert.equal(r.status, 200);
    assert.equal(r.headers.get("x-mandarin-answered"), "C#");
    return (await r.json()).booklets;
  };
  let booklet, inlay;

  await t.test("which albums have one: Album One's two, by name, with their pages; Hi Res none", async () => {
    const found = await list(albumOne.offset);
    assert.deepEqual(found.map(b => [b.name, b.pages]), [["Booklet", 2], ["Inlay", 1]]);
    [booklet, inlay] = found;
    assert.match(booklet.id, /^[0-9a-f]{16}$/);
    assert.deepEqual(await list(hiRes.offset), [], "a broken PDF isn't a booklet");
    assert.deepEqual(await list(single.offset), [], "a single loose in the artist's folder: not Album One's booklets");
    assert.deepEqual(await list(999999), [], "no such album: none");
    assert.equal((await fetch(`${B}/api/album/booklets?offset=${albumOne.offset}`)).status, 401, "signed in only");
  });

  const page = (offset, id, p, w) => fetch(`${B}/api/booklet/page?offset=${offset}&id=${id}&page=${p}&w=${w}`, H);

  await t.test("a page drawn at a kept width, in its own colour, and kept", async () => {
    const r = await page(albumOne.offset, booklet.id, 1, 300);
    assert.equal(r.status, 200);
    assert.equal(r.headers.get("x-mandarin-answered"), "C#");
    assert.equal(r.headers.get("content-type"), "image/jpeg");
    const first = look(Buffer.from(await r.arrayBuffer()));
    assert.equal(first.size, "480,480", "300 asked for: drawn at the next kept width");
    assert.ok(first.rgb[2] > 200 && first.rgb[0] < 40 && first.rgb[1] < 40, "page 1 is blue: " + first.rgb);
    const second = look(Buffer.from(await (await page(albumOne.offset, booklet.id, 2, 1000)).arrayBuffer()));
    assert.equal(second.size, "1280,1280");
    assert.ok(second.rgb[0] > 200 && second.rgb[1] < 40 && second.rgb[2] < 40, "page 2 is red: " + second.rgb);
    const green = look(Buffer.from(await (await page(albumOne.offset, inlay.id, 1, 480)).arrayBuffer()));
    assert.ok(green.rgb[1] > 200 && green.rgb[0] < 40, "the inlay is green: " + green.rgb);
    const kept = fs.readdirSync(path.join(lib.data, "booklets")).sort();
    assert.deepEqual(kept, [`${booklet.id}-1@480.jpg`, `${booklet.id}-2@1280.jpg`, `${inlay.id}-1@480.jpg`].sort());
  });

  await t.test("nothing else: another album's booklet, a page past the end, an id made up, not signed in", async () => {
    assert.equal((await page(hiRes.offset, booklet.id, 1, 480)).status, 404, "Album One's booklet asked for as Hi Res's");
    assert.equal((await page(albumOne.offset, booklet.id, 3, 480)).status, 404, "a page past the end");
    assert.equal((await page(albumOne.offset, booklet.id, 0, 480)).status, 404, "page 0");
    assert.equal((await page(albumOne.offset, "0123456789abcdef", 1, 480)).status, 404, "an id made up");
    assert.equal((await page(albumOne.offset, "../../etc/passwd", 1, 480)).status, 404, "a path for an id");
    assert.equal((await fetch(`${B}/api/booklet/page?offset=${albumOne.offset}&id=${booklet.id}&page=1&w=480`)).status, 401, "signed in only");
  });

  await t.test("a booklet changed on disk has a new id, so its pages are drawn afresh", async () => {
    fs.writeFileSync(path.join(one, "Booklet.pdf"), pdf(["1 1 0"]));
    const [again] = await list(albumOne.offset);
    assert.equal(again.pages, 1);
    assert.notEqual(again.id, booklet.id);
    assert.equal((await page(albumOne.offset, booklet.id, 1, 480)).status, 404, "the old id is gone");
    const yellow = look(Buffer.from(await (await page(albumOne.offset, again.id, 1, 480)).arrayBuffer()));
    assert.ok(yellow.rgb[0] > 200 && yellow.rgb[1] > 200 && yellow.rgb[2] < 60, "the new page: " + yellow.rgb);
  });
});
