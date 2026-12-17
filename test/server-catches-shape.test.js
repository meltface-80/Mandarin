"use strict";
/*
 * What the server can't be made to meet from outside (bug list item 643), held by its source's shape:
 *   - a kept DSD making (Upsample/Warm.cs) is waited for, up to two seconds, outside the lock every other making
 *     takes, never inside it;
 *   - a conversion's end (Transcoder.cs Ended, and the Prune it runs) runs on Exited's thread, where an error not
 *     caught ends the server: a folder's permissions changed (UnauthorizedAccessException) is caught as a file's
 *     error is (the tests run as root, which no permission stops);
 *   - a folder's watcher made but not started (the system's limit of watches) is let go (Watcher.cs Add).
 */
const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const path = require("path");

const src = f => fs.readFileSync(path.join(__dirname, "..", "server", "Mandarin.Server", f), "utf8");

/* Each body of `lock (Gate)` in [s]: its braces' contents, or its one statement. */
function lockBodies(s) {
  const out = [];
  for (let i = s.indexOf("lock (Gate)"); i >= 0; i = s.indexOf("lock (Gate)", i + 1)) {
    let j = i + "lock (Gate)".length;
    while (/\s/.test(s[j])) j++;
    if (s[j] !== "{") { out.push(s.slice(j, s.indexOf(";", j) + 1)); continue; }
    let depth = 0, k = j;
    for (; k < s.length; k++) { if (s[k] === "{") depth++; else if (s[k] === "}" && --depth === 0) break; }
    out.push(s.slice(j, k + 1));
  }
  return out;
}

/* The body of the method declared by [signature] in [s]. */
function method(s, signature) {
  const at = s.indexOf(signature);
  assert.ok(at >= 0, signature + ": there");
  let depth = 0, k = s.indexOf("{", at);
  const from = k;
  for (; k < s.length; k++) { if (s[k] === "{") depth++; else if (s[k] === "}" && --depth === 0) break; }
  return s.slice(from, k + 1);
}

test("a kept making is waited for outside the lock", () => {
  const warm = src("Upsample/Warm.cs");
  const bodies = lockBodies(warm);
  assert.ok(bodies.length >= 4, "the lock's bodies found");
  for (const b of bodies) {
    assert.doesNotMatch(b, /WaitForExit|\bKill\(|\bEnd\(/, "waited for inside the lock: " + b.trim().slice(0, 80));
  }
  assert.match(method(warm, "private static void End("), /WaitForExit\(2000\)/, "the waiting is End's");
});

test("a conversion's end catches a permissions error as a file's", () => {
  const t = src("Transcoder.cs");
  for (const sig of ["private static void Ended(", "internal static void Prune("]) {
    const body = method(t, sig);
    assert.doesNotMatch(body, /catch \(IOException\)/, sig + ": an IOException alone caught");
    assert.match(body, /UnauthorizedAccessException/, sig + ": a permissions error caught");
  }
});

test("a watcher not started is let go", () => {
  const add = method(src("Watcher.cs"), "private void Add(");
  const caught = add.slice(add.indexOf("catch ("));
  assert.match(caught.slice(0, caught.indexOf("return;")), /w\?\.Dispose\(\)/, "disposed where it failed to start");
});
