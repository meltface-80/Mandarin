"use strict";
/*
 * The native Home's rows of tiles keep one height (item 536). A row is as tall as its tallest tile on screen, and a tile's
 * words run from two lines (a one-line title, the artist) to four (a two-line title, the artist, "2 versions"): scrolled
 * sideways onto a four-line tile, a row grew and pushed every row under it down, and back again. Every album card
 * keeps room for its words (an unseen, unspoken copy behind its own: three lines since item 679, the title, the artist and the year), and the
 * rows, and the strip of Random Album and today's album, are one gap apart, closer than the 50 they were. Home's rows are
 * icons since item 657, and today's album a card of an icon's size since item 677.
 */
const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const path = require("path");

const DIR = path.join(__dirname, "..", "android/app/src/main/java/com/musicd/server/android");
const read = f => fs.readFileSync(path.join(DIR, f), "utf8");

test("an album card keeps room for its three lines of words, unseen and unspoken (item 679)", () => {
  const tile = read("AlbumTile.kt");
  assert.doesNotMatch(tile, /fourLines/, "one room for every card: Home has no album tile since item 677");
  assert.match(tile, /WordsRoom\(title, titleLine, artist, artistLine\)/);
  const room = tile.match(/internal fun WordsRoom\([^)]*\)[^{]*\{([\s\S]*?)\n\}/);
  assert.ok(room, "WordsRoom, the room kept");
  assert.match(room[1], /alpha\(0f\)/, "unseen");
  assert.match(room[1], /clearAndSetSemantics/, "unspoken");
  assert.doesNotMatch(room[1], /parity\(/, "never taken for a tile's own words");
  assert.equal((room[1].match(/Text\(/g) || []).length, 3, "the title, the artist, the year");
  assert.equal((room[1].match(/maxLines = 1\b/g) || []).length, 3, "a line each");
});

test("Home holds no album tile: today's album is a card a Home icon's size (item 677)", () => {
  const home = read("HomeScreen.kt");
  assert.doesNotMatch(home, /\bAlbumTile\(/, "Home's rows are icons (item 657); today's album its own card");
  assert.match(read("HomeToday.kt"), /private fun TodayCard\(/);
});

test("Home's rows of icons and its strip are one gap apart", () => {
  const home = read("HomeScreen.kt");
  const gap = home.match(/private val ROW_GAP = (\d+)\.dp/);
  assert.ok(gap, "ROW_GAP in HomeScreen.kt");
  assert.ok(Number(gap[1]) <= 24, "a gap of " + gap[1] + " under a row");
  const spacers = [...home.matchAll(/Spacer\(Modifier\.height\(([^)]*)\)\)/g)].map(m => m[1]);
  assert.equal(spacers.length, 2, "the strip's and each row of icons'");
  assert.deepEqual(spacers.filter(s => s !== "ROW_GAP"), [], "each the one gap");
});
