"use strict";
/*
 * Item 667: after item 655 the app could sign itself out and stay on 127.0.0.1:34500 (away, over its own Tailscale) on
 * the home Wi-Fi. A server found at another address was gone to with Store.setServer, which forgot this phone's
 * sign-in (kept for one address) and its id; and the connect screen kept the id it had, so a home server answering
 * with another id was taken for another server, and the phone went away again. Now a move keeps both, a move is
 * followed only to the server with the id kept, and a server picked on the connect screen is home, with the id it
 * answers with now. Connect is not held while the look is out, and a look that ends after a pick doesn't override it.
 */
const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const path = require("path");

const DIR = path.join(__dirname, "..", "android/app/src/main/java/com/musicd/server/android");
const read = f => fs.readFileSync(path.join(DIR, f), "utf8");
const fn = (src, name) => {
  const at = src.indexOf(`fun ${name}(`);
  assert.ok(at >= 0, `${name} is there`);
  const open = src.indexOf("{", src.indexOf(")", at));
  let depth = 0;
  for (let i = open; i < src.length; i++) {
    if (src[i] === "{") depth++;
    else if (src[i] === "}" && --depth === 0) return src.slice(at, i + 1);
  }
  throw new Error(`${name} has no end`);
};

test("a server that moved keeps this phone's sign-in and its id", () => {
  const store = read("Store.kt");
  const move = fn(store, "moveServer");
  assert.match(move, /val token = token\(context\)[\s\S]*setServer\(context, address\)[\s\S]*if \(token != null\) setToken\(context, token\)/,
    "the sign-in read before the address changes, and kept for the new one");
  assert.match(move, /if \(id != null\) setServerId\(context, id\)/);
  const rehome = fn(read("ServerReach.kt"), "rehome");
  assert.match(rehome, /Store\.moveServer\(a, now\)/);
  assert.doesNotMatch(rehome, /Store\.setServer\(/, "setServer alone forgets the sign-in");
});

test("a move is followed only to the server answering with the id kept", () => {
  const look = read("ServerLook.kt");
  assert.match(fn(look, "moved"), /if \(id == null\) null else ServerSearch\.moveTo\(was, id,/);
});

test("a server picked on the connect screen is home, with the id it answers with now", () => {
  const store = read("Store.kt");
  const choose = fn(store, "chooseServer");
  assert.match(choose, /setServer\(context, address\)/);
  assert.match(choose, /if \(id != null\) setServerId\(context, id\)/);
  assert.match(choose, /setAway\(context, false\)/);
  const c = read("ConnectActivity.kt");
  const connect = fn(c, "tryConnect");
  assert.match(connect, /val id = if \(result\.isSuccess\) ServerLook\.idOf\(address\) else null/);
  assert.match(connect, /Store\.chooseServer\(this, address, id\)/);
  assert.doesNotMatch(connect, /Store\.setServer\(/);
});

test("Connect goes while the look is out, and the look's end doesn't override a pick", () => {
  const c = read("ConnectActivity.kt");
  const look = fn(c, "lookAround");
  assert.doesNotMatch(look, /setBusy\(true/, "the look holds Look again alone, not Connect");
  assert.match(look, /again\.isEnabled = false/);
  assert.match(look, /if \(picked\) return@post/);
  assert.match(fn(c, "tryConnect"), /if \(byHand\) picked = true[\s\S]*Thread \{/, "a pick is its own thread, not queued behind the look");
});
