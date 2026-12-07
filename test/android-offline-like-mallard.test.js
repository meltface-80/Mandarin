"use strict";
/*
 * Offline like Mallard (bug list item 571). Two things the sibling app did that the Android app didn't:
 *  - Offline mode switched on by itself: offline because the server can't be reached, and still not found three
 *    minutes later (looks made on screen; one off screen, or coming back on screen, starts the three minutes again),
 *    Offline mode is switched on as from the side menu, and the server is looked for no more until it is switched off.
 *    The rule is core's OfflineAuto (OfflineAutoTest); here, ServerReach keeping it.
 *  - "Offline", said for a moment: a row of the side menu that needs the server (Qobuz, Tidal, Pitchfork, History,
 *    Rescan library, Export library) tapped offline says so, the menu left open, instead of opening on nothing or
 *    failing. The rows are core's Menu.offlineStops (MenuTest); the page does the same (offline-menu-toast.test.js).
 */
const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const path = require("path");

const APP = path.join(__dirname, "..", "android/app/src/main/java/com/musicd/server/android");
const read = f => fs.readFileSync(path.join(APP, f), "utf8");
/** A function's body, from its line to the next one at its indent closing it. */
const body = (src, from, indent = "    ") => {
  const i = src.indexOf(from); assert.ok(i >= 0, from);
  const j = src.indexOf("\n" + indent + "}\n", i); assert.ok(j > i, from + " ends");
  return src.slice(i, j);
};

test("offline because the server can't be reached, the three minutes are counted; online or Offline mode, not", () => {
  const reach = read("ServerReach.kt");
  assert.match(reach, /private val auto = OfflineAuto\(\)/);
  assert.match(body(reach, "private fun goOffline()"), /if \(Store\.offlineMode\(a\)\) auto\.reset\(\) else auto\.lost\(SystemClock\.elapsedRealtime\(\)\)/);
  assert.match(body(reach, "fun go()"), /OfflineNow\.goOnline\(Store\.playRoom\(a\)\)\s+auto\.reset\(\)/, "online: nothing counted");
  assert.match(body(reach, "fun resumed()"), /if \(offline\) \{\s+\/\/[^\n]*\n\s+auto\.restart\(SystemClock\.elapsedRealtime\(\)\)/, "back on screen, the three minutes start again");
});

test("each look that misses is counted, on screen or not; three minutes of them switch Offline mode on", () => {
  const reach = read("ServerReach.kt");
  const watch = body(reach, "private val serverWatch = object : Runnable {");
  // No network at all is the server not reached too (Mallard's looks miss then); the look that missed, likewise.
  assert.match(watch, /if \(!Away\.hasNetwork\(a\)\) \{ waitOver\(\); if \(missedLong\(\)\) return; main\.postDelayed\(this, 10_000\); return \}/);
  assert.match(watch, /if \(back\) \{[^\n]*go\(\) \} else if \(!missedLong\(\)\) main\.postDelayed\(this,/);
  const missed = body(reach, "private fun missedLong()");
  assert.match(missed, /if \(!auto\.looked\(false, SystemClock\.elapsedRealtime\(\), onScreen\)\) return false/, "trusted only on screen");
  assert.match(missed, /AppLog\.line\("REACH", "the server not found for three minutes more: Offline mode switched on", anomaly = true\)/);
  // As the side menu's switch does it: kept, and the app told (the screens onto the phone's music, the looks stopped).
  assert.match(missed, /Store\.setOfflineMode\(a, true\)\s+a\.offlineModeChanged\(\)\s+return true/);
  // Offline mode on: the server isn't looked for (as before), so nothing more is counted.
  assert.match(watch, /if \(Store\.offlineMode\(a\)\) \{ waitOver\(\); return \}/);
});

test("offline, a menu row that needs the server says Offline and the menu stays open", () => {
  const menu = read("MenuDrawer.kt");
  const tap = body(menu, "internal fun menuTap(", "");
  const said = tap.indexOf("if (offlineSays(context, what)) return");
  assert.ok(said > 0, "menuTap asks first");
  assert.ok(said < tap.indexOf("NativeShell.menuOpen.value = false"), "before the menu is closed");
  const says = body(menu, "private fun offlineSays(", "");
  assert.match(says, /if \(!Menu\.offlineStops\(what, OfflineNow\.on\)\) return false/);
  assert.match(says, /Toast\.makeText\(context, Menu\.OFFLINE, Toast\.LENGTH_SHORT\)\.show\(\)/);
  // Rescan library and Export library aren't menuTap's: theirs ask too.
  assert.match(menu, /onRescan = \{ if \(!offlineSays\(context, "rescan"\)\) \{ onClose\(\); rescan\(context, client, scope\) \} \}/);
  assert.match(menu, /onExport = \{ if \(!offlineSays\(context, "export"\)\) saveAs\.launch\(/);
});
