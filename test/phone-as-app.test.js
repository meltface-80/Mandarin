"use strict";
/*
 * The page on a phone as the Android app has it (item 618). The app docks the mini player at every size
 * (MiniPlayer.kt): on the row along the foot, edge to edge and square, the meter along its top 9 down, play/pause 48
 * and the other buttons 46, everything in its row 10 apart. The page floated a pill over the row instead, its buttons
 * smaller on a narrow phone. Measured at a Pixel's 412 × 915 and a small phone's 360 × 740, touch.
 */
const test = require("node:test");
const assert = require("node:assert");
const { started } = require("./helpers");
const { Browser, findBrowser } = require("./browser-harness");
const { built } = require("./server");
const { haveFfmpeg } = require("./fixtures");

const skip = built() || (!haveFfmpeg() && "ffmpeg is not installed") || (!findBrowser() && !process.env.CI && "no Chromium or Chrome (set CHROME_PATH)");

const MINI = `(async () => {
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const bar = document.getElementById("mini-transport");
  const t0 = Date.now();
  while (bar.classList.contains("hidden") || !bar.offsetWidth) { if (Date.now() - t0 > 20000) return null; await sleep(100); }
  await sleep(300);
  const r = bar.getBoundingClientRect(), p = bar.querySelector(".mt-progress").getBoundingClientRect(), a = bar.querySelector(".mt-title").getBoundingClientRect();
  const nav = document.getElementById("touch-nav");
  const size = (s) => Math.round(bar.querySelector(s).getBoundingClientRect().width);
  const gap = (s) => getComputedStyle(s ? bar.querySelector(s) : bar).columnGap;
  return { tablet: document.documentElement.classList.contains("tablet"),
    l: Math.round(r.left), r: Math.round(innerWidth - r.right), radius: getComputedStyle(bar).borderTopLeftRadius,
    onRow: nav && getComputedStyle(nav).display !== "none" ? Math.round(nav.getBoundingClientRect().top - r.bottom) : null,
    meterOverArt: p.bottom <= a.top + 1, meterTop: Math.round(p.top - r.top),
    play: size(".mt-playpause"), btn: size(".mt-btn:not(.mt-playpause)"), gaps: [gap(), gap(".mt-info"), gap(".mt-controls")] };
})()`;

test("the page on a phone as the app has it: the mini player docked (item 618)", { skip, timeout: 180000 }, async (t) => {
  const { base, token } = await started(t);
  const cookies = [{ name: "musicd_session", value: token, url: base }];
  for (const [w, h] of [[412, 915], [360, 740]]) {
    const at = `${w}×${h}`;
    const b = await Browser.launch({ width: w, height: h });
    try {
      const page = await b.page(base + "/", { cookies, touch: true, init: `
        document.addEventListener("DOMContentLoaded", () => {
          const bar = document.getElementById("mini-transport");
          if (bar) { bar.classList.remove("hidden"); bar.style.display = ""; }
        });` });
      const m = await page.eval(MINI);
      const say = at + ": " + JSON.stringify(m);
      assert.ok(m, at + ": the mini player shown");
      assert.equal(m.tablet, false, at + ": a phone, not a tablet");
      assert.deepEqual([m.l, m.r, m.radius], [0, 0, "0px"], "docked, edge to edge and square, " + say);
      assert.equal(m.onRow, 0, "standing on the row along the foot, " + say);
      assert.ok(m.meterOverArt && m.meterTop >= 8 && m.meterTop <= 10, "its meter along its top, 9 down, over the words, " + say);
      assert.deepEqual([m.play, m.btn], [48, 46], "play/pause 48, the others 46, " + say);
      assert.deepEqual(m.gaps, ["10px", "10px", "10px"], "its row 10 apart, " + say);
    } finally { await b.close(); }
  }
});
