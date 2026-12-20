"use strict";
/*
 * A box set's page in the Android app (item 659, as Rouen's box-sets.md; AlbumDiscs.kt): two discs or more, a Discs
 * tab (a section on a tablet held sideways), a line before each disc's tracks or works with its cover and a play
 * button, numbers from 1 on each disc, and a disc's own page in the box's place: its name, cover, tracks, Extra and
 * review; Back returns to the box.
 */
const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const path = require("path");

const DIR = path.join(__dirname, "..", "android/app/src/main/java/com/musicd/server/android");
const read = f => fs.readFileSync(path.join(DIR, f), "utf8");
const contract = JSON.parse(fs.readFileSync(path.join(__dirname, "..", "docs/specs/screens.json"), "utf8"));

test("the Discs tab: second, only on a box of two discs or more", () => {
  const phone = read("AlbumPhone.kt"), screen = read("AlbumScreen.kt");
  assert.match(phone, /ALBUM_TABS = listOf\("tracks", "discs", "credits", "about", "versions", "extra"\)/);
  assert.match(phone, /t == "discs" && !discs\) return@forEachIndexed/);
  assert.match(screen, /"discs" -> albumDiscs\(a, shown, open, client, head = false, onOpen = ::openDisc\)/);
  assert.match(screen, /if \(a\.box\.size >= 2\) albumDiscs\(a, shown, open, client, head = true, onOpen = ::openDisc\)/, "a tablet held sideways: a section");
  assert.deepEqual(contract.screens.album.items.tab.label, ["Tracks", "Discs", "Credits", "About", "Versions", "Extra"]);
});

test("the list: a line before each disc, numbers from 1 on each, for works and movements too", () => {
  const tracks = read("AlbumTracks.kt"), works = read("AlbumWorks.kt"), screen = read("AlbumScreen.kt");
  assert.match(screen, /val box = if \(a\.box\.size >= 2\) BoxView\(shown, a\.box, open, ::openDisc\) \{ d -> playSome\(BoxSet\.indices\(a, d\.n\), "play_now"\) \} else null/);
  assert.match(screen, /albumTracks\(a, playingId, room\.view\?\.playing == true, picks, onPick, onPlay, head, box, client\)/);
  assert.match(tracks, /val split = box != null && box\.only == null && BoxSet\.inOrder\(a\)/);
  assert.match(tracks, /item \{ DiscLine\(a, disc, box, client\) \}/);
  assert.match(tracks, /if \(box != null\) BoxSet\.number\(a, i\) else i \+ 1/);
  assert.match(works, /if \(line != null && box != null\) item \{ DiscLine\(a, line, box, client\) \} else item \{ DiscHead\(d\) \}/);
  assert.match(works, /fun no\(i: Int\) = if \(box != null\) BoxSet\.number\(a, i\) else i \+ 1/);
});

test("a disc's page: its name, cover, tracks, Extra and review in the box's place; Back returns to the box", () => {
  const screen = read("AlbumScreen.kt"), discs = read("AlbumDiscs.kt");
  assert.match(screen, /BackHandler\(enabled = open != null\) \{ open = null; tab = "tracks" \}/);
  assert.match(screen, /PhoneHead\(discHead\(a, open\), headCover,/);
  assert.match(screen, /open\?\.let \{ BoxSet\.files\(files, it\) \} \?: BoxSet\.own\(files, b\)/, "a disc's Extra its folder's, the box's the rest");
  assert.match(screen, /if \(d != null\) BoxSet\.indices\(a, d\.n\)/, "Play and Queue act on the disc open");
  assert.match(screen, /download = dlLabel\?\.takeIf \{ bridge != null && open == null \}/);
  assert.match(discs, /albumExtras\(title, a\.album\.subtitle\)/, "the disc's review found by its title");
  assert.match(discs, /Modifier\.parity\("album\.disc-play", Contract\.label\("album\.disc-play", 0, d\.label\)\)/);
});
