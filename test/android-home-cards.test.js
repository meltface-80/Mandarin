"use strict";
/*
 * Home's icons as cards (item 666): each on the raised ground in a hairline frame, rounded, its 2 × 2 inset, a hairline
 * across and its name under it; a Qobuz or Tidal section's icon and wall named with the service ("Qobuz Favourites").
 */
const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const path = require("path");

const DIR = path.join(__dirname, "..", "android/app/src/main/java/com/musicd/server/android");
const read = f => fs.readFileSync(path.join(DIR, f), "utf8");

test("an icon is a card: framed, its covers inset, its name under a hairline", () => {
  const icons = read("HomeIcons.kt");
  assert.match(icons, /\.clip\(card\)\.background\(paletteColor\(Palette\.BG_ELEV\)\)\s*\.border\(1\.dp, paletteColor\(Palette\.BORDER\), card\)\.clickable\(onClick = icon\.onTap\)/);
  assert.match(icons, /Box\(Modifier\.fillMaxWidth\(\)\.padding\(10\.dp\)\)/);
  assert.match(icons, /HorizontalDivider\(color = paletteColor\(Palette\.BORDER\)\)\s*Text\(icon\.name, Modifier\.parity\("home\.icon-name"\)\.padding\(horizontal = 12\.dp, vertical = 10\.dp\)/);
});

test("a service's section: its service before its name, on its icon and its wall", () => {
  assert.match(read("HomeIcons.kt"), /HomeIcon\(row\.id, HomeServices\.iconName\(sec\),/);
  assert.match(read("ServiceWall.kt"), /WallHead\(sec\?\.let\(HomeServices::iconName\) \?: "", prefs, banner\)/);
});
