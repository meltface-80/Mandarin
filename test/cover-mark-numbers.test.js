"use strict";
/*
 * The service's mark on a cover (item 565) is one set of numbers in three places: the page's cover-mark.css (what it
 * draws), cover-mark.js (what it places and draws on the share card) and the Android app's core CoverMark (the app's
 * screens and its share card). A tile's: a 22 chip 6 in from a 120 cover's corner, a 13 glyph, 6 round; a page's: 28,
 * 8, 16 and 8 of a 275 sleeve. Each is read from its source here and held to the others.
 */
const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const path = require("path");
const vm = require("vm");

const ROOT = path.join(__dirname, "..");
const read = (f) => fs.readFileSync(path.join(ROOT, f), "utf8");
const WANT = { tile: { chip: 22 / 120, inset: 6 / 120, glyph: 13 / 120, round: 6 / 120 }, page: { chip: 28 / 275, inset: 8 / 275, glyph: 16 / 275, round: 8 / 275 } };
const near = (got, want, what) => assert.ok(Math.abs(got - want) < 0.0002, `${what}: ${got}, not ${want.toFixed(5)}`);

test("the mark's proportions are the same on the page, in its script and in the Android app (item 565)", () => {
  // Android's core CoverMark: const val CHIP = 22f / 120 …
  const kt = read("android/core/src/main/kotlin/com/musicd/server/client/CoverMark.kt");
  const k = (name) => { const m = new RegExp(`const val ${name} = (\\d+)f / (\\d+)`).exec(kt); assert.ok(m, `CoverMark.${name} in the app`); return Number(m[1]) / Number(m[2]); };
  for (const [kind, pre] of [["tile", ""], ["page", "PAGE_"]]) for (const f of ["chip", "inset", "glyph", "round"]) near(k(pre + f.toUpperCase()), WANT[kind][f], `the app's ${kind} ${f}`);

  // The page's script, run as the page runs it: its sizes on the window.
  const win = { addEventListener() {} };
  vm.runInNewContext(read("public/cover-mark.js"), { window: win, document: {}, getComputedStyle() { return {}; } });
  for (const kind of ["tile", "page"]) for (const f of ["chip", "inset", "glyph", "round"]) near(win.__coverMarkSizes[kind][f], WANT[kind][f], `cover-mark.js's ${kind} ${f}`);

  // The page's style: each as a percentage of the cover's side (the glyph and the corners of the chip's).
  const css = read("public/cover-mark.css");
  const rule = (sel) => { const i = css.indexOf(sel + " {"); assert.ok(i >= 0, sel + " in cover-mark.css"); return css.slice(i, css.indexOf("}", i)); };
  const pct = (body, prop) => { const m = new RegExp(`(?:^|[\\s;{])${prop}:\\s*([\\d.]+)%`).exec(body); assert.ok(m, prop + " in " + body.slice(0, 40)); return Number(m[1]) / 100; };
  const within = (got, want, what) => assert.ok(Math.abs(got - want) < 0.0001 + want * 0.0005, `${what}: ${got}, not ${want.toFixed(5)}`);
  for (const [kind, sel, glyphSel] of [["tile", ".cover-mark", ".cover-mark::before"], ["page", ".cover-mark.is-page", ".cover-mark.is-page::before"],
    ["page", ".modal:not(.np-mode) .modal-art > #modal-source", ".modal:not(.np-mode) .modal-art > #modal-source::before"]]) {
    const w = WANT[kind], body = rule(sel);
    within(pct(body, "width"), w.chip, `${sel} width`);
    within(pct(body, "height"), w.chip, `${sel} height`);
    within(pct(body, "top"), w.inset, `${sel} top`);
    within(pct(body, "right"), w.inset, `${sel} right`);
    within(pct(body, "border-radius"), w.round / w.chip, `${sel} corners, of the chip`);
    within(pct(rule(glyphSel), "mask-size"), w.glyph / w.chip, `${glyphSel} glyph, of the chip`);
  }

  // An album tile's own chip (style.css .album-source, the app's TileMark): the tile's proportion on its ~120 cover.
  const tile = /\.album-source \{[^}]*top: (\d+)px; right: (\d+)px; z-index: 2;\s*width: (\d+)px; height: \d+px; border-radius: (\d+)px;/.exec(read("public/style.css"));
  assert.ok(tile, ".album-source in style.css");
  assert.deepEqual(tile.slice(1).map(Number), [6, 6, 22, 6]);
  assert.match(read("android/app/src/main/java/com/musicd/server/android/CoverMarks.kt"), /TileMark[\s\S]*padding\(6\.dp\)[\s\S]*size\(22\.dp\)\.clip\(RoundedCornerShape\(6\.dp\)\)[\s\S]*size\(13\.dp\)/);
});
