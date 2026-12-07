"use strict";
/*
 * The Shelf as rows on a phone or a tablet held upright (item 569): where the rows are and where the list stands while
 * a spin turns the shelf, the same in the page and the app — public/shelf-rows.js runs the tables of the app's core
 * ShelfRowsTest (read from that file, so the one table is the only table), and the page carries the rows, their
 * stylesheet and the script before shelf.js, which makes it.
 */
const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const path = require("path");
const vm = require("vm");

const root = path.join(__dirname, "..");
const core = path.join(root, "android", "core", "src");
const kt = fs.readFileSync(path.join(core, "main", "kotlin", "com", "musicd", "server", "client", "ShelfRows.kt"), "utf8");
const ktTest = fs.readFileSync(path.join(core, "test", "kotlin", "com", "musicd", "server", "client", "ShelfRowsTest.kt"), "utf8");
const read = (f) => fs.readFileSync(path.join(root, "public", f), "utf8");

function rows() {
  const sandbox = { window: {} };
  vm.runInNewContext(read("shelf-rows.js"), sandbox);
  return sandbox.window.ShelfRows;
}

test("the rule: a phone upright, and a tablet upright; on its side, an opened fold and a desktop keep the shelf (ShelfRowsTest's table)", () => {
  const R = rows();
  assert.ok(R, "shelf-rows.js loads on its own");
  const screens = [...ktTest.matchAll(/listOf\((\d+), (\d+), (true|false), (true|false)\)/g)];
  assert.ok(screens.length >= 20, "ShelfRowsTest's screens are read: " + screens.length);
  for (const [, w, h, phone, page] of screens) {
    assert.equal(R.on(+w, +h), phone === "true", `${w}×${h}: ${phone === "true" ? "a phone upright" : "not a phone upright"}`);
    assert.equal(R.page(+w, +h), page === "true", `${w}×${h}: ${page === "true" ? "rows" : "the shelf"}`);
  }
  assert.ok(screens.some(s => s[1] === "390" && s[2] === "844" && s[4] === "true") && screens.some(s => s[1] === "820" && s[2] === "1180" && s[4] === "true"),
    "a phone and a tablet upright are rows");
  assert.ok(["844×390", "1180×820", "1920×1080", "673×841"].every(k => screens.some(s => s[1] + "×" + s[2] === k && s[4] === "false")),
    "on its side, a desktop and an opened fold are the shelf");
  const phone = kt.match(/const val PHONE = (\d+)/);
  assert.equal(R.PHONE, phone && +phone[1], "PHONE the same");
});

test("where the list stands: the album in front, and the list about it (ShelfRowsTest's tables)", () => {
  const R = rows();
  const fronts = [...ktTest.matchAll(/Triple\((-?[\d.]+)f, (\d+), (\d+)\)/g)];
  assert.ok(fronts.length >= 5, "ShelfRowsTest's places on the shelf are read");
  for (const [, p, n, f] of fronts) assert.equal(R.front(+p, +n), +f, `p ${p} of ${n}: album ${f} in front`);
  const tops = [...ktTest.matchAll(/listOf\((\d+), (\d+), (\d+), (\d+)\)/g)];
  assert.ok(tops.length >= 4, "ShelfRowsTest's list positions are read");
  for (const [, f, n, shown, top] of tops) assert.equal(R.topFor(+f, +n, +shown), +top, `album ${f} of ${n}, ${shown} rows shown: the list from row ${top}`);
});

test("the page: the rows beside the stage, their stylesheet, the script made by shelf.js", () => {
  const html = read("shelf.html");
  assert.ok(html.indexOf('id="rows"') > html.indexOf('id="stage"') && html.indexOf('id="stage"') > 0, "#rows after #stage");
  assert.ok(html.includes('href="/shelf-rows.css"'), "its stylesheet linked");
  assert.ok(html.indexOf('src="/shelf-rows.js"') > 0 && html.indexOf('src="/shelf-rows.js"') < html.indexOf('src="/shelf.js"'), "its script before shelf.js");
  assert.match(read("shelf.js"), /window\.ShelfRows\.create\(hub\)/, "made with the hub");
  const css = read("shelf-rows.css");
  assert.match(css, /^\.rows\s*\{\s*display:\s*none/m, "the rows hidden but upright");
  assert.match(css, /html\.shelf-rows #stage > :not\(\.note\)\s*\{\s*display:\s*none/, "the stage's cases step aside, its note kept");
  assert.match(css, /@media \(min-width: 561px\) and \(min-height: 521px\)\s*\{\s*html\.shelf-rows \.screen:not\(\.pick-off\) \.shelf\s*\{\s*padding-top:\s*1\.7rem/,
    "an upright tablet's rows clear only the lane's tab while the choices are open");
});
