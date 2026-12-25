"use strict";
/*
 * Spotify's album wears its mark (items 586, 688), as Qobuz's and Tidal's do (item 565): in the Android app, on its
 * tiles and pages and on the share card, from the one glyph (CoverMarks.kt's serviceGlyph, res/drawable/src_spotify.xml,
 * which ShareCardPainter.kt paints too). The page that drew it as well is gone (item 652). A service Mandarin hasn't
 * got wears none.
 */
const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const path = require("path");

const ROOT = path.join(__dirname, "..");
const read = (f) => fs.readFileSync(path.join(ROOT, f), "utf8");
const APP = "android/app/src/main/java/com/musicd/server/android/";

test("a Spotify album wears its mark in the app: its tiles and pages, and the share card (items 586, 688)", () => {
  const glyph = read("android/app/src/main/res/drawable/src_spotify.xml");
  const lines = [...glyph.matchAll(/android:pathData="([^"]+)"/g)];
  assert.equal(lines.length, 3, "its three curved lines");

  assert.match(read("android/core/src/main/kotlin/com/musicd/server/client/CoverMark.kt"),
    /fun of\(source: String\?\): String\? = source\?\.takeIf \{ it == "qobuz" \|\| it == "tidal" \|\| it == "spotify" \}/,
    "Spotify is a service with a mark; any other source has none");
  assert.match(read(APP + "CoverMarks.kt"), /"spotify" -> R\.drawable\.src_spotify; else -> null/, "the app's tiles and pages");
  assert.match(read(APP + "ShareCardPainter.kt"), /val icon = serviceGlyph\(source\) \?: return/, "the share card paints the same glyph");
});
