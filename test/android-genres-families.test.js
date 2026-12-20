"use strict";
/*
 * The Genres screen as the owner's render (item 673): the parent genres only, the families the server puts every genre
 * in (GenreParents.cs), each a tile in Settings' style with its own icon, its name and how many albums, three to a row
 * (five on a tablet held sideways), the whole of them on the screen at once; a tile opens random albums of its family.
 * The server's families and their walls are GenreParentsTests'; core's reading of them LibraryTest's; here, that the
 * app draws them so and has an icon for each.
 */
const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const path = require("path");

const ROOT = path.join(__dirname, "..");
const APP = path.join(ROOT, "android/app/src/main/java/com/musicd/server/android");
const read = f => fs.readFileSync(path.join(APP, f), "utf8");
const screen = read("GenresScreen.kt");
const families = [...fs.readFileSync(path.join(ROOT, "server/Mandarin.Server/GenreParents.cs"), "utf8")
  .matchAll(/new\("(\w+)", "([^"]+)"\)/g)].map(m => m[1]);

test("the server's fifteen families, each with its own icon on the screen", () => {
  assert.equal(families.length, 15);
  assert.equal(new Set(families).size, 15);
  const icons = Object.fromEntries([...screen.matchAll(/"(\w+)" to R\.drawable\.(gn_\w+)/g)].map(m => [m[1], m[2]]));
  assert.deepEqual(Object.keys(icons).sort(), [...families].sort(), "an icon for each family, no other");
  for (const k of families) {
    assert.equal(icons[k], "gn_" + k);
    const xml = fs.readFileSync(path.join(ROOT, "android/app/src/main/res/drawable", icons[k] + ".xml"), "utf8");
    assert.match(xml, /<vector[\s\S]*android:viewportWidth="24"[\s\S]*<path android:pathData="M/, icons[k] + ": a drawing");
  }
  assert.match(screen, /private const val ALL_FAMILIES = 15\b/, "the grid's room is the server's count");
  // Folk an acoustic guitar, tilted as in the render.
  assert.match(fs.readFileSync(path.join(ROOT, "android/app/src/main/res/drawable/gn_folk.xml"), "utf8"), /<group android:rotation="35"/);
});

test("the families as Settings' tiles, the whole of them on the screen at once, no list to scroll", () => {
  assert.match(screen, /SettingsLists\.columns\(config\.screenWidthDp, config\.screenHeightDp\)/, "three to a row, five on a tablet held sideways, as Settings");
  assert.match(screen, /Row\(Modifier\.fillMaxWidth\(\)\.weight\(1f\)/, "the rows share the height");
  assert.doesNotMatch(screen, /LazyColumn|verticalScroll/, "nothing to scroll");
  assert.match(screen, /TileSymbol\(FAMILY_ICONS\[family\.key\]/, "the brass icon in its square, as Settings' tiles");
  assert.match(screen, /Text\(family\.title,[\s\S]*?Text\(family\.subtitle,/, "its name, then how many albums");
  assert.doesNotMatch(screen, /GenreCard|GENRE_GROUNDS/, "the old cards gone");
});

test("a tile opens its family's random albums, headed with its name", () => {
  assert.match(screen, /FamilyGrid\(families, columns\) \{ onGenre\(WallFilter\.routeQuery\(it\.filter\(\)\)\) \}/);
  assert.match(fs.readFileSync(path.join(ROOT, "android/core/src/main/kotlin/com/musicd/server/client/Home.kt"), "utf8"),
    /fun filter\(\): WallFilter = WallFilter\("parent", key, null, title\)/);
  assert.match(read("HomeRows.kt"), /runCatching \{ lib\.parentGenres\(\) \}/, "the families as the server says them");
});
