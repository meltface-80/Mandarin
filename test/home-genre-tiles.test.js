"use strict";
/*
 * Home's genre tiles, smaller (item 564), as Mallard's (its item 50): 56 tall, the name at 15 (it was 88 tall at 18),
 * a smaller disc — and every name still fits: a long one wraps inside its tile, never cut off. On the page at a
 * phone's width (two to a row), and the Android app's card drawn the same.
 * Skipped where no Chromium or Chrome is found (test/browser-harness.js).
 */
const ports = require("./ports");
const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const path = require("path");
const { haveFfmpeg, makeLibrary } = require("./fixtures");
const { signIn } = require("./auth-helper");
const { Browser, findBrowser } = require("./browser-harness");

const skip = (!haveFfmpeg() && "ffmpeg is not installed") || (!findBrowser() && !process.env.CI && "no Chromium or Chrome (set CHROME_PATH)");
const PORT = ports.port();
const B = "http://127.0.0.1:" + PORT;
const NAMES = ["Rock", "Jazz", "Alternative & Indie", "Jazz Fusion & Jazz Rock", "Contemporary R&B", "Singer-Songwriter"];

// Genre cards as Home draws them (device-power.js: a button.home-genre-card in .home-genre-grid), each measured.
const MEASURE = `(async () => {
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  // Home shown, not only there: a card in a hidden view measures 0 (item 574).
  const homeShown = () => { const v = document.getElementById("home-view"); return !!v && v.getClientRects().length > 0 && v.getBoundingClientRect().height > 0; };
  for (let i = 0; i < 600 && !homeShown(); i++) await sleep(50);
  const grid = document.createElement("div");
  grid.className = "home-genre-grid";
  for (const n of ${JSON.stringify(NAMES)}) {
    const card = document.createElement("button");
    card.className = "home-genre-card"; card.textContent = n;
    grid.appendChild(card);
  }
  document.getElementById("home-view").appendChild(grid);
  await document.fonts.ready;
  await sleep(100);
  return [...grid.children].map(c => {
    const r = c.getBoundingClientRect(), cs = getComputedStyle(c);
    const range = document.createRange(); range.selectNodeContents(c);
    const t = range.getBoundingClientRect();
    return { name: c.textContent, h: r.height, w: r.width, font: cs.fontSize, palette: document.documentElement.dataset.palette,
      fits: t.left >= r.left - 0.5 && t.right <= r.right + 0.5 && t.top >= r.top - 0.5 && t.bottom <= r.bottom + 0.5 };
  });
})()`;

test("Home's genre tiles are 56 tall with the name at 15, and every name fits (item 564)", { skip, timeout: 120000 }, async (t) => {
  const lib = makeLibrary();
  const { createServer } = require("./server");
  const srv = createServer({ port: PORT, musicDir: lib.music, dataDir: lib.data, serverIp: "127.0.0.1", sonosHosts: [], upnpMulticast: false, identify: false });
  await srv.start();
  t.after(() => srv.stop());
  const token = await signIn(B);
  const b = await Browser.launch({ width: 390, height: 844 });
  t.after(() => b.close());
  const page = await b.page(B + "/", { cookies: [{ name: "musicd_session", value: token, url: B }] });
  const cards = await page.eval(MEASURE);
  assert.equal(cards[0].palette, "hifi", "the look users see");
  for (const c of cards) {
    assert.equal(c.font, "15px", c.name);
    assert.ok(c.fits, `"${c.name}" fits inside its tile (${c.w}×${c.h})`);
  }
  const short = cards.filter(c => c.name === "Rock" || c.name === "Jazz");
  for (const c of short) assert.ok(c.h >= 55 && c.h <= 57, `"${c.name}": one line, 56 tall (${c.h})`);
  assert.ok(Math.max(...cards.map(c => c.h)) <= 90, "a long name wraps to two lines, still shorter than the old 88 + a line");
});

test("the Android app's genre card is drawn the same: 56 tall, the name at 15 sp, 12 inside", () => {
  const src = fs.readFileSync(path.join(__dirname, "..", "android/app/src/main/java/com/musicd/server/android/HomeTiles.kt"), "utf8");
  const card = src.slice(src.indexOf("fun GenreCardView"), src.indexOf("fun GenreGrid"));
  assert.match(card, /defaultMinSize\(minHeight = 56\.dp\)/);
  assert.match(card, /\.padding\(12\.dp\)/);
  assert.match(card, /fontSize = 15\.sp, lineHeight = 20\.sp/);
  assert.match(card, /RoundedCornerShape\(12\.dp\)/);
});
