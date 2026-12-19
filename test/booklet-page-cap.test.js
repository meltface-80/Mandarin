"use strict";
/*
 * A booklet's pages, at most five hundred (bug list item 645, server/Mandarin.Server/Booklets.cs): the album page
 * makes a picture for each page poppler's pdfinfo counts (public/app/page-state.js), so a PDF that says it has a
 * hundred thousand would have the page make a hundred thousand. Its first five hundred are offered, and no page past
 * them. Poppler is stood in for here (PDFTOPPM_PATH, and pdfinfo beside it), so the count is whatever this test says.
 */
const ports = require("./ports");
const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { makeLibrary, haveFfmpeg } = require("./fixtures");
const { signIn } = require("./auth-helper");
const { scanned } = require("./scanned");

const skip = require("./server").built() || (!haveFfmpeg() && "ffmpeg is not installed");
const PORT = ports.port(), B = "http://127.0.0.1:" + PORT;

test("a booklet that says it has 100,000 pages offers its first 500, and no page past them", { skip, timeout: 120000 }, async (t) => {
  const lib = makeLibrary();
  fs.writeFileSync(path.join(lib.music, "Artist A", "Album One", "Catalogue.pdf"), "%PDF-1.4 stood in for");
  // Poppler's two programs, stood in for: each answers -v, and pdfinfo counts 100,000 pages in any PDF.
  const bin = fs.mkdtempSync(path.join(os.tmpdir(), "poppler-"));
  fs.writeFileSync(path.join(bin, "pdftoppm"), "#!/bin/sh\nexit 0\n", { mode: 0o755 });
  fs.writeFileSync(path.join(bin, "pdfinfo"), "#!/bin/sh\n[ \"$1\" = -v ] && exit 0\nprintf 'Title: x\\nPages:          100000\\n'\n", { mode: 0o755 });
  t.after(() => fs.rmSync(bin, { recursive: true, force: true }));

  const { start } = require("./server");
  const srv = await start({ port: PORT, musicDir: lib.music, dataDir: lib.data, env: { PDFTOPPM_PATH: path.join(bin, "pdftoppm") } });
  t.after(() => srv.stop());
  const token = await signIn(B);
  const H = { headers: { Authorization: "Bearer " + token } };
  await scanned(B, H.headers, st => st.index_count >= 3, "the albums in");
  const albums = (await (await fetch(B + "/api/library/albums?sort=album", H)).json()).albums;
  const one = albums.find(a => a.title === "Album One");
  assert.ok(one, "Album One: " + JSON.stringify(albums.map(a => a.title)));

  const found = (await (await fetch(`${B}/api/album/booklets?offset=${one.offset}`, H)).json()).booklets;
  assert.deepEqual(found.map(b => [b.name, b.pages]), [["Catalogue", 500]]);
  const page = await fetch(`${B}/api/booklet/page?offset=${one.offset}&id=${found[0].id}&page=501&w=480`, H);
  assert.equal(page.status, 404, "no page past the five hundred");
});
