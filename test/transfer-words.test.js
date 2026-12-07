"use strict";
/*
 * The queue's handover in the same words and with the same defaults everywhere (bug list item 570): the page's Audio
 * Devices (public/app/transfer-prefs.js) and the Android app's (core Handover.WORDS, SettingsTransfer.kt) say each
 * switch and note alike, as the owner named them after Mallard; and the switches start as the server starts them
 * (TransferPrefs in server/Mandarin.Server/Playback/Handover.cs): Transfer Queue on, Stop Transfer Zone Playing off,
 * Away from Home Transfer Queue on, the Default Home Zone the last zone that played.
 */
const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const path = require("path");

const ROOT = path.join(__dirname, "..");
const read = (f) => fs.readFileSync(path.join(ROOT, f), "utf8");
const WEB = read("public/app/transfer-prefs.js");
const KT = read("android/core/src/main/kotlin/com/musicd/server/client/Handover.kt");
const CS = read("server/Mandarin.Server/Playback/Handover.cs");

/** The entries of the block that opens with [open], each `"key" <sep> "text",` on a line of its own. */
function words(src, open, sep) {
  const at = src.indexOf(open);
  assert.ok(at >= 0, "no " + open);
  const out = {};
  for (const line of src.slice(at + open.length).split("\n")) {
    const t = line.trim();
    if (/^[)}]/.test(t)) break;
    const m = t.match(new RegExp('^"([^"]+)"\\s*' + sep + '\\s*"((?:[^"\\\\]|\\\\.)*)",?$'));
    if (m) out[m[1]] = m[2];
  }
  return out;
}

const web = words(WEB, "const WORDS = {", ":");
const app = words(KT, "val WORDS: Map<String, String> = mapOf(", "to");

test("the page and the app say the handover's switches and notes in the same words", () => {
  assert.ok(Object.keys(web).length >= 13, "the page's words: " + Object.keys(web).join(", "));
  assert.deepStrictEqual(app, web);
});

test("the switches are called what the owner called them, and none starts anything playing", () => {
  assert.equal(web.out, "Transfer Queue (last playing zone)");
  assert.equal(web.stop, "Stop Transfer Zone Playing");
  assert.equal(web.in, "Away from Home Transfer Queue");
  assert.equal(web.home, "Default Home Zone");
  assert.equal(web.last, "Last playing zone");
  for (const [k, v] of Object.entries(web)) {
    assert.ok(!/starts playing/i.test(v), k + ": " + v);
    if (k.includes(".")) assert.ok(v.length <= 58, k + " is longer than a phone's line: " + v.length);
  }
  assert.match(web.info, /Mandarin/);
  assert.doesNotMatch(web.info, /Mallard|Lyrion|plugin/);
  assert.match(web.info, /server keeps these settings, so the web page and every phone share them/);
});

test("the switches start as the server starts them: out on, stop off, in on, the last zone that played", () => {
  assert.match(CS, /record TransferPrefs\(bool Out = true, bool StopHome = false, bool In = true, string HomeRoom = ""\)/);
  assert.match(WEB, /let p = \{ out: true, stopHome: false, in: true, homeRoom: "" \};/);
  assert.match(KT, /data class Prefs\(val out: Boolean = true, val stopHome: Boolean = false, val back: Boolean = true, val homeRoom: String = ""\)/);
  assert.match(KT, /j\.optBoolean\("out", true\), j\.optBoolean\("stopHome", false\), j\.optBoolean\("in", true\), j\.optString\("homeRoom", ""\)/);
  assert.match(WEB, /out: j\.out !== false, stopHome: j\.stopHome === true, in: j\.in !== false/);
});
