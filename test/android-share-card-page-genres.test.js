"use strict";
/*
 * The share card of a Qobuz or Tidal album carries its genres (item 678). The server names an album's genres only for
 * its own albums, so a streamed one's card had none, though its page shows them: the album page hands the card its
 * genres, which the card takes where the server names none, while UI Settings' switch is on (core CardFields.orGenres).
 * Now playing has no page to hand them: its card finds its album's page as a tap on the album's name does (item 680).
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
  assert.match(sheet, /genres: List<String> = emptyList\(\),\s+findGenres: \(suspend \(\) -> List<String>\)\? = null, onClose/, "ShareSheet takes the page's genres, or where to find them");
  assert.match(sheet, /val first = withPage\(/, "the quick answer");
  assert.match(sheet, /full\.await\(\)\?\.orRelease\(release\)\?\.let \{ withPage\(it\) \}/, "the full answer");
  const withPage = sheet.slice(sheet.indexOf("private suspend fun withPage("), sheet.indexOf("private suspend fun paint("));
  assert.match(withPage, /if \(f\.genres\.isNotEmpty\(\) \|\| !f\.genresOn\) return f/, "asked only when the card wants them and the server named none");
  assert.match(withPage, /genres\.ifEmpty \{ found \?: /, "the page's handed first, else found once");
  assert.match(withPage, /f\.orGenres\(page\)/);
});

test("Now playing's card finds its album's page's genres (item 680)", () => {
  assert.match(read("NowPlayingScreen.kt"), /ShareSheet\([\s\S]{0,300}findGenres = \{ nowAlbumGenres\(client, zoneId, it\.album, it\.artist\) \}\)/);
  const hand = read("ShellHand.kt");
  const fn = hand.slice(hand.indexOf("internal suspend fun nowAlbumGenres("), hand.indexOf("internal suspend fun findNowAlbum("));
  assert.match(fn, /findNowAlbum\(client, zone, album, artist\) \?: return emptyList\(\)/, "its album as a tap on its name finds it");
  assert.match(fn, /LibraryClient\(c\)\.album\(offset\)\.genres/, "the page's genres");
});
