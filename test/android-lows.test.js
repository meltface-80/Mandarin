// @ts-check
"use strict";
/*
 * The Android app, the rest of the audit's (item 647), held to its shape here (the app isn't built in these tests;
 * core's parts are tested in core: ReleaseTest.checkableOnlyWithItsSha256, FreshIndexTest):
 *   - Android's cloud backup leaves the downloaded albums out (gigabytes, over its 25 MB, when it makes none at all), and
 *     so does a move to a new phone, device to device;
 *   - an app update is installed only with its APK's SHA-256 beside it, and checked against it;
 *   - Update tapped while the start-up lookup runs waits for that lookup, rather than "Couldn't reach GitHub";
 *   - the USB DAC's permission answer comes to a receiver no other app can send to;
 *   - the downloads' index rebuilt in the background is kept only if no change came while it was built.
 * (The player's token read as each stream opens: test/android-token-guarded.test.js.)
 */
const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const path = require("path");

const MAIN = path.join(__dirname, "..", "android", "app", "src", "main");
const APP = path.join(MAIN, "java", "com", "musicd", "server", "android");
const read = (/** @type {string} */ name) => fs.readFileSync(path.join(APP, name), "utf8");

test("the cloud backup and a move to a new phone leave the downloaded albums out", () => {
  const rules = fs.readFileSync(path.join(MAIN, "res", "xml", "data_extraction_rules.xml"), "utf8");
  const cloud = rules.slice(rules.indexOf("<cloud-backup>"), rules.indexOf("</cloud-backup>"));
  const transfer = rules.slice(rules.indexOf("<device-transfer>"), rules.indexOf("</device-transfer>"));
  const old = fs.readFileSync(path.join(MAIN, "res", "xml", "backup_rules.xml"), "utf8");
  for (const [what, text] of [["Android 12 and later", cloud], ["a move to a new phone (Android 12 and later)", transfer], ["Android 11 and earlier", old]]) {
    assert.match(text, /<exclude domain="external" path="music\/" \/>/, what + ": the downloads on the phone's storage (getExternalFilesDirs(\"music\"))");
    assert.match(text, /<exclude domain="file" path="music\/" \/>/, what + ": where there is none, the app's own");
  }
  // Where DownloadStore keeps them.
  assert.match(read("DownloadStore.kt"), /getExternalFilesDirs\("music"\)[\s\S]*?File\(c\.filesDir, "music"\)/);
});

test("an update without its checksum is never installed, and one with it always checked", () => {
  const s = read("AppUpdate.kt");
  assert.doesNotMatch(s, /sha256\.isEmpty\(\)|sha256\.isNotEmpty\(\)/, "no way round the check for an update without one");
  assert.match(s, /val ok = runCatching \{ r\.checkable && sha256\(dest\) == r\.sha256 \}/, "an earlier download checked before it is installed");
  assert.match(s, /if \(!r\.checkable\) throw IOException\([^)]*\)\s+\/\/ Only the newest one is kept\.[\s\S]*?fetch\(r\.url, dest\)[^\n]*\n\s+if \(sha256\(dest\) != r\.sha256\) \{/,
    "refused before it is fetched, and what is fetched checked");
});

test("Update tapped while the lookup runs is answered by that lookup", () => {
  const s = read("AppUpdate.kt");
  const look = s.slice(s.indexOf("fun lookup("), s.indexOf("private fun gone("));
  assert.match(look, /if \(looking\) \{ waiting \+= done; return \}/, "one under way: told when it ends");
  assert.doesNotMatch(look, /if \(looking \|\|[^\n]*main\.post\(done\)/, "not answered before the lookup has");
  assert.match(look, /val told = synchronized\(waiting\) \{ looking = false; waiting\.toList\(\)\.also \{ waiting\.clear\(\) \} \}\s+main\.post \{ told\.forEach \{ it\(\) \} \}/,
    "everyone waiting told once it ends");
});

test("the USB DAC's permission answer comes only from this app", () => {
  const s = read("UsbDac.kt");
  const exported = s.slice(s.indexOf("fun start(c: Context)"), s.indexOf("refresh(c)\n    }", s.indexOf("fun start(c: Context)")));
  assert.match(exported, /val f = IntentFilter\(\)\.apply \{ addAction\(UsbManager\.ACTION_USB_DEVICE_ATTACHED\); addAction\(UsbManager\.ACTION_USB_DEVICE_DETACHED\) \}/,
    "the exported receiver hears Android's attach and detach alone (protected: only the system sends them)");
  assert.match(exported, /ContextCompat\.registerReceiver\(c\.applicationContext, permissionReceiver, IntentFilter\(ACTION_PERMISSION\),\s+androidx\.core\.content\.ContextCompat\.RECEIVER_NOT_EXPORTED\)/);
  const answer = s.slice(s.indexOf("private val permissionReceiver"), s.indexOf("fun listen("));
  assert.match(answer, /EXTRA_PERMISSION_GRANTED/);
  const exportedReceiver = s.slice(s.indexOf("private val receiver"), s.indexOf("private val permissionReceiver"));
  assert.doesNotMatch(exportedReceiver, /ACTION_PERMISSION/, "no permission answer on the exported receiver");
  assert.match(s, /PendingIntent\.getBroadcast\(c, 0, Intent\(ACTION_PERMISSION\)\.setPackage\(c\.packageName\), flags\)/, "asked for with this app's own PendingIntent");
});

test("the downloads' index is kept only if no change came while it was built", () => {
  const s = read("DownloadStore.kt");
  assert.match(s, /private val index = com\.musicd\.server\.client\.FreshIndex<Map<Long, File>>\(\)/);
  assert.doesNotMatch(s, /index = null|index = buildIndex|\.also \{ index = it \}/, "never set but through FreshIndex");
  assert.ok((s.match(/index\.drop\(\)/g) || []).length >= 7, "dropped at every change to the albums");
  assert.match(s, /bg\.execute \{ try \{ while \(!index\.kept\) index\.get \{ buildIndex\(c\) \} \} finally \{ warming\.set\(false\) \}; if \(!index\.kept\) warmSoon\(\) \}/,
    "built again in the background until one is kept");
  assert.match(s, /return index\.get \{ buildIndex\(c\) \}\[trackId\]/);
});
