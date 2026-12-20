"use strict";
/*
 * The service's mark on a cover (item 565) is one set of numbers: the Android app's core CoverMark (the app's screens
 * and its share card). A tile's: a 22 chip 6 in from a 120 cover's corner, a 13 glyph, 6 round; a page's: 28,
 * 8, 16 and 8 of a 275 sleeve. Each is read from its source here and held to them.
 */
const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const path = require("path");

const ROOT = path.join(__dirname, "..");
const read = (f) => fs.readFileSync(path.join(ROOT, f), "utf8");
const WANT = { tile: { chip: 22 / 120, inset: 6 / 120, glyph: 13 / 120, round: 6 / 120 }, page: { chip: 28 / 275, inset: 8 / 275, glyph: 16 / 275, round: 8 / 275 } };
const near = (got, want, what) => assert.ok(Math.abs(got - want) < 0.0002, `${what}: ${got}, not ${want.toFixed(5)}`);

test("the mark's proportions are the same on the app's covers and its share card (item 565)", () => {
  // Android's core CoverMark: const val CHIP = 22f / 120 …
  const kt = read("android/core/src/main/kotlin/com/musicd/server/client/CoverMark.kt");
  const k = (name) => { const m = new RegExp(`const val ${name} = (\\d+)f / (\\d+)`).exec(kt); assert.ok(m, `CoverMark.${name} in the app`); return Number(m[1]) / Number(m[2]); };
  for (const [kind, pre] of [["tile", ""], ["page", "PAGE_"]]) for (const f of ["chip", "inset", "glyph", "round"]) near(k(pre + f.toUpperCase()), WANT[kind][f], `the app's ${kind} ${f}`);

  // An album tile's own chip (the app's TileMark): the tile's proportion on its ~120 cover.
  assert.match(read("android/app/src/main/java/com/musicd/server/android/CoverMarks.kt"), /TileMark[\s\S]*padding\(6\.dp\)[\s\S]*size\(22\.dp\)\.clip\(RoundedCornerShape\(6\.dp\)\)[\s\S]*size\(13\.dp\)/);
});
