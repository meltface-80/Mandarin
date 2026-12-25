"use strict";
/*
 * The DSP section folded while DSP is off (item 693): a device's page shows the DSP switch and its note alone; the
 * headphone profile, the parametric EQ, Add band, the headroom, Save and the room correction show once it is on.
 */
const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const path = require("path");

const DIR = path.join(__dirname, "..", "android/app/src/main/java/com/musicd/server/android");
const read = f => fs.readFileSync(path.join(DIR, f), "utf8");

test("DSP off: its switch and note alone; the rest once it is on", () => {
  const dsp = read("SettingsDsp.kt");
  const at = s => { const i = dsp.indexOf(s); assert.ok(i > 0, s + " on the page"); return i; };
  const fold = at("if (!d.dspOn) return@Block");
  assert.ok(at('parity("settings-device.dsp"') < fold && at("DeviceNote(d.dspNote") < fold, "the switch and its note before the fold");
  for (const s of ['CapGroup("Headphones"', 'CapGroup("Parametric EQ', '"settings-device.band-add"', 'CapGroup("Headroom"', '"settings-device.save"'])
    assert.ok(at(s) > fold, s + " folded away while off");
  assert.equal(dsp.match(/return@Block/g).length, 1, "one fold");
  assert.match(read("SettingsDevice.kt"), /if \(d\.showRoomCorrection && d\.dspOn\) RoomCorrection\(/, "the room correction folded with it");
});
