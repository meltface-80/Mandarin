"use strict";
/*
 * An album page's dates in the Android app (item 664): the date under the cover is the original release, whichever
 * version is shown (core albumDate, from /api/album's original_date); the name carries this version's own year in
 * brackets (core albumTitle); a box set's disc page shows the disc's name alone.
 */
const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const path = require("path");

const DIR = path.join(__dirname, "..", "android");
const read = f => fs.readFileSync(path.join(DIR, f), "utf8");

test("the head: the original's date under the cover, the version's year after the name", () => {
  const phone = read("app/src/main/java/com/musicd/server/android/AlbumPhone.kt");
  assert.match(phone, /Text\(albumTitle\(a\), Modifier\.parity\("album\.title"\)/);
  assert.match(phone, /val date = albumDate\(extras, a\)/);
  const core = read("core/src/main/kotlin/com/musicd/server/client/AlbumExtras.kt");
  assert.match(core, /ReleaseDate\.format\(album\.originalDate, locale\)\.ifEmpty \{ extras\?\.date\(locale\)\.orEmpty\(\) \}/, "the original's first, the write-ups' only where the server doesn't say");
  const lib = read("core/src/main/kotlin/com/musicd/server/client/Library.kt");
  assert.match(lib, /originalDate = a\.str\("original_date"\)/);
  assert.match(lib, /versionYear = a\.optInt\("version_year", 0\)/);
  assert.match(read("app/src/main/java/com/musicd/server/android/AlbumDiscs.kt"), /baseTitle = null,[^\n]*versionYear = null\)/, "a disc's page: its name alone");
});
