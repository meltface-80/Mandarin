"use strict";
/*
 * The Android app finds its server by itself (item 655): the connect screen looks as it opens (ServerLook: SlimProto's
 * discovery broadcast, else the phone's /24 on Mandarin's port), connects by itself to the one it finds, lists several,
 * and offers the address to type only as a fallback, with no port box; a server that has moved on the home network
 * (another address from the router) is found again by its id and gone to (ServerReach.rehome).
 */
const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const path = require("path");

const DIR = path.join(__dirname, "..", "android/app/src/main/java/com/musicd/server/android");
const read = f => fs.readFileSync(path.join(DIR, f), "utf8");

test("the connect screen looks by itself, and connects to the one it finds", () => {
  const c = read("ConnectActivity.kt");
  assert.match(c, /setContentView\(scroll\)\s*lookAround\(\)/, "as it opens");
  assert.match(c, /val list = ServerLook\.look\(last\)/);
  assert.match(c, /1 -> tryConnect\(list\[0\]\.address\)/);
  assert.match(c, /text = "Type its address instead"/);
  assert.doesNotMatch(c, /portBox|label\("Port"\)/, "no port to type");
  assert.match(c, /ServerAddress\.parse\(hostBox\.text\.toString\(\), ""\)/, "a typed address's own port, else Mandarin's");
});

test("the broadcast is SlimProto's discovery, the answers checked, the /24 asked where none comes", () => {
  const l = read("ServerLook.kt");
  assert.match(l, /DatagramPacket\(q, q\.size, a, ServerSearch\.PORT\)/);
  assert.match(l, /ServerSearch\.parse\(p\.data, p\.length\)/);
  assert.match(l, /Finder\.find\(hosts\)/);
  assert.match(l, /ServerSearch\.choose\(look\(lastPort\)\.map \{ it\.address to it\.id \}, id\)/);
});

test("a server moved on the home network is found again by its id", () => {
  const r = read("ServerReach.kt");
  assert.match(r, /if \(!ok && mine == seq && rehome\(\)\) return@execute/);
  assert.match(r, /if \(Store\.isAway\(a\) \|\| Net\.localIpv4\(\)\.isEmpty\(\)\) return false/, "at home only");
  assert.match(r, /Store\.setServer\(a, now\)\s*Store\.setServerId\(a, id\)/);
});
