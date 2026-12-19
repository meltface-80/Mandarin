"use strict";
/*
 * The queue's handover in the owner's words and with the server's defaults (bug list item 570): the Android app's
 * Audio Devices (core Handover.WORDS, SettingsTransfer.kt) says each switch and note as the owner named them after
 * Mallard; and the switches start as the server starts them
 * (TransferPrefs in server/Mandarin.Server/Playback/Handover.cs): Transfer Queue on, Stop Transfer Zone Playing off,
 * Away from Home Transfer Queue on, the Default Home Zone the last zone that played.
 */
const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const path = require("path");

const ROOT = path.join(__dirname, "..");
const read = (f) => fs.readFileSync(path.join(ROOT, f), "utf8");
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

const app = words(KT, "val WORDS: Map<String, String> = mapOf(", "to");

test("the switches are called what the owner called them, and none starts anything playing", () => {
  assert.equal(app.out, "Transfer Queue (last playing zone)");
  assert.equal(app.stop, "Stop Transfer Zone Playing");
  assert.equal(app.in, "Away from Home Transfer Queue");
  assert.equal(app.home, "Default Home Zone");
  assert.equal(app.last, "Last playing zone");
  for (const [k, v] of Object.entries(app)) {
    assert.ok(!/starts playing/i.test(v), k + ": " + v);
    if (k.includes(".")) assert.ok(v.length <= 58, k + " is longer than a phone's line: " + v.length);
  }
  assert.match(app.info, /Mandarin/);
  assert.doesNotMatch(app.info, /Mallard|Lyrion|plugin/);
  assert.match(app.info, /server keeps these settings, so every phone and tablet shares them/);
});

test("the switches start as the server starts them: out on, stop off, in on, the last zone that played", () => {
  assert.match(CS, /record TransferPrefs\(bool Out = true, bool StopHome = false, bool In = true, string HomeRoom = ""\)/);
  assert.match(KT, /data class Prefs\(val out: Boolean = true, val stopHome: Boolean = false, val back: Boolean = true, val homeRoom: String = ""\)/);
  assert.match(KT, /j\.optBoolean\("out", true\), j\.optBoolean\("stopHome", false\), j\.optBoolean\("in", true\), j\.optString\("homeRoom", ""\)/);
});
