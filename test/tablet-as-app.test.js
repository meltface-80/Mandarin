"use strict";
/*
 * The page on a tablet as the Android app has it there (item 617): the app draws a tablet as it draws a phone, but
 * for the walls' columns, the album in three columns held sideways and the mini player docked. Measured at an iPad
 * held sideways (1180 × 820) and upright (820 × 1180), touch, against the app's own numbers:
 *   - Home: every row one row of tiles (HomeTiles.kt Carousel), genres two to a row (GenreGrid), 14 in from the sides;
 *   - the walls: 12 down and 8 across between tiles, the title 12 and the artist 10.5 (WallGrid.kt, AlbumTile.kt),
 *     14 in from the sides (WALL_PADDING); Refresh a disc, no word beside it;
 *   - Now playing: one column, 18 in from the sides, as on a phone (NowPlayingScreen.kt), the queue 18 in too;
 *   - the mini player docked on the row along the foot, its meter along its top, play/pause 48 and the rest 46
 *     (MiniPlayer.kt);
 *   - the Library's Focus and Sort sheets docked along the foot, at most 640 across (LibrarySheets.kt).
 */
const test = require("node:test");
const assert = require("node:assert");
const { started } = require("./helpers");
const { Browser, findBrowser } = require("./browser-harness");
const { built } = require("./server");
const { haveFfmpeg } = require("./fixtures");

const skip = built() || (!haveFfmpeg() && "ffmpeg is not installed") || (!findBrowser() && !process.env.CI && "no Chromium or Chrome (set CHROME_PATH)");

const LOOK = `(async () => {
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const until = async (fn, ms = 10000) => { const t0 = Date.now(); while (!fn()) { if (Date.now() - t0 > ms) throw new Error("timed out: " + fn); await sleep(50); } };
  const $ = (s) => document.querySelector(s);
  const css = (el, p) => getComputedStyle(el)[p];
  const tracks = (v) => v.split(" ").filter(Boolean).length;
  await until(() => $("#home-random .album"));
  const out = { tablet: document.documentElement.classList.contains("tablet") };
  out.rows = [...document.querySelectorAll(".home-carousel")].filter(c => c.offsetParent).map(c => tracks(css(c, "gridTemplateRows")));
  out.genres = css($(".home-genre-grid") || document.body, "gridTemplateColumns");
  out.gutter = getComputedStyle($("#home-sections")).getPropertyValue("--home-gutter").trim();
  window.__showLibraryWall();
  await until(() => $("#album-grid .album"));
  await sleep(300);
  const grid = $("#album-grid");
  out.gap = [css(grid, "rowGap"), css(grid, "columnGap")];
  out.text = [css($("#album-grid .album-title"), "fontSize"), css($("#album-grid .album-artist"), "fontSize")];
  out.main = [css($("main"), "paddingLeft"), css($("main"), "paddingRight")];
  out.refreshWord = [...document.querySelectorAll(".primary-btn span")].some(s => s.offsetParent && css(s, "display") !== "none");
  const focus = $(".lib-ctl-focus");
  focus.click();
  await until(() => $(".lib-sheet") && $(".lib-sheet").offsetParent);
  await sleep(400);
  const sheet = $(".lib-sheet").getBoundingClientRect();
  out.sheet = { w: Math.round(sheet.width), foot: Math.round(innerHeight - sheet.bottom) };
  document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
  await sleep(300);
  window.__openAlbum({ title: "Now", subtitle: "Someone" }, { source: "now-playing" });
  const modal = $("#album-modal");
  await until(() => modal.classList.contains("np-mode"));
  await sleep(400);
  const body = modal.querySelector(".modal-body");
  out.np = { display: css(body, "display"), pad: [css(body, "paddingLeft"), css(body, "paddingRight")] };
  return out;
})()`;

const MINI = `(async () => {
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const bar = document.getElementById("mini-transport");
  const t0 = Date.now();
  while (bar.classList.contains("hidden") || !bar.offsetWidth) { if (Date.now() - t0 > 20000) return null; await sleep(100); }
  await sleep(300);
  const r = bar.getBoundingClientRect(), p = bar.querySelector(".mt-progress").getBoundingClientRect(), a = bar.querySelector(".mt-title").getBoundingClientRect();
  const size = (s) => Math.round(bar.querySelector(s).getBoundingClientRect().width);
  return { l: Math.round(r.left), r: Math.round(innerWidth - r.right), radius: getComputedStyle(bar).borderTopLeftRadius,
    meterOverArt: p.bottom <= a.top + 1, meterTop: Math.round(p.top - r.top), play: size(".mt-playpause"), btn: size(".mt-btn:not(.mt-playpause)") };
})()`;

test("the page on a tablet as the app has it there (item 617)", { skip, timeout: 240000 }, async (t) => {
  const { base, token, api, album } = await started(t);
  const cookies = [{ name: "musicd_session", value: token, url: base }];
  for (const [w, h] of [[1180, 820], [820, 1180]]) {
    const at = `${w}×${h}`;
    const b = await Browser.launch({ width: w, height: h });
    try {
      const page = await b.page(base + "/", { cookies, touch: true });
      const r = await page.eval(LOOK);
      assert.deepEqual(page.errors, [], at);
      assert.equal(r.tablet, true, at + ": a tablet, by the screen's short side (desktop.js)");
      assert.ok(r.rows.length > 0 && r.rows.every(n => n === 1), `${at}: every Home row one row of tiles (${r.rows})`);
      assert.equal(tracksOf(r.genres), 2, `${at}: genres two to a row (${r.genres})`);
      assert.equal(r.gutter, "14px", at + ": Home 14 in from the sides");
      assert.deepEqual(r.gap, ["12px", "8px"], at + ": the wall's tiles 12 down and 8 across");
      assert.deepEqual(r.text, ["12px", "10.5px"], at + ": the tile's title 12, its artist 10.5");
      assert.deepEqual(r.main, ["14px", "14px"], at + ": the wall 14 in from the sides");
      assert.equal(r.refreshWord, false, at + ": Refresh a disc, no word");
      assert.ok(r.sheet.w <= 640 && r.sheet.foot <= 1, `${at}: Focus's sheet docked, at most 640 across (${JSON.stringify(r.sheet)})`);
      assert.equal(r.np.display, "flex", at + ": Now playing one column, not a grid");
      assert.deepEqual(r.np.pad, ["18px", "18px"], at + ": Now playing 18 in from the sides");
    } finally { await b.close(); }
  }

  // The mini player, something playing on this device's own player (the phone's way is the app's; a page plays to a
  // room, here none, so it is shown by the page's own state).
  const one = await album("Album One");
  assert.ok(one, "Album One");
  const b = await Browser.launch({ width: 1180, height: 820 });
  try {
    const page = await b.page(base + "/", { cookies, touch: true, init: `
      document.addEventListener("DOMContentLoaded", () => {
        const bar = document.getElementById("mini-transport");
        if (bar) { bar.classList.remove("hidden"); bar.style.display = ""; }
      });` });
    const m = await page.eval(MINI);
    assert.ok(m, "the mini player shown");
    assert.deepEqual([m.l, m.r, m.radius], [0, 0, "0px"], "docked, edge to edge and square: " + JSON.stringify(m));
    assert.ok(m.meterOverArt && m.meterTop >= 8 && m.meterTop <= 10, "its meter along its top, 9 down, over the words: " + JSON.stringify(m));
    assert.deepEqual([m.play, m.btn], [48, 46], "play/pause 48, the others 46: " + JSON.stringify(m));
  } finally { await b.close(); }
  void api;
});

/** @param {string} v */
function tracksOf(v) {
  const m = /^repeat\((\d+)/.exec(v);
  return m ? Number(m[1]) : v.split(" ").filter(Boolean).length;
}
