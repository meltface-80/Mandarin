"use strict";
/*
 * An artist's page follows the library (item 357). The app keeps an artist's page a quarter of an hour, so one opened
 * again is drawn at once (item 140); an album deleted from the music folders stayed on it that long, and opening it said
 * it was no longer in the library. When the library's mark moves, the app marks its kept pages stale (TimedCache.stale,
 * tested in the core's own tests) and an open artist page reads its albums again in place.
 */
const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const path = require("path");

const ROOT = path.join(__dirname, "..");
const read = (p) => fs.readFileSync(path.join(ROOT, p), "utf8");

test("the app: a library change marks the kept pages stale, and an open artist page reads its albums again", () => {
  const live = read("android/app/src/main/java/com/musicd/server/android/LibraryLive.kt");
  assert.match(live.slice(live.indexOf("fun moved()")), /^fun moved\(\) \{\s+LibraryWall\.fallBehind\(\)\s+ArtistPages\.kept\.stale\(\)\s+moves\+\+/);
  const screen = read("android/app/src/main/java/com/musicd/server/android/ArtistScreen.kt");
  const eff = screen.slice(screen.indexOf("LaunchedEffect(asked, LibraryLive.moves)"));
  assert.match(eff, /^LaunchedEffect\(asked, LibraryLive\.moves\) \{\s+if \(LibraryLive\.moves == movesSeen\) return@LaunchedEffect/);
  assert.match(eff.slice(0, 900), /lib\.artistAlbums\(asked\)[\s\S]*albums = got/);
});
