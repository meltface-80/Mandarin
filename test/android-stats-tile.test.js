"use strict";
/*
 * Stats (item 681): one of Home's rows, the last, its icon the last four albums played (Recently played's, so they
 * change), a chart's symbol until one is; tapped, the stats screen over Home, which reads /api/stats for This year or
 * All time and opens an album's page from its most listened.
 */
const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const path = require("path");

const APP = path.join(__dirname, "..", "android/app/src/main/java/com/musicd/server/android");
const CORE = path.join(__dirname, "..", "android/core/src/main/kotlin/com/musicd/server/client");
const read = (dir, f) => fs.readFileSync(path.join(dir, f), "utf8");

test("Stats is Home's last row, its icon the four albums played last", () => {
  assert.match(read(CORE, "HomeRowsSettings.kt"), /"tidal" to "Tidal", "spotify" to "Spotify", "stats" to "Stats"\)/);
  const icons = read(APP, "HomeIcons.kt");
  assert.match(icons, /"stats" -> \{\s*val played = HomeIcons\.covers\(HomeKept\.rows\["history"\]\?\.albums\.orEmpty\(\)\.map \{ it\.imageKey \}\)/);
  assert.match(icons, /if \(played\.isEmpty\(\)\) R\.drawable\.hm_stats else null, taps\.onStats\)/);
  assert.match(read(APP, "HomeScreen.kt"), /HomeIconTaps\([^)]*onHistory, onStats\)/);
  // The year in music made on 24 December waiting (item 683): the tile bears its title and opens it; else Stats.
  assert.match(read(APP, "NativeShell.kt"), /onStats = \{ HomeKept\.readyReport\?\.let \{ nav\.navigate\(ShellRoute\.report\(it\)\) \} \?: nav\.navigate\(ShellRoute\.stats\(args\.second\)\) \}/);
  assert.match(icons, /HomeIcon\(row\.id, HomeKept\.readyTitle \?: name, played,/);
  const rows = read(APP, "HomeRows.kt");
  assert.match(rows, /if \(layout\.none \{ it\.id == "stats" && on\(it\) \}\) return/, "read only while the Stats tile is on");
  assert.match(rows, /readyTitle = YearReports\.tileWords\(l\)/);
});

test("the screen reads this year's or all time's stats, and opens an album", () => {
  assert.match(read(CORE, "LibraryClient.kt"), /fun stats\(period: String\): Stats = Stats\.parse\(get\(ListenStats\.path\(period\)\)\)/);
  const s = read(APP, "StatsScreen.kt");
  assert.match(s, /LaunchedEffect\(period, asks\)/);
  assert.match(s, /\.stats\(period\)/);
  assert.match(s, /\.clickable\(enabled = first\.offset != null\) \{ first\.offset\?\.let\(onAlbum\) \}/);
  assert.match(read(APP, "ShellRoutes.kt"), /StatsScreen\(zone, client,[\s\S]{0,120}onAlbum = \{ offset -> nav\.navigate\(ShellRoute\.album\(offset, zone, ""\)\) \}/);
});
