"use strict";
/*
 * Shelf on a tablet as the Android app has it (item 619; ShelfScreen.kt, ShelfBar.kt, ShelfTiles.kt): the same as a
 * phone's. It opens on the shelf with the choices and the queue away, whatever was left open last time; the choices
 * come over the whole screen with their Show button; the queue is a drawer at most 270 across; the choices' columns
 * are a phone's size, as many more of them as fit (ScreenSize.shelfColumns: a phone's count × the width / 411); the
 * bar a hand's sizes, the shelf's own on a slim row above, Spin with its word. Measured at an iPad on its side
 * (1180 × 820) and a Pixel (412 × 915), touch.
 */
const test = require("node:test");
const assert = require("node:assert");
const { started, until } = require("./helpers");
const { Browser, findBrowser } = require("./browser-harness");
const { built } = require("./server");
const { haveFfmpeg } = require("./fixtures");

const skip = built() || (!haveFfmpeg() && "ffmpeg is not installed") || (!findBrowser() && !process.env.CI && "no Chromium or Chrome (set CHROME_PATH)");

const LOOK = `(async () => {
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const $ = (s) => document.querySelector(s);
  const t0 = Date.now();
  while (!(window.__shelfState && window.__shelfState().N > 0)) { if (Date.now() - t0 > 20000) throw new Error("no shelf"); await sleep(100); }
  await sleep(400);
  const rem = parseFloat(getComputedStyle(document.documentElement).fontSize);
  const box = (s) => $(s).getBoundingClientRect();
  const out = { pick: window.__shelfState().pick, queue: $("#screen").classList.contains("queue-on") };
  out.pp = Math.round(box("#mt-pp").width / rem * 10) / 10;
  out.shelfAbove = box("#spin-btn").bottom <= box("#mt-pp").top + 1;
  out.spinWord = getComputedStyle($("#spin-btn .spin-word")).display !== "none";
  $("#queue-tab").click();
  await sleep(700);
  out.queueW = Math.round(box("#queue").width);
  $("#queue-tab").click();
  await sleep(700);
  $("#pick-tab").click();
  await sleep(700);
  const p = box("#pick");
  out.whole = Math.round(p.left) === 0 && Math.round(p.width) === innerWidth && Math.round(p.height) === innerHeight;
  out.show = getComputedStyle($(".pick-done-bar")).display !== "none";
  const cols = () => getComputedStyle($("#tiles")).gridTemplateColumns.split(" ").filter(Boolean).length;
  $('.tab[data-tab="year"]').click(); await sleep(200); out.year = cols();
  $('.tab[data-tab="artist"]').click(); await sleep(200); out.artist = cols();
  return out;
})()`;

test("Shelf on a tablet as the app has it there, a phone's (item 619)", { skip, timeout: 240000 }, async (t) => {
  const { base, token, api } = await started(t);
  await api("settings/shelf", { enabled: true });
  const cookies = [{ name: "musicd_session", value: token, url: base }];
  // last time, on the old page, the choices and the queue were left open
  const init = `try { localStorage.setItem("rra-shelf-pick", "on"); localStorage.setItem("rra-shelf-queue", "on"); } catch (e) {}`;
  for (const [w, h, year, artist] of [[1180, 820, 8, 17], [412, 915, 3, 6]]) {
    const at = `${w}×${h}`;
    const b = await Browser.launch({ width: w, height: h });
    try {
      const page = await b.page(base + "/shelf", { cookies, touch: true, init });
      await until(() => page.eval(`!!window.__shelfState`), 20000, at + ": the shelf");
      const r = await page.eval(LOOK);
      const say = at + ": " + JSON.stringify(r);
      assert.deepEqual(page.errors, [], at);
      assert.deepEqual([r.pick, r.queue], [false, false], "opens on the shelf, the choices and the queue away, " + say);
      assert.equal(r.pp, 2.9, "play/pause a hand's 2.9rem, " + say);
      assert.equal(r.shelfAbove, true, "the shelf's own on a slim row above, " + say);
      assert.equal(r.spinWord, true, "Spin with its word, " + say);
      assert.ok(r.queueW <= 270, "the queue a drawer at most 270 across, " + say);
      assert.deepEqual([r.whole, r.show], [true, true], "the choices over the whole screen, with their Show button, " + say);
      assert.deepEqual([r.year, r.artist], [year, artist], "a phone's size of tiles, as many as fit across, " + say);
    } finally { await b.close(); }
  }
});
