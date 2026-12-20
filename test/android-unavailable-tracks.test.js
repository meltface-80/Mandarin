"use strict";
/*
 * Item 669 in the app: a streamed album's tracks its service doesn't stream here are listed greyed in their places,
 * "Unavailable", nothing to tap; the page says why over the tracks; with none playable Play Now and Queue are off; and a
 * service's tile for an album it doesn't stream is dimmed and says "Unavailable".
 */
const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const path = require("path");

const DIR = path.join(__dirname, "..", "android/app/src/main/java/com/musicd/server/android");
const read = f => fs.readFileSync(path.join(DIR, f), "utf8");

test("the album's list has the unavailable tracks in their places, greyed and not played", () => {
  const t = read("AlbumTracks.kt");
  assert.match(t, /Unavailable\.note\(a\)\?\.let \{ note -> item \{ UnavailableNote\(note\) \} \}/);
  assert.match(t, /for \(r in Unavailable\.rows\(a\)\) when \(r\)/);
  assert.match(t, /is Unavailable\.Gone -> \{[^}]*UnavailableRow\(r\.track, shown\)/);
  const row = t.slice(t.indexOf("private fun UnavailableRow("));
  assert.match(row.slice(0, row.indexOf("\n}\n")), /Text\("Unavailable"/);
  assert.doesNotMatch(row.slice(0, row.indexOf("\n}\n")), /clickable|onPlay/, "nothing to tap");
});

test("with none playable, Play Now and Queue are off", () => {
  const s = read("AlbumScreen.kt");
  assert.match(s, /playAll\(a, "play_now", ""\) \}, enabled = !starting && !Unavailable\.none\(a\)/);
  assert.match(s, /playAll\(a, "queue", "Queued"\) \}, enabled = !starting && !Unavailable\.none\(a\)/);
});

test("a service's tile for an album it doesn't stream is dimmed and says so", () => {
  const r = read("SearchRows.kt");
  assert.match(r, /alpha = if \(a\.streamable\) 1f else 0\.4f/);
  assert.match(r, /if \(!a\.streamable\) Text\("Unavailable"/);
});
