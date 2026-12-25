"use strict";
/*
 * The row along the foot (item 656): Home, Search and Settings alone, in that order (item 692: Settings at the right;
 * item 670 made Settings one screen, first on the row where the side menu was). The Library and Artists are Home's icons now (item 657), so neither is on the row, nor lit by its screen.
 */
const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const path = require("path");

const DIR = path.join(__dirname, "..", "android/app/src/main/java/com/musicd/server/android");
const read = f => fs.readFileSync(path.join(DIR, f), "utf8");

test("the row is Home, Search and Settings, in that order", () => {
  const nav = read("TouchNav.kt");
  const buttons = [...nav.matchAll(/NavButton\(R\.drawable\.(\w+), Contract\.label\("nav\.(\w+)"\)/g)].map(m => m[2]);
  assert.deepEqual(buttons, ["home", "search", "settings"]);
  assert.ok(!fs.existsSync(path.join(DIR, "../../../../../res/drawable/tn_menu.xml")), "the Menu's row icon gone");
  assert.ok(!fs.existsSync(path.join(DIR, "../../../../../res/drawable/tn_library.xml")), "the Library's row icon gone");
  assert.ok(!fs.existsSync(path.join(DIR, "../../../../../res/drawable/tn_artists.xml")), "the Artists' row icon gone");
});

test("no screen lights the Library or Artists on the row; the Library's Search is still its own filter", () => {
  for (const f of fs.readdirSync(DIR).filter(f => f.endsWith(".kt")))
    assert.doesNotMatch(read(f), /TouchNav\("(library|artists)"/, f);
  assert.match(read("LibraryScreen.kt"), /TouchNav\("", onTap = \{ what -> if \(what == "search"\) filtering = true else onNav\(what\) \}\)/);
});

test("no side menu: Settings holds what it held, lit on the row while it shows", () => {
  const contract = JSON.parse(fs.readFileSync(path.join(__dirname, "..", "docs/specs/screens.json"), "utf8"));
  assert.deepEqual(Object.keys(contract.screens.nav.items), ["home", "search", "settings"]);
  assert.ok(!contract.screens.menu, "no side menu");
  for (const k of ["power", "offline", "rescan"]) assert.ok(contract.screens.settings.items[k], k + " on Settings");
  assert.match(read("SettingsGrid.kt"), /TouchNav\("settings", onTap = onNav\)/);
});
