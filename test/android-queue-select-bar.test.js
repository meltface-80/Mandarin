"use strict";
/*
 * The queue's select bar stays in sight while tracks are picked (item 722): scrolled down to pick more, its count, ⋯
 * and Done went up out of sight with the list. While picking, the summary line is the list's sticky header, on the
 * screen's own ground so the queue goes under it, just under the tabs; not picking, it scrolls with the list as before.
 * The app isn't run here: this holds the source to it, so a change that undoes it fails.
 */
const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const path = require("path");

const src = fs.readFileSync(path.join(__dirname, "..", "android/app/src/main/java/com/musicd/server/android/QueueScreen.kt"), "utf8");

test("picking, the summary line with ⋯ and Done is the queue's sticky header; not picking, an item that scrolls", () => {
  assert.match(src, /if \(picks != null\) stickyHeader \{ summaryLine\(\) \} else item \{ summaryLine\(\) \}/);
});

test("the summary line is on the screen's ground, so the queue goes under it unseen", () => {
  const at = src.indexOf("val summaryLine");
  assert.ok(at >= 0, "the summary line, one composable for both");
  const line = src.slice(at, src.indexOf("\n", src.indexOf("Row(", at)));
  assert.match(line, /Row\(Modifier\.fillMaxWidth\(\)\.background\(MaterialTheme\.colorScheme\.background\)/);
  for (const k of ["queue.select-menu", "queue.done"]) assert.ok(src.slice(at, src.indexOf("LazyColumn(", at)).includes(`parity("${k}"`), k + " in it");
});
