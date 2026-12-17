"use strict";
/*
 * The app asks for the password again as the page does (item 642), read in its source (the app isn't built here; core's
 * Account.reauth is tested in AccountTest.kt):
 *   - Settings → Account: Ask for a sign-in switched off with an account opens the password under it, the server not
 *     asked; Switch it off proves the password, then switches it off;
 *   - Settings → Backup & restore: Download with an account opens the password in the backup's card; Download now
 *     proves it, then saves the backup. With no account, Download saves it at once.
 */
const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const path = require("path");

const APP = path.join(__dirname, "..", "android", "app", "src", "main", "java", "com", "musicd", "server", "android");
const read = f => fs.readFileSync(path.join(APP, f), "utf8");
const after = (src, a, b) => { const i = src.indexOf(a); return i >= 0 && src.indexOf(b, i) > i; };

test("Settings → Account: switched off with an account, the password first", () => {
  const s = read("SettingsPanes.kt");
  assert.match(s, /if \(want && hasAccount\) \{ offAsk = !offAsk; return@clickable \}/, "the switch opens the password, the server not asked");
  assert.match(s, /parity\("settings-account\.off-pass"/);
  const go = s.slice(s.indexOf('parity("settings-account.off-go"'));
  assert.ok(go.length > 30 && after(go, "Account(c).reauth(username, offPass)", "Account(c).setOpen(true)"), "proved, then switched off");
});

test("Settings → Backup & restore: Download with an account, the password first", () => {
  const s = read("SettingsBackup.kt");
  assert.match(s, /if \(who\?\.setupRequired == true\) download\(activity, context, b, scope\)\s*else \{ open = if \(open == DL \+ keyOf\(b\)\) null else DL \+ keyOf\(b\)/);
  assert.match(s, /parity\("settings-backup\.download-pass"/);
  const go = s.slice(s.indexOf('parity("settings-backup.download-go"'));
  assert.ok(go.length > 30 && after(go, ".reauth(who?.username.orEmpty(), panelPass)", "download(activity, context, b, scope)"), "proved, then saved");
});
