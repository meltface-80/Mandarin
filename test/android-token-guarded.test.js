// @ts-check
"use strict";
/*
 * The phone's sign-in goes only where the server is (item 632). Away, the server's address is the Tailscale app's
 * (100.x, the carriers' own range on mobile data too) or 127.0.0.1:34500 (MusicD's own Tailscale, anyone's port until
 * this app's engine forwards it), so nothing is sent to it before Tailscale is up (items 159, 226): Away.notBeforeVpn,
 * whose decision is core's Route.notYet (RouteTest). The app's requests through its client waited (Store's
 * KeptTransport); the player's streams, the downloads, the app's backup download and the offline copy's refresh sent
 * the token without waiting. Each site is held to its shape here: the wait before the token goes. The player's reads
 * the token as each stream is opened (item 647), not once as it starts.
 */
const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const path = require("path");

const APP = path.join(__dirname, "..", "android", "app", "src", "main", "java", "com", "musicd", "server", "android");
const read = (/** @type {string} */ name) => fs.readFileSync(path.join(APP, name), "utf8");

test("the player's streams wait for Tailscale away before the sign-in goes with them", () => {
  const s = read("PhonePlayerService.kt");
  // The token read as each stream is opened, after the wait (item 647): not fixed on the player as it starts, when a
  // sign-out and in kept sending the old one.
  assert.doesNotMatch(s, /setDefaultRequestProperties/, "no token fixed as the player starts");
  assert.match(s, /val routed = ResolvingDataSource\.Factory\(http\) \{ spec ->[\s\S]*?if \(url\.startsWith\("http"\)\) Away\.notBeforeVpn\(this\)\s+(?:\/\/[^\n]*\n\s+)?spec\.withUri\(Uri\.parse\(url\)\)\.withAdditionalHeaders\(Store\.token\(this\)\?\.let \{ mapOf\("Authorization" to "Bearer \$it"\) \} \?: emptyMap\(\)\)\s+\}/,
    "each stream's address checked before it is opened, the token read then and sent with it");
});

test("downloads, the app's backup and the offline copy wait for Tailscale away before the sign-in goes", () => {
  assert.match(read("DownloadWorker.kt"), /private fun open\(url: String, token: String\): HttpURLConnection \{[\s\S]*?Away\.notBeforeVpn\(applicationContext\)\s+return \(URL\(url\)\.openConnection\(\) as HttpURLConnection\)\.apply \{[\s\S]*?"Authorization", "Bearer \$token"/);
  assert.match(read("AppBackup.kt"), /private fun connect\(c: Context, path: String\): HttpURLConnection \{[\s\S]*?Away\.notBeforeVpn\(c\)[^\n]*\n\s+return \(URL\(base \+ path\)\.openConnection\(\)/);
  const site = read("OfflineSite.kt");
  assert.match(site, /work\.execute \{\s+try \{[\s\S]*?if \(runCatching \{ Away\.notBeforeVpn\(app\) \}\.isFailure\) return@execute\s+val d = dir\(app\)/, "the offline copy's refresh");
  assert.match(site, /runCatching \{ Away\.notBeforeVpn\(c\); save\(File\(albumDir, "page\.json"\), get\(/, "an album's page as it is downloaded");
});

test("every request carrying the sign-in waits, but the Tailscale test screen's (asked for by hand)", () => {
  for (const f of fs.readdirSync(APP).filter(n => n.endsWith(".kt") && n !== "TailscaleTestActivity.kt")) {
    const s = read(f);
    if (/"Authorization"/.test(s)) assert.match(s, /Away\.notBeforeVpn\(/, f + " sends the sign-in: it waits for Tailscale away");
  }
});
