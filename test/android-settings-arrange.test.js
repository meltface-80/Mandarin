"use strict";
/*
 * Settings' tiles rearranged (item 674, the owner's ask): a long press on a tile and they all wobble, as an iPhone's
 * apps do; a tile held and dragged follows the finger, and let go over another's place drops there, the rest moving
 * along one; OK at the top (in the power button's place) keeps the order on the phone and stops the wobbling; Back
 * leaves it as kept. The order's rules are core's (SettingsTest); here, that the app does it so.
 */
const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const path = require("path");

const DIR = path.join(__dirname, "..", "android/app/src/main/java/com/musicd/server/android");
const read = f => fs.readFileSync(path.join(DIR, f), "utf8");
const grid = read("SettingsGrid.kt");
const arrange = read("SettingsArrange.kt");

test("a long press on a tile starts the rearranging; a tap while it is on opens nothing", () => {
  assert.match(grid, /combinedClickable\(enabled = !editing, onLongClick = onLongPress, onClick = onTap\)/);
  assert.match(grid, /arrange\.editing, arrange::start\) \{ onTap\(tile\.pane\) \}/);
});

test("the tiles in the kept order, each wobbling the other way to its neighbour, held ones following the finger", () => {
  assert.match(grid, /arrange\.order\.toList\(\)\.chunked\(columns\)/, "the grid is drawn in the order kept");
  assert.match(arrange, /SettingsLists\.ordered\(SettingsLists\.orderOf\(Store\.settingsOrder\(context\)\)\)/, "read from the phone");
  assert.match(arrange, /rememberInfiniteTransition[\s\S]*?RepeatMode\.Reverse/, "a rock back and forth, for as long as it is on");
  assert.match(arrange, /rotationZ = if \(index % 2 == 0\) rock else -rock/);
  assert.match(arrange, /translationX = arrange\.drag\.x; translationY = arrange\.drag\.y/, "the held tile goes where the finger does");
  assert.match(grid, /if \(!arrange\.editing\) Modifier else Modifier\.parity\("settings\.move"[^\n]*pointerInput\(tile\.pane\) \{ dragTile\(arrange, tile\.pane\) \}/, "dragged only while wobbling");
});

test("let go over another tile's place: dropped there, the rest moving along", () => {
  assert.match(arrange, /places\[t\.pane\]\?\.contains\(c\) == true/, "the place the held tile's centre is over");
  assert.match(arrange, /SettingsLists\.moved\(order\.toList\(\), from, to\)/);
});

test("OK keeps the order on the phone and stops the wobbling; Back leaves it as kept", () => {
  assert.match(grid, /if \(arrange\.editing\) ArrangeOk \{ arrange\.done\(\) \} else PowerButton/, "OK at the top, in the power button's place");
  assert.match(arrange, /fun done\(\) \{ Store\.setSettingsOrder\(context, SettingsLists\.orderText\(order\)\); stop\(\) \}/);
  assert.match(grid, /BackHandler\(enabled = arrange\.editing\) \{ arrange\.cancel\(\) \}/);
});
