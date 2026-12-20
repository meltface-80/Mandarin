"use strict";
/*
 * Settings opens as it was last seen (bug list item 122, the side menu's until item 670 made it and Settings one
 * screen). The menu opened as the page's markup had it, then changed as the server answered, the rescan line coming
 * in a moment after it slid in (the owner's screenshots and log, 21 October 11:58). Now the server's status is kept
 * (core Menu.keep, on the phone), Settings opens with the Rescan line it was last seen with, and only a change at the
 * server changes it; its foot likewise with the version last read.
 */
const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const path = require("path");

const APP = path.join(__dirname, "..", "android/app/src/main/java/com/musicd/server/android");
const grid = fs.readFileSync(path.join(APP, "SettingsGrid.kt"), "utf8");

test("Settings opens with the rescan line it was last seen with", () => {
  assert.match(grid, /val kept = remember \{ Store\.menuKept\(context\) \}/);
  assert.match(grid, /var sub by remember \{ mutableStateOf\(Menu\.rescanSub\(Menu\.keptStatus\(kept\), System\.currentTimeMillis\(\)\)\) \}/);
});

test("the server's answer changes it, and is kept for the next opening; none leaves it as seen", () => {
  assert.match(grid, /if \(status != null\) \{ sub = Menu\.rescanSub\(status, System\.currentTimeMillis\(\)\); Store\.setMenuKept\(context, Menu\.keep\(status\)\) \}/);
});

test("Settings' foot opens with the version last read", () => {
  assert.match(grid, /var version by rememberSaveable \{ mutableStateOf\(lastVersion\) \}/);
  assert.match(grid, /update\?\.let \{ version = it; lastVersion = it \}/);
});
