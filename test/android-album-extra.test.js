"use strict";
/*
 * An album's Extra in the Android app (item 662; AlbumExtra.kt, ExtraViewer.kt): the EXTRA tab last on a phone or a
 * tablet held upright, only where there is something; a button at the corner on a tablet held sideways; the viewer
 * over the page, a pager that stays put while a picture is zoomed; the book button's booklets those Extra lists.
 */
const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const path = require("path");

const DIR = path.join(__dirname, "..", "android/app/src/main/java/com/musicd/server/android");
const read = f => fs.readFileSync(path.join(DIR, f), "utf8");

test("the EXTRA tab: last, only where the album's folders hold something, its grid three or four across", () => {
  const phone = read("AlbumPhone.kt"), screen = read("AlbumScreen.kt");
  assert.match(phone, /ALBUM_TABS = listOf\("tracks", "discs", "credits", "about", "versions", "extra"\)/);
  assert.match(phone, /t == "extra" && !extra \|\| t == "discs" && !discs\) return@forEachIndexed/, "no tab without files");
  assert.match(screen, /phoneTabs\(tab, versions, tabsScroll, extra\.isNotEmpty\(\), a\.box\.size >= 2\)/);
  assert.match(screen, /HeldTabs\(held, tab, versions, tabsScroll, extra\.isNotEmpty\(\), a\.box\.size >= 2\)/);
  assert.match(screen, /"extra" -> extraGrid\(shown, extra, Extra\.columns\(maxWidth\.value\.toInt\(\)\), client\) \{ viewing = it \}/);
  const contract = JSON.parse(fs.readFileSync(path.join(__dirname, "..", "docs/specs/screens.json"), "utf8"));
  assert.deepEqual(contract.screens.album.items.tab.label, ["Tracks", "Discs", "Credits", "About", "Versions", "Extra"]);
});

test("a tablet held sideways: Extra's button at the corner, giving way to the selection's menu", () => {
  assert.match(read("AlbumScreen.kt"), /if \(p == null && extra\.isNotEmpty\(\) && tabletSideways\(\)\) ExtraButton\(disc\) \{ viewing = 0 \}/);
});

test("the files are the version shown's, your own files only; the book button's booklets are Extra's", () => {
  const screen = read("AlbumScreen.kt"), extra = read("AlbumExtra.kt");
  assert.match(screen, /val files = rememberAlbumFiles\(shown, album, phone, client\)/);
  assert.match(screen, /val booklets = remember\(extra\) \{ extra\.filter \{ it\.booklet \}\.take\(20\)\.map \{ it\.asBooklet\(\) \} \}/);
  assert.doesNotMatch(screen, /lib\.booklets\(/, "no second ask for the booklets");
  assert.match(extra, /phone == null && \(a\.album\.source == null \|\| a\.album\.source == "local"\)/, "a streamed or the phone's own album has none");
});

test("the viewer: over the page, a slide a file, Back closing it, the pager still while a picture is zoomed", () => {
  const screen = read("AlbumScreen.kt"), viewer = read("ExtraViewer.kt");
  assert.match(screen, /viewing\?\.let \{ at -> ExtraViewer\(shown, extra, at, client, onBooklet = \{ b -> onBooklet\(shown, b\) \}, onClose = \{ viewing = null \}\) \}/);
  assert.match(viewer, /BackHandler\(onBack = onClose\)/);
  assert.match(viewer, /HorizontalPager\(pager, Modifier\.fillMaxSize\(\), userScrollEnabled = !zoomed/);
  assert.match(viewer, /if \(f\.booklet\) BookletSlide\(f, onBooklet\) else PictureSlide/);
  // One finger is the pager's unless the picture is zoomed; two zoom.
  assert.match(viewer, /if \(event\.changes\.count \{ it\.pressed \} >= 2 \|\| scale > 1f\)/);
});
