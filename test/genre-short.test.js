"use strict";
/*
 * The album page's facts line ends with the main genre (item 566), and a long one is cut there: "Alternative &…"
 * (item 577). The facts line says such a genre by its short name, "Alt. & Indie"; the share card and About's chips keep
 * the full one. One table in two places: the page's public/genre-short.js and the Android app's core GenreShort, held
 * to each other here.
 */
const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const path = require("path");
const vm = require("vm");

const ROOT = path.join(__dirname, "..");
const read = (f) => fs.readFileSync(path.join(ROOT, f), "utf8");

/** The page's script run as the page runs it, its API off the global. */
function page() {
  const box = {};
  vm.runInNewContext(read("public/genre-short.js"), box);
  assert.ok(box.__genreShort, "genre-short.js puts __genreShort on the global");
  return box.__genreShort;
}

test("the facts line says a long genre by its short name, any other as it is (item 577)", () => {
  const G = page();
  assert.equal(G.short("Alternative & Indie"), "Alt. & Indie");
  assert.equal(G.short(" Alternative & Indie "), "Alt. & Indie", "trimmed first");
  assert.equal(G.short("Rock"), "Rock");
  assert.equal(G.short("Alternative Rock"), "Alternative Rock", "only the names the table has");
  assert.equal(G.short(""), "");
});

test("the page's facts line and the app's say the main genre by its short name; the app's table is the page's (item 577)", () => {
  const G = page();
  const kt = read("android/core/src/main/kotlin/com/musicd/server/client/GenreShort.kt");
  const pairs = [...kt.matchAll(/"([^"]+)"\s+to\s+"([^"]+)"/g)].map((m) => [m[1], m[2]]);
  assert.deepEqual(Object.fromEntries(pairs), JSON.parse(JSON.stringify(G.table)));
  assert.match(read("public/app/album-detail.js"), /modal-genre[^\n]*__genreShort\.short\(/, "the page's facts line");
  assert.match(read("android/app/src/main/java/com/musicd/server/android/AlbumPhone.kt"), /Text\(GenreShort\.of\(g\), Modifier\.parity\("album\.genre-main"\)/, "the app's facts line");
  const html = read("public/index.html");
  assert.ok(html.indexOf('src="/genre-short.js"') > 0 && html.indexOf('src="/genre-short.js"') < html.indexOf('src="/app.js"'), "loaded before the app");
});
