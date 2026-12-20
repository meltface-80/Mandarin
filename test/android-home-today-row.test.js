"use strict";
/*
 * Home's row under the greeting (item 677): Album of the day is the size of a Home icon, and Random Album and the Audio
 * Time Machine's small tiles share the place beside it, two to a row in three rows, filling an icon's size. The row is
 * laid out as Home's icons are, its places as wide as theirs.
 */
const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const path = require("path");

const DIR = path.join(__dirname, "..", "android/app/src/main/java/com/musicd/server/android");
const read = f => fs.readFileSync(path.join(DIR, f), "utf8");
const body = (src, name) => {
  const at = src.indexOf("fun " + name + "(");
  assert.ok(at >= 0, name);
  const open = src.indexOf("{\n", src.indexOf(")", at));
  let depth = 0;
  for (let i = open; i < src.length; i++) {
    if (src[i] === "{") depth++;
    if (src[i] === "}" && --depth === 0) return src.slice(open, i + 1);
  }
  throw new Error(name + " unclosed");
};

test("the small tiles are two to a row in three rows", () => {
  const tm = read("HomeTimeMachine.kt");
  assert.match(tm, /private const val TM_COLS = 2\b/);
  assert.match(tm, /private const val TM_ROWS = 3\b/);
  const grid = body(tm, "TimeMachineGrid");
  assert.match(grid, /for \(r in 0 until TM_ROWS\)/);
  assert.match(grid, /weight\(1f\)/, "each row a third of the place");
  assert.doesNotMatch(tm, /fun TimeMachineStrip\(/, "the strip of six is gone");
});

test("the row under the greeting is laid out as the icons are", () => {
  const today = read("HomeToday.kt");
  const row = body(today, "TodayRow");
  assert.match(row, /HomeTileRoom\(prefs\)/, "an icon's room under the small tiles");
  assert.match(row, /TimeMachineGrid\([^)]*Modifier\.matchParentSize\(\)\)/, "the small tiles fill exactly that room");
  assert.match(row, /TodayCard\(/, "Album of the day beside them");
  assert.match(row, /Spacer\(Modifier\.weight\(1f\)\)/, "places left over stay empty, so each is an icon's width");
  assert.match(read("HomeScreen.kt"), /TodayRow\(cols,/, "Home's own column count");
});

test("the room is an icon's: a square inset 10, a hairline, a line of its name, unseen and unspoken", () => {
  const room = body(read("HomeToday.kt"), "HomeTileRoom");
  assert.match(room, /alpha\(0f\)/);
  assert.match(room, /clearAndSetSemantics/);
  assert.match(room, /padding\(10\.dp\)/);
  assert.match(room, /aspectRatio\(1f\)/);
  assert.match(room, /HorizontalDivider\(\)/);
  assert.match(room, /17 \* prefs\.text/, "the line HomeIconView's name takes");
  assert.match(read("HomeIcons.kt"), /lineHeight = \(17 \* prefs\.text\)\.sp/, "HomeIconView's name, 17 high");
});

test("Album of the day is a card as an icon is: its cover, a hairline, its title in a line", () => {
  const card = body(read("HomeToday.kt"), "TodayCard");
  assert.match(card, /parity\("home\.album"/);
  assert.match(card, /RoundedCornerShape\(12\.dp\)/);
  assert.match(card, /HorizontalDivider\(/);
  assert.match(card, /maxLines = 1/);
  assert.match(card, /★ Today/);
});
