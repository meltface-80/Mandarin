"use strict";
/*
 * Every album grid's albums as cards, in the style of Home's icons (bug list item 672; Home's, item 666): each album on
 * the raised ground in a hairline frame, rounded, its cover inset with Home's smaller corners, a hairline across under it
 * and its title and artist under that, the room for a two-line title kept so a row's cards end together. The Library's
 * and every wall's, the Search's, an artist's, Similar albums and the Qobuz and Tidal browsers' alike.
 */
const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const path = require("path");

const DIR = path.join(__dirname, "..", "android/app/src/main/java/com/musicd/server/android");
const read = f => fs.readFileSync(path.join(DIR, f), "utf8");
const body = (src, head) => { const i = src.indexOf(head); assert.ok(i >= 0, head); return src.slice(i, src.indexOf("\n}\n", i)); };

test("the card: raised, framed, rounded, its cover inset, a hairline, the words under it", () => {
  const card = body(read("AlbumTile.kt"), "internal fun AlbumCard(");
  assert.match(card, /background\(paletteColor\(Palette\.BG_ELEV\)\)\.border\(1\.dp, paletteColor\(Palette\.BORDER\), card\)/);
  assert.match(card, /Box\(Modifier\.fillMaxWidth\(\)\.padding\(8\.dp\)\) \{ art\(\) \}/);
  assert.match(card, /HorizontalDivider\(color = paletteColor\(Palette\.BORDER\)\)/);
  assert.match(read("AlbumTile.kt"), /internal const val CARD_COVER_CORNER = 6/, "Home's covers' corners");
});

test("every grid's album tile is a card, its cover with the card's corners and its words' room kept", () => {
  for (const [file, head] of [["AlbumTile.kt", "internal fun AlbumTile("], ["SearchRows.kt", "internal fun ServiceAlbumTile("], ["ArtistFoot.kt", "private fun SimilarAlbumTile("]]) {
    const tile = body(read(file), head);
    assert.match(tile, /AlbumCard\(Modifier\.parity\(/, file + ": a card, its key on it");
    assert.match(tile, /CARD_COVER_CORNER/, file + ": the inset cover's corners");
    assert.match(tile, /WordsRoom\(/, file + ": the room for a two-line title kept");
    assert.doesNotMatch(tile, /^ {4}Column\(Modifier\.parity/m, file + ": not the bare column it was");
  }
});
