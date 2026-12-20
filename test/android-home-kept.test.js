"use strict";
/*
 * Home is the Android app's first screen and stays under every other (bug list item 115): the side menu's items opened
 * from Home popped Home itself (its "every screen over Home closed" found none to close, and then closed the one on
 * screen, Home), so Settings, Listen later and the rest were opened with nothing under them and their ✕ and ‹ did
 * nothing. Every way back to Home now goes through one step that never pops it.
 */
const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const path = require("path");

const APP = path.join(__dirname, "..", "android/app/src/main/java/com/musicd/server/android");
const read = f => fs.readFileSync(path.join(APP, f), "utf8");
const all = () => fs.readdirSync(APP).filter(f => f.endsWith(".kt")).map(f => [f, read(f)]);

test("nothing pops Home when it finds no screen over it", () => {
  for (const [f, src] of all()) {
    assert.doesNotMatch(src, /if \(!\s*\w+\??\.popBackStack\(ShellRoute\.HOME, false\)\)\s*\w+\??\.popBackStack\(\)/, f);
  }
});

test("Settings' Pitchfork and the row's buttons go back to Home through the one step that keeps it", () => {
  const routes = read("ShellRoutes.kt");
  const step = routes.slice(routes.indexOf("internal fun toHome("), routes.indexOf("\n}\n", routes.indexOf("internal fun toHome(")));
  assert.match(step, /if \(nav\.popBackStack\(ShellRoute\.HOME, false\) \|\| nav\.currentDestination\?\.route == ShellRoute\.HOME\) return/);
  assert.match(step, /nav\.navigate\(ShellRoute\.home\(/, "a stack without Home gets it back");
  assert.doesNotMatch(step, /nav\.popBackStack\(\)/);
  // Since item 199 the menu's items (Settings' since item 670) and the row's buttons open their screen over Home in one
  // navigation (overHome): Home got back if the stack lost it, then popUpTo(HOME), never inclusive, so Home stays
  // under the screen opened; nothing in either taps popBackStack, and nothing navigates past that one step.
  const over = routes.slice(routes.indexOf("internal fun overHome("), routes.indexOf("\n}\n", routes.indexOf("internal fun overHome(")));
  assert.match(over, /if \(runCatching \{ nav\.getBackStackEntry\(ShellRoute\.HOME\) \}\.isFailure\) toHome\(nav\)/, "a stack without Home gets it back first");
  assert.match(over, /nav\.navigate\(route\) \{ popUpTo\(ShellRoute\.HOME\) \}/);
  assert.doesNotMatch(over, /inclusive = true|popBackStack\(/, "Home is never popped");
  const acts = read("SettingsActions.kt");
  const tap = acts.slice(acts.indexOf("internal fun settingsTap("), acts.indexOf("\n}\n", acts.indexOf("internal fun settingsTap(")));
  // No Shelf since item 653.
  assert.doesNotMatch(tap, /openShelf|"shelf"/);
  assert.match(tap, /if \(what == "pitchfork"\) overHome\(nav, ShellRoute\.pitchfork\(/);
  assert.doesNotMatch(tap, /popBackStack\(|nav\.navigate\(/, "Pitchfork goes through overHome");
  const row = routes.slice(routes.indexOf("internal fun navTap("), routes.indexOf("\n}\n", routes.indexOf("internal fun navTap(")));
  assert.match(row, /"home" -> \{ toHome\(nav\); NativeShell\.landHome\(\) \}/);
  assert.doesNotMatch(row, /"library"|"artists"/, "the Library and Artists are Home's icons, not the row's (item 656)");
  assert.match(row, /"search" -> \{ SearchKept\.reset\(""\); overHome\(nav, ShellRoute\.search\(/);
  assert.doesNotMatch(row, /"shelf"/, "no Shelf on the row (item 653)");
  // The row's Settings opens over Home in the one step (item 670: in the side menu's place, one screen).
  assert.match(row, /"settings" -> overHome\(nav, ShellRoute\.settings\(\)\)/);
  assert.doesNotMatch(row, /"menu"|menuOpen/, "no side menu");
  assert.doesNotMatch(row, /popBackStack\(|nav\.navigate\(/);
});
