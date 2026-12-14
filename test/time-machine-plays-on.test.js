"use strict";
/*
 * The Time Machine's tiles on Home, tapped in a browser (bug list item 621, public/app/time-machine.js): Spin a Year,
 * Time Drift, A Year Ago and Turning play at once in the zone chosen and play on (the server keeps the run:
 * Playback/TimeMachineRuns.cs), the toast saying what plays and why; On This Day's tap still offers one album, as
 * Random Album's does. The zone is a phone, said hello to as the app does.
 */
const ports = require("./ports");
const test = require("node:test");
const assert = require("node:assert");
const path = require("path");
const { haveFfmpeg, makeLibrary, gen } = require("./fixtures");
const { signIn } = require("./auth-helper");
const { Browser, findBrowser } = require("./browser-harness");
const { scanned } = require("./scanned");

const skip = (!haveFfmpeg() && "ffmpeg is not installed") || (!findBrowser() && !process.env.CI && "no Chromium or Chrome (set CHROME_PATH)");
const PORT = ports.port(), B = "http://127.0.0.1:" + PORT;

const TAP = (tile, zone) => `(async () => {
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const until = async (f, ms = 20000) => { const t0 = Date.now(); for (;;) { const v = f(); if (v) return v; if (Date.now() - t0 > ms) return null; await sleep(30); } };
  const btn = await until(() => document.querySelector('#tm-tiles .tm-tile[data-tile="${tile}"]'));
  if (!btn) return { why: "no ${tile} tile" };
  // The zone chosen: the phone's.
  const sel = document.getElementById("zone-select");
  if (![...sel.options].some(o => o.value === "${zone}")) { const o = document.createElement("option"); o.value = "${zone}"; o.textContent = "Pixel 8"; sel.appendChild(o); }
  sel.value = "${zone}";
  const sent = [];
  const was = window.fetch;
  window.fetch = (u, o) => { sent.push({ url: String(u), body: o && o.body ? JSON.parse(o.body) : null }); return was(u, o); };
  const toast = document.getElementById("toast");
  toast.textContent = "";
  btn.click();
  const said = await until(() => toast.textContent);
  window.fetch = was;
  const pick = document.querySelector(".pick-modal:not(.hidden), #pick-modal:not(.hidden), .unheard-pick:not(.hidden)");
  return { sent, said, pick: !!pick };
})()`;

test("Spin a Year plays on at a tap, and On This Day still offers an album", { skip, timeout: 120000 }, async () => {
  const lib = makeLibrary();
  gen(path.join(lib.music, "Artist S", "Spun", "01.flac"), { seconds: 1, tags: { title: "Spun 1", artist: "Artist S", album: "Spun", track: 1, date: "1971-03-01", genre: "Rock" } });
  const { createServer } = require("./server");
  const srv = createServer({ port: PORT, musicDir: lib.music, dataDir: lib.data, serverIp: "127.0.0.1", sonosHosts: [], upnpMulticast: false, identify: false });
  await srv.start();
  try {
    const token = await signIn(B);
    const H = { Authorization: "Bearer " + token, "Content-Type": "application/json" };
    const post = async (p, body) => (await fetch(B + p, { method: "POST", headers: H, body: JSON.stringify(body) })).json();
    // Every album in (the three of the library and Spun), the scan done: a tap before then is told the library is still being scanned.
    await scanned(B, H, st => st.index_count >= 4 && !st.scanning && !st.library_importing, "4 albums in, the scan done");
    const zone = (await post("/api/phone/hello", { name: "Pixel 8" })).zone_id;
    assert.ok(zone, "the phone's zone");
    // Spin a Year kept to 1971: Spun is the one album it can play.
    await post("/api/settings/time-machine", { from: 1971, to: 1971 });
    const b = await Browser.launch({ width: 412, height: 915 });
    try {
      const page = await b.page(B + "/", { cookies: [{ name: "musicd_session", value: token, url: B }], touch: true });
      const spin = await page.eval(TAP("spin", zone));
      assert.ok(!spin.why, spin.why);
      const play = spin.sent.find(x => x.url.endsWith("/api/time-machine/play"));
      assert.deepEqual(play && play.body, { tile: "spin", zone_or_output_id: zone }, JSON.stringify(spin.sent));
      assert.ok(!spin.sent.some(x => x.url.includes("/api/time-machine/pick")), "not offered: played");
      assert.equal(spin.said, "Spin a Year · 1971 · Spun");
      assert.equal(spin.pick, false);

      // On This Day: asked for one album, as before (none came out today here: its toast says so).
      const otd = await page.eval(TAP("otd", zone));
      assert.ok(otd.sent.some(x => x.url.includes("/api/time-machine/pick?tile=otd")), JSON.stringify(otd.sent));
      assert.ok(!otd.sent.some(x => x.url.endsWith("/api/time-machine/play")), "On This Day doesn't play on");
    } finally { await b.close(); }
  } finally { await srv.stop(); }
});
