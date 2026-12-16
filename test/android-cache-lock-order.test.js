"use strict";
/*
 * The phone's track cache: its two locks always taken in the same order (item 639). Media3's SimpleCache holds its own
 * lock (its methods are synchronized on it) while it tells the evictor of a span added, removed or touched, so a
 * loader thread takes the cache's lock and then the evictor's. A smaller limit chosen in Settings trimmed the cache
 * from the main thread taking the evictor's lock first and then the cache's (removeSpan): the two threads could each
 * hold one lock and wait for the other, the app frozen (ANR). Now a trim takes the cache's lock first, as the cache does.
 */
const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const path = require("path");

const SRC = fs.readFileSync(path.join(__dirname, "..", "android", "app", "src", "main", "java", "com", "musicd", "server", "android", "StreamCache.kt"), "utf8");

test("a trim takes the cache's lock before the evictor's, as the cache's own calls do (item 639)", () => {
  const trim = SRC.match(/fun trim\(cache: Cache\)([^\n]*(?:\n(?! {8}(?:@|fun |companion))[^\n]*)*)/);
  assert.ok(trim, "LruEvictor.trim is there");
  assert.match(trim[1], /synchronized\(cache\)\s*\{\s*evict\(cache, 0\)\s*\}/, "evict run inside the cache's lock");
});

test("nothing else of the evictor's reaches into the cache from outside its callbacks (item 639)", () => {
  // The callbacks (onStartFile, onSpanAdded/Removed/Touched) are called by the cache, its lock held; trim is the one
  // way in from outside. Another public way to evict would need the same order.
  const outside = [...SRC.matchAll(/^ {8}fun (\w+)\(cache: Cache/gm)].map(m => m[1]);
  assert.deepEqual(outside, ["trim"]);
});
