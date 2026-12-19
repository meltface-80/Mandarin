"use strict";
/*
 * The phone's media service plays only what the app offers (item 641). It is open to every controller (the lock
 * screen, Bluetooth, Android Auto, a watch, widgets), and any app on the phone is one. An album the app offers
 * (dl:<id>, sv:<id>) is played as before; anything else was handed to Media3's own handling, which plays whatever
 * address an item carries, and the player sends the phone's sign-in with every request: another app could have the
 * token sent to an address of its own. Now an item the app doesn't offer is refused, set or added.
 */
const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const path = require("path");

const DIR = path.join(__dirname, "..", "android", "app", "src", "main", "java", "com", "musicd", "server", "android");
const SRC = fs.readFileSync(path.join(DIR, "PhonePlayerService.kt"), "utf8");
const lib = SRC.slice(SRC.indexOf("private inner class Library"), SRC.indexOf("private fun children("));

test("an item the app doesn't offer is refused, never played by Media3's own handling (item 641)", () => {
  assert.ok(lib.length > 0, "the media library callback is there");
  assert.doesNotMatch(lib, /super\.onSetMediaItems|super\.onAddMediaItems/, "nothing handed on to play an address of its own");
  assert.match(lib, /else -> return KnownItems\.refused\(\)/, "set: anything but dl:/sv: refused");
  assert.match(lib, /override fun onAddMediaItems\([^)]*\)[^=]*= KnownItems\.refused\(\)/, "added: refused");
});

test("the app's own albums still played as before (item 641)", () => {
  assert.match(lib, /id\.startsWith\(LOCAL\) ->/);
  assert.match(lib, /id\.startsWith\(SERVER\) ->/);
  const known = fs.readFileSync(path.join(DIR, "KnownItems.kt"), "utf8");
  assert.match(known, /fun <T> refused\(\): ListenableFuture<T> = Futures\.immediateFailedFuture\(/);
});
