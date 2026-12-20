"use strict";
/*
 * The share card of a Qobuz or Tidal album carries its genres (item 678). The server names an album's genres only for
 * its own albums, so a streamed one's card had none, though its page shows them: the album page hands the card its
 * genres, which the card takes where the server names none, while UI Settings' switch is on (core CardFields.orGenres).
 */
const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const path = require("path");

const DIR = path.join(__dirname, "..", "android/app/src/main/java/com/musicd/server/android");
const read = f => fs.readFileSync(path.join(DIR, f), "utf8");

test("the album page hands its genres to the share card", () => {
  assert.match(read("AlbumScreen.kt"), /ShareSheet\([^\n]*genres = it\.genres\)/);
});

test("the card takes them where the server names none, on both answers", () => {
  const sheet = read("ShareSheet.kt");
  assert.match(sheet, /genres: List<String> = emptyList\(\), onClose/, "ShareSheet takes the page's genres");
  assert.match(sheet, /\.orRelease\(release\)\.orGenres\(genres\)/, "the quick answer");
  assert.match(sheet, /\.orRelease\(release\)\?\.orGenres\(genres\)/, "the full answer");
});
