"use strict";
/*
 * Use offline (bug list item 606): with no server saved (a fresh install, or the app's storage cleared), the app opened
 * on the setup screen and nothing else, though the music on the phone needs no server. The setup screen now has Use
 * offline (in Mandarin's own look, ConnectScreen.kt): Offline mode on, and the app goes to the phone's music with no server and no sign-in; the phone's player
 * starts for it. Connect from the setup screen later turns Offline mode off and goes to the server as before, and Offline
 * mode switched off with no server saved opens the setup screen.
 */
const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const path = require("path");

const APP = path.join(__dirname, "..", "android/app/src/main/java/com/musicd/server/android");
const read = f => fs.readFileSync(path.join(APP, f), "utf8");
const body = (src, from) => { const i = src.indexOf(from); assert.ok(i >= 0, from); const j = src.indexOf("\n    }\n", i); return src.slice(i, j); };

test("the phone's music only: no server saved, Offline mode on", () => {
  assert.match(read("Store.kt"), /fun phoneOnly\(context: Context\): Boolean = server\(context\) == null && offlineMode\(context\)/);
});

test("the setup screen has Use offline, which goes to the phone's music", () => {
  const connect = read("ConnectActivity.kt");
  const screen = read("ConnectScreen.kt");
  assert.match(screen, /SetupButton\("Use offline", false, [^\n]*\n[^\n]*clickable\(onClick = onOffline\)\)/);
  assert.match(connect, /onOffline = ::useOffline/);
  const use = body(connect, "private fun useOffline()");
  assert.match(use, /Store\.setOfflineMode\(this, true\)/);
  assert.match(use, /startActivity\(Intent\(this, MainActivity::class\.java\)/);
  // Connected from the setup screen: to the server, not held offline.
  assert.match(body(connect, "private fun tryConnect("), /Store\.setServer\(this, address\)\s+Store\.setOfflineMode\(this, false\)/);
});

test("the setup screen is Mandarin's own: its theme, serif and Settings' fields and buttons, no Android widgets", () => {
  const connect = read("ConnectActivity.kt");
  assert.match(connect, /setContent \{ MandarinTheme \{ ConnectScreen\(/);
  assert.doesNotMatch(connect, /android\.widget\./, "no plain Android widgets");
  const screen = read("ConnectScreen.kt");
  assert.match(screen, /Text\("Mandarin", [^\n]*fontFamily = youngSerif/);
  assert.match(screen, /decorationBox = \{ inner -> FieldBox\(/);
  assert.match(screen, /PrimaryButton\(if \(s\.busy\) "Connecting…" else "Connect"/);
  // The app's alone: the shell's, with its reason, as the page has no such screen to be kept the same as.
  assert.match(fs.readFileSync(path.join(__dirname, "..", "docs/specs/screens.json"), "utf8"), /"android\/app\/src\/main\/java\/com\/musicd\/server\/android\/ConnectScreen\.kt": "the app's setup screen/);
  assert.match(screen, /background\(paletteColor\(Palette\.BG\)\)/);
});

test("with no server but the phone's music, the app opens, offline, with no sign-in", () => {
  const create = body(read("MainActivity.kt"), "override fun onCreate(");
  assert.match(create, /val phoneOnly = Store\.phoneOnly\(this\)/);
  assert.match(create, /intent\?\.action == ACTION_CHANGE_SERVER \|\| \(Store\.server\(this\) == null && !phoneOnly\)/);
  assert.match(create, /if \(!phoneOnly && Store\.token\(this\) == null\)/);
  // The reach goes offline for it, and to the setup screen once Offline mode is switched off with no server.
  assert.match(body(read("ServerReach.kt"), "fun go()"), /if \(Store\.server\(a\) == null && !Store\.offlineMode\(a\)\) return a\.openConnect\(\)/);
  // The phone's player plays it: it starts with no sign-in for the phone's music.
  assert.match(read("PhonePlayerService.kt"), /if \(Store\.token\(context\) == null && !Store\.phoneOnly\(context\)\) return/);
});
