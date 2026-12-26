"use strict";
/*
 * Offline, the Android app's native screens are the app (bug list item 109, O1 in old/plan-android-native.md; the
 * reachability ServerReach's since the web view went, item 111): the screens ask the phone the same questions they ask the server (a client
 * whose answers are the phone's, core PhoneAnswers through a LocalTransport); the row along the foot is the app's own, and
 * offline is said at the top over every screen (item 134); and
 * Home comes in front whether the app starts online or offline.
 */
const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const path = require("path");

const APP = path.join(__dirname, "..", "android/app/src/main/java/com/musicd/server/android");
const read = f => fs.readFileSync(path.join(APP, f), "utf8");
const body = (src, from) => { const i = src.indexOf(from); assert.ok(i >= 0, from); const j = src.indexOf("\n    }\n", i); return src.slice(i, j); };

test("offline, the native screens take over; back online, the server's again", () => {
  const reach = read("ServerReach.kt");
  assert.match(body(reach, "private fun goOffline()"), /OfflineNow\.goOffline\(/);
  assert.match(body(reach, "fun go()"), /if \(Store\.offlineMode\(a\) \|\| !Away\.hasNetwork\(a\)\) (return goOffline\(\)|\{ AppLog\.line\([^\n]*; return goOffline\(\) \})/);
  assert.match(reach, /offline = false\s+reached = false\s+liveFailures = 0\s+OfflineNow\.goOnline\(/);
});

test("the native screens ask the phone offline, the services the server", () => {
  const store = read("Store.kt");
  assert.match(body(store, "fun screenClient("), /if \(!OfflineNow\.on\) return client\(context\)[\s\S]*LocalTransport[\s\S]*OfflineApi\.answers/);
  assert.match(read("NativeShell.kt"), /Shell\(client = \{ Store\.screenClient\(activity\) \}/);
});

test("the row along the foot and Home are the app's own offline", () => {
  // Offline said once, at the top over every screen (item 134), not in each screen's row.
  const files = fs.readdirSync(APP).filter(f => f.endsWith(".kt"));
  const calls = files.flatMap(f => (read(f).match(/TouchNav\((lit|"[a-z]*"), onTap = /g) || []).map(c => [f, c]));
  assert.ok(calls.length >= 9, "every screen's row found");   // nine screens since Playlists, Dynamic Playlists and Labels went
  assert.ok(!files.some(f => /TouchNav\([^)]*offline/.test(read(f))), "no row says offline");
  assert.match(read("NativeShell.kt"), /OfflineToastOver\(\)/);
  assert.match(read("OfflineToast.kt"), /val kind = OfflineNow\.kind\.value[\s\S]*if \(kind == null\) return/);
  // Settings the row's last, at the right (item 692; item 670 had it first, in the side menu's place), opened over
  // Home in one step; Now playing has the row too. No Shelf on it (item 653).
  assert.doesNotMatch(read("HomeScreen.kt"), /home\.menu/, "Home has no menu button of its own");
  const row = read("TouchNav.kt");
  assert.ok(row.indexOf('parity("nav.home"') > 0 && row.indexOf('parity("nav.home"') < row.indexOf('parity("nav.search"') && row.indexOf('parity("nav.search"') < row.indexOf('parity("nav.settings"'), "Home, Search, then Settings at the right");
  assert.match(body(read("ShellRoutes.kt"), "internal fun navTap("), /"settings" -> overHome\(nav, ShellRoute\.settings\(\)\)/, "Settings over Home");
  assert.match(read("NowPlayingScreen.kt"), /TouchNav\("", onTap = onNav\)/, "Now playing's row");
  assert.match(read("NativeShell.kt"), /NowPlayingScreen\([\s\S]*?onNav = \{ what -> navTap\(nav, what\) \}/, "Now playing's row works as every screen's");
  assert.doesNotMatch(read("TouchNav.kt"), /NavShelf|tn_shelf/);
  assert.match(read("NativeShell.kt"), /startDestination = ShellRoute\.HOME/);
  const nav = read("ShellRoutes.kt");
  for (const b of ["home", "settings", "search"]) assert.match(body(nav, "internal fun navTap("), new RegExp(`"${b}" ->`), b);   // the Library and Artists on Home since item 656
});
