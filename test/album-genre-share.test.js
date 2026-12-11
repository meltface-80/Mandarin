"use strict";
/*
 * album-genre-share.test.js — an album's genres as Mallard shows them (item 566), on the page, in a browser:
 *   - the album page's facts line ends with its main genre, after a dot (the rate and the length before it), on a
 *     phone (a desktop sees the wall display alone, item 616);
 *   - Settings → Setup → UI Settings → Genres on the share card (share-card-prefs.js, the server's switch; on until
 *     switched off since item 584): off, the share card is drawn with no genres; switched on there, with the album's.
 * The card's drawing is held by sharecard.test.js; here what the page hands it (ShareCard.render's data) is read.
 * Skipped where no Chromium or Chrome is found.
 */
const ports = require("./ports");
const test = require("node:test");
const assert = require("node:assert");
const { haveFfmpeg, makeLibrary } = require("./fixtures");
const { signIn } = require("./auth-helper");
const { Browser, findBrowser } = require("./browser-harness");

const skip = (!haveFfmpeg() && "ffmpeg is not installed") || (!findBrowser() && !process.env.CI && "no Chromium or Chrome (set CHROME_PATH)");
const PORT = ports.port(), B = "http://127.0.0.1:" + PORT;

// What the page hands the share card, kept for the test (the card is drawn as ever).
const INIT = `addEventListener("DOMContentLoaded", () => { window.__cards = []; const real = ShareCard.render;
  ShareCard.render = (d) => { window.__cards.push(JSON.parse(JSON.stringify(d))); return real(d); }; });`;

const DRIVER = `(async () => {
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const until = async (f, what, ms = 20000) => { const t0 = Date.now(); for (;;) { const v = await f(); if (v) return v; if (Date.now() - t0 > ms) throw new Error("not in time: " + what); await sleep(30); } };
  const $ = s => document.querySelector(s);
  await until(() => document.querySelectorAll("#home-library .album").length > 1, "Home's albums");
  [...document.querySelectorAll("#home-library .album")].find(t => /Album One/.test(t.textContent)).click();
  await until(() => document.querySelectorAll("#modal-tracks li").length === 3, "the tracks");
  await until(() => $("#modal-genre").textContent, "the main genre");
  const out = { genre: $("#modal-genre").textContent, facts: $("#modal-facts").innerText.replace(/\\s+/g, " ").trim(),
    dot: getComputedStyle($("#modal-genre"), "::before").content, shown: $("#modal-facts").getClientRects().length > 0 };
  // The share card, the switch off: no genres.
  const share = async () => {
    window.__cards.length = 0;
    window.__openShareCard({ title: "Album One", artist: "Artist A", image_key: null });
    await until(() => window.__cards.length && $("#share-frame img"), "the card drawn");
    await sleep(800);   // the full answer, and the card drawn again if it says more
    const last = window.__cards[window.__cards.length - 1];
    $("[data-share-close]").click();
    return last.genres;
  };
  out.off = await share();
  // Switched on in UI Settings, as a tap does.
  const sw = $("#share-card-genres");
  out.switchBefore = sw.checked;
  sw.checked = true; sw.dispatchEvent(new Event("change"));
  out.saved = await until(async () => (await (await fetch("/api/settings/share-card")).json()).genres === true, "the switch saved");
  out.switchAfter = sw.checked;
  out.on = await share();
  return out;
})()`;

test("an album's main genre ends its facts line, and the share card carries its genres once switched on (item 566)", { skip, timeout: 240000 }, async () => {
  const lib = makeLibrary();
  const { createServer } = require("./server");
  const srv = createServer({ port: PORT, musicDir: lib.music, dataDir: lib.data, serverIp: "127.0.0.1", sonosHosts: [], upnpMulticast: false, identify: false });
  await srv.start();
  try {
    const token = await signIn(B);
    for (let i = 0; i < 100; i++) { const st = await (await fetch(B + "/api/status", { headers: { Authorization: "Bearer " + token } })).json(); if (st.index_count === 3) break; await new Promise(r => setTimeout(r, 100)); }
    for (const [w, h, touch, dot] of [[390, 844, true, '"·"']]) {
      const size = `${w}x${h}`;
      // Each size from the switch off.
      await fetch(B + "/api/settings/share-card", { method: "POST", headers: { Authorization: "Bearer " + token, "Content-Type": "application/json" }, body: JSON.stringify({ genres: false }) });
      const b = await Browser.launch({ width: w, height: h, mouse: !touch });
      let r;
      try {
        const page = await b.page(B + "/", { cookies: [{ name: "musicd_session", value: token, url: B }], touch, init: INIT });
        r = await page.eval(DRIVER);
        assert.deepEqual(page.errors, [], size);
      } finally { await b.close(); }
      assert.equal(r.genre, "Rock", size + ": the main genre");
      assert.ok(r.shown && /\bRock$/.test(r.facts), `${size}: at the end of the facts line: "${r.facts}"`);
      assert.equal(r.dot, dot, size + ": a dot before it");
      assert.deepEqual(r.off, [], size + ": the switch off, no genres on the card");
      assert.equal(r.switchBefore, false, size + ": the switch off until switched on");
      assert.ok(r.saved && r.switchAfter, size + ": switched on, and kept by the server");
      assert.deepEqual(r.on, ["Rock"], size + ": switched on, the album's genres on the card");
    }
  } finally { await srv.stop(); }
});
