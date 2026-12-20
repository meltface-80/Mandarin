"use strict";
/*
 * Every album grid's cards are one height (item 679): the title, the artist and the year, each in one line cut with
 * "…", never a second; no count of an album's versions. The library's and every wall's (AlbumTile), Similar albums on an
 * artist's page (ArtistFoot) and the Qobuz and Tidal albums of Search and the services' browsers (SearchRows) alike.
 */
const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const path = require("path");

const DIR = path.join(__dirname, "..", "android/app/src/main/java/com/musicd/server/android");
const read = f => fs.readFileSync(path.join(DIR, f), "utf8");
const body = (src, head) => { const i = src.indexOf(head); assert.ok(i >= 0, head); return src.slice(i, src.indexOf("\n}\n", i)); };
const CARDS = [
  ["AlbumTile.kt", "internal fun AlbumTile(", "library.album-year"],
  ["ArtistFoot.kt", "private fun SimilarAlbumTile(", "artist.similar-album-year"],
  ["SearchRows.kt", "internal fun ServiceAlbumTile(", "search.service-album-year"],
];

test("each line of a card's words is one line, cut with …", () => {
  for (const [file, head] of CARDS) {
    const tile = body(read(file), head);
    // From each of the words' own parity marks to its line count.
    const texts = [...tile.matchAll(/parity\("[a-z.-]*-(?:title|artist|year)\b[^"]*"\)[^\n]*\n?[^\n]*?maxLines = (\d+)([^\n]*)/g)];
    assert.equal(texts.length, 3, file + ": the title, the artist and the year");
    for (const m of texts) {
      assert.equal(m[1], "1", file + ": " + m[0].slice(0, 80));
      assert.match(m[2], /overflow = TextOverflow\.Ellipsis/, file + ": cut with …");
    }
  }
});

test("the year is each card's third line", () => {
  for (const [file, head, name] of CARDS) assert.match(body(read(file), head), new RegExp('parity\\("' + name.replace(/\./g, "\\.")), file);
  assert.match(read("AlbumTile.kt"), /internal fun cardYear\(year: Int\?\): String\? = year\?\.takeIf \{ it > 0 \}\?\.toString\(\)/);
});

test("no card says how many versions its album has", () => {
  for (const [file] of CARDS) assert.doesNotMatch(read(file), /album-versions|AlbumVersion\.mark/, file);
  const spec = fs.readFileSync(path.join(__dirname, "..", "docs/specs/screens.json"), "utf8");
  assert.doesNotMatch(spec, /"album-versions"/);
});
