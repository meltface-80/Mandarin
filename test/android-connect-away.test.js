"use strict";
/*
 * Connected from away (bug list item 607): with no server saved, the setup screen only looked on the Wi-Fi, so a phone
 * away from home (its storage cleared, a new phone) couldn't reach the server, though the server was on the tailnet.
 * Now, with the server's Tailscale address typed under Away from home and no home Wi-Fi, Connect goes over the phone's
 * own Tailscale (TailscaleEngine.connectAway): the server answers there, and says where it is at home (/api/health's
 * home, said on the home network and the tailnet alone), so the app saves that as the server, the typed address as the
 * way away, and is away over its own connection; then the sign-in, as ever. A phone not signed in to its own Tailscale
 * is told so, and Sign in to Tailscale opens the phone's Tailscale screen, which is in Mandarin's own look too.
 */
const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const path = require("path");

const ROOT = path.join(__dirname, "..");
const APP = path.join(ROOT, "android/app/src/main/java/com/musicd/server/android");
const read = f => fs.readFileSync(path.join(APP, f), "utf8");
const body = (src, from) => { const i = src.indexOf(from); assert.ok(i >= 0, from); const j = src.indexOf("\n    }\n", i); return src.slice(i, j); };

test("the server says where it is at home, and the app reads it", () => {
  const health = fs.readFileSync(path.join(ROOT, "server/Mandarin.Server/HealthRoutes.cs"), "utf8");
  assert.match(health, /Addresses\.Private\(from\) \|\| Playback\.Topology\.IsCgnat\([^\n]*\)\)\)\s+o\["home"\] = home\.BaseUrl;/);
  const model = fs.readFileSync(path.join(ROOT, "android/core/src/main/kotlin/com/musicd/server/client/Model.kt"), "utf8");
  assert.match(model, /home = j\.optString\("home"\)\.takeIf \{ it\.isNotBlank\(\) \}/);
});

test("away, Connect goes over the phone's own Tailscale to the address typed", () => {
  const connect = read("ConnectActivity.kt");
  // No home Wi-Fi to look on, and an away address typed: over Tailscale, not a search.
  assert.match(body(connect, "private fun go()"), /if \(hostText\.isEmpty\(\) && awayUrl != null && Net\.localIpv4\(\)\.isEmpty\(\)\) return connectAway\(awayUrl\)/);
  const away = body(connect, "private fun connectAway(");
  assert.match(away, /if \(!TailscaleEngine\.signedIn\(this\)\)/);
  assert.match(away, /s\.tailscale = true/);
  assert.match(away, /TailscaleEngine\.connectAway\(this, target\)/);
  assert.match(away, /ServerClient\(ServerAddress\("127\.0\.0\.1", TailscaleEngine\.PORT\), 8000\)\.health\(\)/);
  // Saved: the server at home (as it says), the way away the address typed, away over the phone's own connection now.
  assert.match(away, /val home = h\.home\?\.let \{ ServerAddress\.fromUrl\(it\) \} \?: typed/);
  assert.match(away, /Store\.setServer\(this, home\)[\s\S]*Store\.setAwayTyped\(this, awayUrl\)[\s\S]*Store\.setViaEngine\(this, true\)[\s\S]*Store\.setAway\(this, true\)/);
  assert.match(away, /startActivity\(Intent\(this, MainActivity::class\.java\)/);
});

test("Sign in to Tailscale from the setup screen opens the phone's Tailscale screen", () => {
  const screen = read("ConnectScreen.kt");
  assert.match(screen, /if \(s\.tailscale\) SetupButton\("Sign in to Tailscale", false, [^\n]*\n?[^\n]*clickable\(onClick = onTailscale\)\)/);
  assert.match(read("ConnectActivity.kt"), /onTailscale = \{ startActivity\(Intent\(this, TailscaleTestActivity::class\.java\)\) \}/);
});

test("the phone's Tailscale screen is Mandarin's own: its theme and Settings' head, fields and buttons", () => {
  const act = read("TailscaleTestActivity.kt");
  assert.match(act, /setContent \{ MandarinTheme \{ TailscaleScreen\(/);
  assert.doesNotMatch(act, /android\.widget\.(TextView|EditText|Button|LinearLayout|ScrollView)/, "no plain Android widgets");
  const screen = read("TailscaleScreen.kt");
  assert.match(screen, /SettingsHead\(/);
  assert.match(screen, /decorationBox = \{ inner -> FieldBox\(/);
  assert.match(screen, /PrimaryButton\("Sign in to Tailscale"/);
  assert.match(screen, /SetupButton\("Test connection"/);
  // The app's alone: the shell's, with its reason.
  assert.match(fs.readFileSync(path.join(ROOT, "docs/specs/screens.json"), "utf8"), /"android\/app\/src\/main\/java\/com\/musicd\/server\/android\/TailscaleScreen\.kt": "/);
});
