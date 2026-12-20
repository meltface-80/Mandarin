"use strict";
/*
 * An album page's tabs (item 665): the row takes the page's whole width, so Tracks, Discs, Credits, About and Extra
 * show whole on a phone held upright; it scrolls sideways only when they can't fit (Versions too on a narrow phone).
 */
const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const path = require("path");

const phone = fs.readFileSync(path.join(__dirname, "..", "android/app/src/main/java/com/musicd/server/android/AlbumPhone.kt"), "utf8");

test("the tabs' row: the page's width, no inset either side", () => {
  const row = phone.slice(phone.indexOf("internal fun AlbumTabRow("), phone.indexOf("ALBUM_TABS.forEachIndexed", phone.indexOf("internal fun AlbumTabRow(")));
  assert.match(row, /Row\(Modifier\.fillMaxWidth\(\)\.horizontalScroll\(scroll\), horizontalArrangement = Arrangement\.spacedBy\(16\.dp, Alignment\.CenterHorizontally\)\)/);
  assert.doesNotMatch(row, /padding\(horizontal/, "no inset narrowing the row");
});
