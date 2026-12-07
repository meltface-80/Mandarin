"use strict";
/*
 * The album's genres on the share card (item 566, as Mallard's items 199 and 212) are one set of numbers and one rule in
 * two places: the page's public/sharecard-genres.js (what sharecard.js draws) and the Android app's core CardGenres (what
 * ShareCardPainter draws). The page's script is run here with a stand-in font (half a size a letter, as core's
 * ShareCardGenresTest has it) and held to the same table; the app's numbers are read from its source and held to the
 * page's.
 */
const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const path = require("path");
const vm = require("vm");

const ROOT = path.join(__dirname, "..");
const read = (f) => fs.readFileSync(path.join(ROOT, f), "utf8");

/** The page's script run as the page runs it, its API off the global; a context whose font is half a size a letter. */
function page() {
  const box = {};
  vm.runInNewContext(read("public/sharecard-genres.js"), box);
  const G = box.__shareCardGenres;
  assert.ok(G, "sharecard-genres.js puts __shareCardGenres on the global");
  const ctx = { font: "", measureText(s) { const size = Number(/(\d+)px/.exec(this.font)[1]); return { width: s.length * size * 0.5 }; } };
  return { G, ctx };
}

test("the genre chips under the artist: two rows at most, four at most, each once, never into the duck's column (item 566)", () => {
  const { G, ctx } = page();
  // sharecard.js: the words from 564, the duck tile's column from 1072 (1200, less 32 and its 96).
  const g = G.measure(ctx, ["Alternative & Indie", "Shoegaze", "Dream Pop", "Noise Pop", "Rock"], 564, 1072);
  assert.deepEqual(JSON.parse(JSON.stringify(g)), {
    chips: [{ text: "Alternative & Indie", x: 564, y: 0, w: 321 }, { text: "Shoegaze", x: 564, y: 64, w: 156 }, { text: "Dream Pop", x: 734, y: 64, w: 171 }],
    h: 24 + 64 + 50,
  });
  assert.ok(g.chips.every((c) => c.x + c.w <= 1072 - 24), "clear of the duck's column");
  assert.deepEqual(G.measure(ctx, [" Rock ", "Rock", "Pop", "Jazz", "Soul", "Funk"], 0, 10000).chips.map((c) => c.text), ["Rock", "Pop", "Jazz", "Soul"]);
  const one = G.measure(ctx, ["x".repeat(100), "Rock"], 564, 1072);
  assert.deepEqual(one.chips.map((c) => [c.text, c.x, c.y]), [["x".repeat(28) + "…", 564, 0], ["Rock", 564, 64]], "a main genre too wide alone is cut with …");
  assert.ok(one.chips[0].w <= 484);
  assert.deepEqual(JSON.parse(JSON.stringify(G.measure(ctx, [" ", null, ""], 564, 1072))), { chips: [], h: 0 }, "none: nothing under the artist");
  assert.equal(ctx.font, '600 30px "Manrope", sans-serif', "measured in the face it is drawn in");
});

test("the page's chips and the app's are the same numbers (item 566)", () => {
  const { G } = page();
  const kt = read("android/core/src/main/kotlin/com/musicd/server/client/ShareCardGenres.kt");
  for (const name of ["MAX", "SIZE", "WEIGHT", "GAP", "ROWS", "CHIP_H", "PAD", "CHIP_GAP", "RADIUS", "GAP_DUCK"]) {
    const m = new RegExp(`const val ${name} = (\\d+)\\b`).exec(kt);
    assert.ok(m, `CardGenres.${name} in the app`);
    assert.equal(Number(m[1]), G[name], `${name}: the app's ${m[1]}, the page's ${G[name]}`);
  }
  // The chip's ground and words: rgba(255,255,255,.14) and #eef1f4 on both.
  assert.match(read("public/sharecard-genres.js"), /const FILL = "rgba\(255,255,255,\.14\)";[\s\S]*const INK = "#eef1f4";/);
  assert.match(kt, /const val FILL = 0x24FFFFFF\b[\s\S]*const val INK = 0xFFEEF1F4\.toInt\(\)/);
});
