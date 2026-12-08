"use strict";
/*
 * Spotify's album wears its mark (item 586), as Qobuz's and Tidal's do (item 565): the three curved lines on the page
 * (cover-mark.css's .cover-mark.spotify), on the share card (cover-mark.js draws it on the canvas, stroked) and in the
 * Android app (CoverMarks.kt's glyph, res/drawable/src_spotify.xml). A service Mandarin hasn't got wears none.
 */
const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const path = require("path");
const vm = require("vm");

const ROOT = path.join(__dirname, "..");
const read = (f) => fs.readFileSync(path.join(ROOT, f), "utf8");

/** A canvas context that keeps what is drawn on it. */
function canvas() {
  const calls = [];
  const ctx = new Proxy({ calls }, {
    get: (o, k) => k in o ? o[k] : (...a) => { calls.push([k, ...a]); },
    set: (o, k, v) => { o[k] = v; calls.push(["set " + String(k), v]); return true; }
  });
  return { ctx, calls };
}

test("a Spotify album wears its mark: on the page, on the share card and in the app (item 586)", () => {
  const win = { addEventListener() {} };
  vm.runInNewContext(read("public/cover-mark.js"), { window: win, document: {}, getComputedStyle() { return {}; }, Path2D: class { constructor(d) { this.d = d; } } });

  const drawn = canvas();
  assert.equal(win.__drawCoverMark(drawn.ctx, "spotify", 0, 0, 300, true), true, "drawn on the share card");
  const strokes = drawn.calls.filter(c => c[0] === "stroke").map(c => c[1].d);
  assert.equal(strokes.length, 3, "its three lines");
  const glyph = read("android/app/src/main/res/drawable/src_spotify.xml");
  const lines = [...glyph.matchAll(/android:pathData="([^"]+)"/g)].map(m => m[1].replace(/,/g, " "));
  assert.deepEqual(strokes, lines, "the same lines as the app's glyph");

  const none = canvas();
  assert.equal(win.__drawCoverMark(none.ctx, "apple", 0, 0, 300, true), false, "a service Mandarin hasn't got wears none");
  assert.equal(none.calls.length, 0);

  const css = read("public/cover-mark.css");
  assert.match(css, /\.cover-mark\.spotify::before \{\s*-webkit-mask-image: url\("data:image\/svg\+xml,[^"]+"\);\s*mask-image:/, "the page's mark");

  const kt = read("android/app/src/main/java/com/musicd/server/android/CoverMarks.kt");
  assert.match(kt, /"spotify" -> R\.drawable\.src_spotify/, "the app's tiles and pages");
});
