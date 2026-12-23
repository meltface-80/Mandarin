"use strict";
/*
 * Smart Picks (item 685): a pick added shows ✓ Added, then Open there and then, without leaving the screen. The
 * picks are read again after the add until the library has it (core's Pick.opened, PicksOpenTest.kt).
 */
const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const path = require("path");

const APP = path.join(__dirname, "..", "android/app/src/main/java/com/musicd/server/android");

test("an added pick turns to Open on the Smart Picks screen once the library has it (item 685)", () => {
  const s = fs.readFileSync(path.join(APP, "PicksScreen.kt"), "utf8");
  // The card says when its add went through…
  assert.match(s, /if \(ok\) \{ adding = 2; onSaid\([^\n]*\); onAdded\(p\) \}/);
  assert.match(s, /onAdded = ::added/);
  // …and the screen reads the picks again, a moment after, until that one is in the library, then shows it so.
  const added = s.slice(s.indexOf("fun added(p: Pick)"), s.indexOf("Box(Modifier.fillMaxSize()"));
  assert.match(added, /delay\(if \(n == 0\) 1200L else 2000L\)/, "✓ Added shown a moment first");
  assert.match(added, /smartPicks\(\)\.picks/);
  assert.match(added, /Pick\.opened\(picks, fresh, p\)\?\.let \{ picks = it; return@launch \}/);
});
