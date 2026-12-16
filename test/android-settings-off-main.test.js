"use strict";
/*
 * Settings → Downloads' changes made off the main thread, one after another (item 640). Clear cache deleted up to
 * gigabytes of tracks on the main thread, Wi-Fi only read every downloaded album's file there, and a smaller cache
 * size trimmed it there: the app stood still meanwhile, or Android said it wasn't answering. Now each runs on a thread
 * of its own, in the order asked (Wi-Fi only on then off, quickly, ends off), the page read again once it is done.
 */
const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const path = require("path");

const DIR = path.join(__dirname, "..", "android", "app", "src", "main", "java", "com", "musicd", "server", "android");
const PAGE = fs.readFileSync(path.join(DIR, "SettingsDownloads.kt"), "utf8");
const BRIDGE = fs.readFileSync(path.join(DIR, "DownloadsBridge.kt"), "utf8");

test("Downloads' settings and Clear cache go through the bridge's own thread, never straight from a tap (item 640)", () => {
  assert.doesNotMatch(PAGE, /bridge\.set\(key, value\); reads\+\+/, "a change no longer made on the main thread");
  assert.doesNotMatch(PAGE, /bridge\.clearCache\(\); reads\+\+/, "nor Clear cache");
  assert.match(PAGE, /bridge\.inTurn\(\{ it\.set\(key, value\) \}\) \{ reads\+\+ \}/, "a change made in turn, read again after");
  assert.match(PAGE, /bridge\.inTurn\(\{ it\.clearCache\(\) \}\) \{ reads\+\+ \}/, "Clear cache made in turn, read again after");
});

test("one thread for them all, so they're made in the order asked; the page told on the main thread (item 640)", () => {
  assert.match(BRIDGE, /Executors\.newSingleThreadExecutor/, "a single thread");
  const inTurn = BRIDGE.match(/fun inTurn\([^)]*\)[^{]*\{([\s\S]*?)\n {4}\}/);
  assert.ok(inTurn, "DownloadsBridge.inTurn is there");
  assert.match(inTurn[1], /runOnUiThread/, "what comes after, on the main thread");
});
