"use strict";
/*
 * A page opened while the library was still empty is not reloaded under its
 * user once albums come (item 556). The status notice reloaded the page once
 * the first scan had albums, so that "No albums" didn't stay on screen; but
 * the page fills itself as albums come (library-mark.js), so by then it held
 * albums, and a reload only threw away whatever was being done on it — a
 * mini player being dragged, an album being opened. Every page test that
 * opened its page while its library's first scan ran (a busy machine: the
 * whole suite) could be reloaded mid-way.
 *   - opened on an empty library, the notice says so;
 *   - albums added: Home shows them, with no reload;
 *   - and stays the same page after the notice's next looks.
 */
const ports = require("./ports");
const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { gen, haveFfmpeg } = require("./fixtures");
const { signIn } = require("./auth-helper");
const { scanned } = require("./scanned");
const { Browser, findBrowser } = require("./browser-harness");
const { createServer, built } = require("./server");

const skip = built() || (!haveFfmpeg() && "ffmpeg is not installed") ||
  (!findBrowser() && !process.env.CI && "no Chromium or Chrome (set CHROME_PATH)");
const PORT = ports.port(), B = "http://127.0.0.1:" + PORT;
const sleep = ms => new Promise(r => setTimeout(r, ms));

test("a page opened on an empty library fills as albums come, and is not reloaded under its user", { skip, timeout: 180000 }, async (t) => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "musicd-test-"));
  const music = path.join(root, "music"), data = path.join(root, "data");
  fs.mkdirSync(music, { recursive: true });
  const srv = createServer({ port: PORT, musicDir: music, dataDir: data, serverIp: "127.0.0.1", sonosHosts: [], upnpMulticast: false, identify: false });
  await srv.start();
  t.after(() => srv.stop());
  const token = await signIn(B);
  const H = { Authorization: "Bearer " + token };
  const status = async () => (await (await fetch(B + "/api/status", { headers: H })).json());
  await scanned(B, H, s => s.scan.last, "the first scan ended");

  const b = await Browser.launch({ width: 1280, height: 900 });
  t.after(() => b.close());
  const page = await b.page(B + "/", { cookies: [{ name: "musicd_session", value: token, url: B }] });
  // Every load of the tab counted, as DevTools sees it (a reload included).
  let loads = 0;
  page.on((m) => { if (m.method === "Page.loadEventFired") loads++; });
  // The notice has looked and found no albums: the page as its user has it.
  const said = await page.eval(`(async () => { for (let i = 0; i < 300; i++) { const el = document.getElementById("server-notice");
    if (el && !el.classList.contains("hidden") && el.textContent.trim()) return el.textContent.trim(); await new Promise(r => setTimeout(r, 50)); } return ""; })()`);
  assert.match(said, /No audio files|Starting up|Scanning/, "the empty library said");
  await page.eval(`window.__samePage = true`);

  // An album copied in, and the scan that finds it.
  gen(path.join(music, "Artist A", "Album One", "01 Song 1.flac"), { tags: { title: "Song 1", artist: "Artist A", album: "Album One", track: 1 } });
  await fetch(B + "/api/library/rescan", { method: "POST", headers: Object.assign({ "Content-Type": "application/json" }, H), body: "{}" });
  for (let i = 0; i < 300 && (await status()).index_count < 1; i++) await sleep(100);
  assert.equal((await status()).index_count, 1, "the album is in");

  // Home shows it by itself.
  const shown = await page.eval(`(async () => { for (let i = 0; i < 300; i++) { if (document.querySelector("#home-view .album")) return true;
    await new Promise(r => setTimeout(r, 50)); } return false; })()`);
  assert.ok(shown, "Home shows the album");
  // The notice's next looks (every 3 to 8 s while it said something): the same page still, its notice gone.
  await sleep(12000);
  const after = await page.eval(`({ same: window.__samePage === true, album: !!document.querySelector("#home-view .album"),
    notice: (document.getElementById("server-notice") || {}).className })`);
  assert.deepEqual({ same: after.same, loads }, { same: true, loads: 0 }, "not reloaded: " + JSON.stringify(after));
  assert.ok(after.album, "the album still on Home");
  assert.match(after.notice, /hidden/, "the notice gone");
  assert.deepEqual(page.errors, []);
});
