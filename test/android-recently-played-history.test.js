"use strict";
/*
 * History in Recently played (item 671): the side menu's History went with the side menu (item 670), so Home's Recently
 * played icon opens Listening History (its search, its sort, ✕ on each) headed Recently played, in place of a grid of
 * its albums. The icon itself is as it was: the four albums played last.
 */
const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const path = require("path");

const DIR = path.join(__dirname, "..", "android/app/src/main/java/com/musicd/server/android");
const read = f => fs.readFileSync(path.join(DIR, f), "utf8");

test("Recently played's icon opens Listening History, not a grid of its albums", () => {
  assert.match(read("HomeIcons.kt"), /"history" -> taps\.onHistory/);
  assert.match(read("HomeScreen.kt"), /HomeIconTaps\([^)]*onHistory[,)]/);
  assert.match(read("NativeShell.kt"), /onHistory = \{ nav\.navigate\(ShellRoute\.history\(args\.second\)\) \}/);
});

test("the screen headed Recently played, its search and sort as they were", () => {
  const h = read("HistoryScreen.kt");
  assert.match(h, /WallHead\("Recently played", prefs\.copy\(layout = "list"\), null\)/);
  assert.match(h, /HistoryKept/, "the search and sort kept");
});

test("the icon still shows the albums played last", () => {
  assert.match(read("HomeRows.kt"), /hidingRow\("history", lib\) \{ it\.history\(30\)\.albums \}/);
});
