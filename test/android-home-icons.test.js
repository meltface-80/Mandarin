"use strict";
/*
 * Home as a grid of icons (item 657): the owner's rows, in Settings → Home Screen's order read left to right, each an icon
 * of its grid's first four albums 2 × 2, opening that grid; Artists an icon of its own (the Artists wall's first four, in
 * the order it was left in); the genres a symbol, opening the Genres screen of their cards. The rules are core's
 * (HomeIconsTest); here, that the app draws Home by them and each icon opens what it should.
 */
const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const path = require("path");

const DIR = path.join(__dirname, "..", "android/app/src/main/java/com/musicd/server/android");
const read = f => fs.readFileSync(path.join(DIR, f), "utf8");

test("Home draws its rows as icons, as many to a row as the screen takes, and no carousel is left", () => {
  const home = read("HomeScreen.kt");
  assert.match(home, /HomeIcons\.rows\(homeIcons\(HomeKept\.layout, taps\), cols\)/, "the layout's icons, cols to a row");
  assert.match(home, /val cols = homeColumns\(\)/);
  assert.match(read("HomeIcons.kt"), /HomeIcons\.columns\(conf\.smallestScreenWidthDp, conf\.screenWidthDp > conf\.screenHeightDp\)/, "a phone's two, a tablet's three upright, five on its side");
  for (const f of fs.readdirSync(DIR).filter(f => f.endsWith(".kt"))) assert.doesNotMatch(read(f), /\bCarousel\(|\bSectionTitle\(/, f + ": Home's carousels retired");
});

test("each icon opens its grid: the Library in its sort, the walls by their row, Artists, Bookmarks, Smart Picks and the genres their screens", () => {
  const icons = read("HomeIcons.kt");
  const body = icons.slice(icons.indexOf("internal fun homeIcons("), icons.indexOf("/** How many icons to a row"));
  assert.match(body, /if \(!HomeKept\.on\(row\)\) continue/, "a row switched off has no icon");
  assert.match(body, /"artists" -> out \+= HomeIcon\(row\.id, name, HomeIcons\.covers\(HomeKept\.artists\), null, taps\.onArtists\)/);
  assert.match(body, /"genres" -> out \+= HomeIcon\(row\.id, name, emptyList\(\), R\.drawable\.hm_genres, taps\.onGenres\)/);
  assert.match(body, /"picks" -> if \(HomeKept\.picks\.isNotEmpty\(\)\)[^\n]*taps\.onPicks\)/);
  assert.match(body, /"bookmarks" -> if \(BookmarksKept\.tiles\.isNotEmpty\(\)\)[^\n]*taps\.onBookmarks\)/);
  assert.match(body, /if \(HomeKept\.hidesWhenEmpty\(row\.id\) && kept\.albums\.isEmpty\(\)\) continue/);
  assert.match(body, /val tap = when \(row\.id\) \{ "library" -> taps\.onLibrary; "history" -> taps\.onHistory; else -> \(\{ taps\.onWall\(row\.id, ""\) \}\) \}/, "Recently played: Listening History (item 671)");
  assert.match(body, /HomeIcons\.covers\(kept\.albums\.map \{ it\.imageKey \}\)/, "its grid's first four");
  const shell = read("NativeShell.kt");
  assert.match(shell, /onArtists = \{ nav\.navigate\(ShellRoute\.artists\(args\.second\)\) \}/);
  assert.match(shell, /onGenres = \{ nav\.navigate\(ShellRoute\.genres\(args\.second\)\) \}/);
  const routes = read("ShellRoutes.kt");
  assert.match(routes, /composable\(ShellRoute\.GENRES,[\s\S]*?GenresScreen\(/);
  assert.match(routes, /onGenre = \{ query -> nav\.navigate\(ShellRoute\.wall\("genre", zone, query\)\) \}/, "a card: its genre's random albums");
});

test("the Library's icon follows its sort, Artists' the Artists wall's, both read again on each visit", () => {
  const rows = read("HomeRows.kt");
  const visit = rows.slice(rows.indexOf("fun refresh("), rows.indexOf("fun libraryRow("));
  assert.match(visit, /val order = LibraryView\.parse\(libraryView\)\.sortQuery\(\)/);
  assert.match(visit, /scope\.launch \{ artistCovers\(context, lib\) \}/);
  const art = rows.slice(rows.indexOf("private suspend fun artistCovers("));
  assert.match(art, /getSharedPreferences\("artists", Context\.MODE_PRIVATE\)\.getString\("sort", "az"\)/, "the order the Artists wall was left in");
  assert.match(art, /ArtistsWall\.path\(sort, 0, limit = HomeIcons\.COVERS\)/, "four, not a page");
  assert.match(read("ArtistsScreen.kt"), /saved\.edit\(\)\.putString\("sort", sort\)/, "the wall keeps its order where Home reads it");
});

test("the genres' cards have a screen of their own, as many to a row as Home's icons", () => {
  const g = read("GenresScreen.kt");
  assert.match(g, /val cols = homeColumns\(\)/);
  assert.match(g, /HomeIcons\.rows\(cards\.withIndex\(\)\.toList\(\), cols\)/);
  assert.match(g, /LaunchedEffect\(Unit\) \{ client\(\)\?\.let \{ HomeKept\.loadGenres\(it\) \} \}/, "opened before Home's read answered: asked for");
  assert.doesNotMatch(read("HomeScreen.kt"), /GenreCard|genre-grid|GenreGrid/, "no longer on Home itself");
});

test("Qobuz's and Tidal's icons: the account's newest favourites, opening its browser on Favourites (item 658)", () => {
  const icons = read("HomeIcons.kt");
  assert.match(icons, /"qobuz", "tidal" -> out \+= HomeIcon\(row\.id, name, HomeIcons\.covers\(HomeKept\.serviceFavourites\[row\.id\]\.orEmpty\(\)\), null\) \{ taps\.onService\(row\.id\) \}/);
  const rows = read("HomeRows.kt");
  assert.match(rows, /scope\.launch \{ layout\(lib\); serviceFavourites\(client\) \}/, "read once the layout says which are on");
  const favs = rows.slice(rows.indexOf("private suspend fun serviceFavourites("));
  assert.match(favs, /if \(layout\.none \{ it\.id == s && on\(it\) \}\) continue/, "only for an icon that is on, and signed in");
  assert.match(favs, /ServiceBrowse\.tabPath\(s, ServiceBrowse\.FAVOURITES\)/);
  assert.match(read("NativeShell.kt"), /onService = \{ s -> nav\.navigate\(ShellRoute\.serviceBrowser\(s, args\.second, tab = com\.musicd\.server\.client\.ServiceBrowse\.FAVOURITES\.id\)\) \}/);
  const browser = read("ServiceBrowserScreen.kt");
  assert.match(browser, /if \(kept\.tabs\.any \{ it\.id == startTab \}\) kept\.tab = startTab\s+showTab\(kept\.tab\)/, "opened on the tab asked for");
  assert.match(read("ShellRoutes.kt"), /navArgument\("tab"\)[\s\S]*?a\?\.getString\("tab"\)\.orEmpty\(\)/);
});
