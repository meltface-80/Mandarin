// @ts-check
"use strict";
/*
 * The Android app's dead code from the audit (item 648), held gone. The WebView went with item 111, and the bridges
 * it called (window.MusicdDownloads, MusicdUsb, MusicDShare) became the native screens' own classes; what only the
 * page asked of them, the WebView's annotations, and fields and core functions nothing reads went with this item, and
 * (the owner's choice) core functions only one line of a broader test used, with that line.
 * Kept by the owner's choice: the USB device chooser's leftovers (UsbBridge.setDevice, Store.setUsbDevice,
 * UsbView.chosenDevice), the way to choose between several USB audio devices.
 */
const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const path = require("path");

const ANDROID = path.join(__dirname, "..", "android");
const APP = path.join(ANDROID, "app", "src", "main", "java", "com", "musicd", "server", "android");
const CORE = path.join(ANDROID, "core", "src", "main", "kotlin", "com", "musicd", "server", "client");
const read = (/** @type {string} */ dir, /** @type {string} */ name) => fs.readFileSync(path.join(dir, name), "utf8");
const appFiles = fs.readdirSync(APP).filter((n) => n.endsWith(".kt"));

/** The public functions [text] declares at its class's level. */
const funs = (/** @type {string} */ text) => [...text.matchAll(/^ {4}fun ([a-zA-Z]+)\(/gm)].map((m) => m[1]);

test("no WebView annotations or imports left in the app", () => {
  for (const f of appFiles) {
    const s = read(APP, f);
    assert.doesNotMatch(s, /@JavascriptInterface|import android\.webkit\./, f);
  }
});

test("the bridges keep only what the app's screens call", () => {
  const expect = {
    "DownloadsBridge.kt": ["all", "allowAllFiles", "chooseDownloadFolder", "forgetDownloadFolder", "moveDownloads", "settings", "cacheStatus",
      "inTurn", "clearCache", "set", "play", "playLocal", "download", "remove", "open", "retry"],
    "ShareBridge.kt": ["save", "copyImage"],
    "UsbBridge.kt": ["request", "setDirect", "setFixed", "setLimit", "setDsdMode", "setDevice", "diagnostics"]
  };
  for (const [f, want] of Object.entries(expect)) assert.deepEqual(funs(read(APP, f)).sort(), [...want].sort(), f);
  // Each called from another of the app's files, but setDevice (kept by choice).
  const others = (/** @type {string} */ f) => appFiles.filter((n) => n !== f).map((n) => read(APP, n)).join("\n");
  for (const [f, want] of Object.entries(expect)) {
    const rest = others(f);
    for (const name of want) if (name !== "setDevice") assert.match(rest, new RegExp(`\\.${name}\\(`), `${f}: ${name} is called`);
  }
  assert.equal((read(APP, "DownloadsBridge.kt").match(/companion object/g) || []).length, 1, "one companion object (Kotlin allows no more)");
});

test("the USB device chooser's leftovers are kept", () => {
  assert.match(read(APP, "UsbBridge.kt"), /fun setDevice\(key: String\) \{\s+Store\.setUsbDevice\(activity, key\)/);
  assert.match(read(APP, "Store.kt"), /fun setUsbDevice\(/);
  assert.match(read(CORE, "UsbView.kt"), /val chosenDevice: String/);
});

test("fields and core values nothing reads are gone", () => {
  assert.doesNotMatch(read(APP, "PhonePlayerService.kt"), /serverInReach/);
  assert.doesNotMatch(read(APP, "NativeShell.kt"), /sheetsClosed/);
  assert.doesNotMatch(read(CORE, "Shell.kt"), /MT_EDGE/);
  assert.doesNotMatch(read(CORE, "DevicePage.kt"), /val SOURCE = /);
  assert.doesNotMatch(read(CORE, "Settings.kt"), /SETUP_DESC/);
});

test("core functions only a test's one line used are gone, with that line (the owner's choice)", () => {
  const gone = { "ShelfPlaying.kt": ["sendOrder", "tracksSaid"], "DownloadSettings.kt": ["settingsDesc", "albumsDesc"], "SetupSettings.kt": ["prefsWith"],
    "AlbumVersions.kt": ["MAKE_MAIN", "addWords", "removeWords"], "TimeMachine.kt": ["tilesWith", "tilesMoved"], "ServiceSettings.kt": ["pendingCode"] };
  const tests = path.join(ANDROID, "core", "src", "test", "kotlin", "com", "musicd", "server", "client");
  const everything = [APP, CORE, tests].flatMap((d) => fs.readdirSync(d).filter((n) => n.endsWith(".kt")).map((n) => read(d, n))).join("\n");
  for (const [f, names] of Object.entries(gone)) for (const n of names) {
    assert.doesNotMatch(read(CORE, f), new RegExp(`\\b${n}\\b`), `${f}: ${n}`);
    assert.doesNotMatch(everything, new RegExp(`\\b${n}\\b`), `${n} used nowhere`);
  }
});
