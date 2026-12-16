// @ts-check
"use strict";
/*
 * A switch on the Android app's Settings pages moves as it is tapped, the server's answer taking its place after,
 * and back where it was if the server refuses (bug list item 200). Before, each waited for the server's answer, so a
 * tap did nothing for a moment: Account's Ask for a sign-in, a device's page, a device's row in Audio (two round
 * trips), the Library Scanner's (item 411: the Album Scanner's and Schedule's), Away from home's, DSP and Downloads. Each site is held to the shape here; what each
 * page shows meanwhile is core SwitchedTest's.
 */
const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const path = require("path");

const APP = path.join(__dirname, "..", "android", "app", "src", "main", "java", "com", "musicd", "server", "android");
const read = (name) => fs.readFileSync(path.join(APP, name), "utf8");

test("Ask for a sign-in moves as it is tapped, and back if refused", () => {
  const src = read("SettingsPanes.kt");
  assert.match(src, /val before = ask\s+ask = before\?\.withOpen\(want\)\s+busy = "ask"/);
  assert.match(src, /\.onFailure \{ ask = before; toast\(/);
});

test("a device's page shows a change at once, the server's answer taking its place; back if refused", () => {
  const src = read("SettingsDevice.kt");
  assert.match(src, /val before = page\s+page = before\?\.with\(body\)\s+val made = ServerWrites\.write \{ c\.patch\(devicePath\(id\), body\) \}/);
  // Refused: back as it was, and why kept on the page (item 390), not cleared by the page read again, and logged.
  assert.match(src, /onSuccess \{ page = DevicePage\(it\); error = ""; refused = "";[\s\S]*?\.onFailure \{\s+page = before\s+refused = com\.musicd\.server\.client\.Failure\.said\(it, "The change wasn't made"\)\s+AppLog\.line\("devices", [^\n]*anomaly = true\)/);
  assert.match(src, /if \(refused\.isNotEmpty\(\)\) DeviceNote\(refused, [^\n]*danger = true\)/);
  assert.doesNotMatch(src.slice(src.indexOf("suspend fun load()"), src.indexOf("LaunchedEffect(id)")), /refused = ""/, "the page read again leaves it");
});

test("a device's row in Audio moves as it is tapped, the list read again after; back if refused", () => {
  const src = read("SettingsAudio.kt");
  assert.match(src, /val before = list\s+list = before\?\.withEnabled\(r\.id, on\)\s+val made = ServerWrites\.write \{ c\.patch\(devicePath\(r\.id\), JSONObject\(\)\.put\("enabled", on\)\) \}/);
  // Refused: back as it was, and why kept (item 390): the list read again after cleared the error at once before.
  assert.match(src, /\.onFailure \{\s+list = before\s+refused = com\.musicd\.server\.client\.Failure\.said\(it, "The change wasn't made"\)\s+AppLog\.line\("devices", [^\n]*anomaly = true\)\s+\}\s+busy = false; load\(\)/);
  assert.match(src, /if \(refused\.isNotEmpty\(\)\) ListNote\(refused, [^\n]*danger = true\)/);
});

test("the Album Scanner's switch and Schedule's move as they are tapped; back if refused (item 411)", () => {
  const src = read("SettingsScanner.kt");
  assert.match(src, /val before = k\.scan\s+k\.scan = Scanner\.withScanner\(before, patch\)\s+val made = ServerWrites\.write \{ c\.post\(SCANNER, patch\) \}/);
  assert.match(src, /\.onFailure \{ k\.scan = before; k\.err = /);
  const sections = read("ScannerSections.kt");
  assert.match(sections, /setScanner\(k, client, scope, JSONObject\(\)\.put\("on", !on\)\)/, "the Album Scanner's switch");
  assert.match(sections, /setScanner\(k, client, scope, JSONObject\(\)\.put\("schedule", !on\)\)/, "Schedule's");
});

test("Built-in Tailscale moves as it is tapped; back if refused", () => {
  const src = read("SettingsAway.kt");
  assert.match(src, /val before = st\s+if \(what == "enable"\) st = before\?\.copy\(enabled = body\.optBoolean\("on"\)\)/);
  assert.match(src, /\.onFailure \{ st = before; err = /);
});

test("Downloads' switches and lists show the change at once, then read back from the bridge", () => {
  assert.match(read("SettingsDownloads.kt"), /fun set\(key: String, value: String\) \{ settings = settings\?\.with\(key, value\); bridge\.inTurn\(\{ it\.set\(key, value\) \}\) \{ reads\+\+ \} \}/);
});

test("DSP's switch goes through the device page's patch, so it moves at once too", () => {
  assert.match(read("SettingsDsp.kt"), /fun save\(on: Boolean\) \{ onPatch\(JSONObject\(\)\.put\("dsp", draft\.setting\(on\)\)/);
});
