"use strict";
/*
 * Settings on a tablet (v0.6.6; a desktop sees the wall display alone, item 616): the whole screen, the list and each
 * page, as the app's (SettingsScreen.kt; item 617: it was a drawer the side menu's width, each page only as wide as it
 * needed), and as a phone's either way round. Skipped where no Chromium or Chrome is found.
 */
const ports = require("./ports");
const test = require("node:test");
const assert = require("node:assert");
const { haveFfmpeg, makeLibrary } = require("./fixtures");
const { signIn } = require("./auth-helper");
const { scanned } = require("./scanned");
const { Browser, findBrowser } = require("./browser-harness");

const skip = (!haveFfmpeg() && "ffmpeg is not installed") || (!findBrowser() && !process.env.CI && "no Chromium or Chrome (set CHROME_PATH)");
const PORT = ports.port();
const B = "http://127.0.0.1:" + PORT;

const DRIVER = `(async () => {
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const until = async (fn, ms = 8000) => { const t0 = Date.now(); while (!fn()) { if (Date.now() - t0 > ms) return false; await sleep(50); } return true; };
  // A step's wait, and then until what it set moving has stopped: the sheet
  // slides in, a page slides over; on a busy machine they finish later. Only
  // what the steps move (Settings, the side menu, the top bar): Home's unheard
  // disc behind them turns for 12 s, and waiting on it took every run's first
  // steps to their 8 s limit, the test to its own (item 167).
  const OURS = "#settings-overlay, #menu-overlay, .topbar";
  const moving = () => document.getAnimations().some(x => x.playState === "running" && x.effect && x.effect.getComputedTiming().endTime !== Infinity
    && x.effect.target && x.effect.target.closest && x.effect.target.closest(OURS));
  const step = async (ms) => { await sleep(ms); await until(() => !moving()); };
  await until(() => document.querySelector("#home-random .album, #home-today .album"));
  const sheet = () => document.querySelector("#settings-overlay > .settings-sheet");
  const width = () => Math.round(sheet().getBoundingClientRect().width);
  const out = { vw: innerWidth };
  document.getElementById("menu-toggle").click(); await step(400);
  out.menu = Math.round(document.querySelector(".menu-drawer").getBoundingClientRect().width);
  document.querySelector(".menu-backdrop").click(); await step(400);
  document.getElementById("settings-toggle").click(); await step(400);
  out.list = { w: width(), left: Math.round(sheet().getBoundingClientRect().left) };
  // Settings' × and every page's ‹: the brass disc the top bar's buttons have, at their size (v0.7.1).
  const disc = el => { const r = el.getBoundingClientRect(); const c = getComputedStyle(el); return { w: Math.round(r.width), h: Math.round(r.height), bg: c.backgroundColor, radius: c.borderRadius }; };
  out.close_disc = disc(document.querySelector("#settings-overlay .settings-app-close"));
  document.querySelector('#settings-overlay .settings-nav-item[data-pane="account"]').click(); await step(300);
  out.back_disc = disc(document.querySelector('#settings-overlay .settings-pane:not(.hidden) .settings-back'));
  document.querySelector('#settings-overlay .settings-pane:not(.hidden) [data-settings-back]').click(); await step(200);
  out.panes = {};
  // The list's order (v0.6.21), and Setup's.
  const titles = sel => [...document.querySelectorAll(sel + ' .settings-nav-item:not(.hidden) .settings-nav-title')].map(t => t.textContent);
  out.order = titles('#settings-overlay .settings-view[data-view="home"]');
  out.setup_order = titles('#settings-overlay .settings-pane[data-pane="setup"]');
  const SETUP = ["ui", "homescreen", "display"];
  for (const p of ["ui", "identify", "homescreen", "system", "display"]) {
    if (SETUP.includes(p)) { document.querySelector('#settings-overlay .settings-nav-item[data-pane="setup"]').click(); await step(300); }
    document.querySelector('#settings-overlay .settings-nav-item[data-pane="' + p + '"]').click(); await step(500);
    out.panes[p] = { w: width(), overflow: sheet().scrollWidth > sheet().clientWidth + 1 };
    document.querySelector('#settings-overlay .settings-pane:not(.hidden) [data-settings-back]').click(); await step(200);
    if (SETUP.includes(p)) {
      // Back from one of Setup's pages is Setup, then the list.
      out["back_from_" + p] = !document.querySelector('#settings-overlay .settings-pane[data-pane="setup"]').classList.contains("hidden");
      document.querySelector('#settings-overlay .settings-pane:not(.hidden) [data-settings-back]').click(); await step(200);
    }
  }
  // Wall Display and Shelf (item 622): its title, and its rows (Shelf's switch under the wall display's).
  const disp = document.querySelector('#settings-overlay .settings-pane[data-pane="display"]');
  out.display_title = disp.querySelector("h2").textContent;
  out.display_rows = [...disp.querySelectorAll(".settings-row .settings-label")].map(l => l.firstChild.textContent.trim());
  out.display_shelf = disp.contains(document.getElementById("shelf-toggle"));
  out.shelf_page = !!document.querySelector('#settings-overlay [data-pane="shelfset"]');
  out.back_to_list = width();
  // +50% the largest text, as the app's (+75% and +100% went with the desktop, item 616).
  document.querySelector('#settings-overlay .settings-nav-item[data-pane="setup"]').click(); await step(200);
  document.querySelector('#settings-overlay .settings-nav-item[data-pane="ui"]').click(); await step(300);
  out.text_options = [...document.querySelectorAll("#ui-text-select option")].filter(o => !o.hidden).map(o => o.textContent);
  window.__uiPrefs.set("text", "2");
  out.text_2 = window.__uiPrefs.get("text");
  window.__uiPrefs.set("text", "1");
  document.querySelector('#settings-overlay .settings-pane:not(.hidden) [data-settings-back]').click(); await step(200);
  document.querySelector('#settings-overlay .settings-pane:not(.hidden) [data-settings-back]').click(); await step(200);
  document.querySelector("#settings-overlay .settings-backdrop").click(); await step(300);
  out.closed = document.getElementById("settings-overlay").classList.contains("hidden");
  // The top bar's disc: the menu's; on a phone or a tablet the menu is in the row along the
  // foot (v0.9.6), so ‹ on a grid screen, the same bar's same disc.
  const menu = document.getElementById("menu-toggle");
  if (menu.getBoundingClientRect().width) out.bar_disc = disc(menu);
  else { window.__showWall(); await step(400); out.bar_disc = disc(document.getElementById("topbar-back")); }
  return out;
})()`;

test("Settings on a tablet: the whole screen, the list and each page, as the app's", { skip, timeout: 120000 }, async () => {
  const lib = makeLibrary();
  const { createServer } = require("./server");
  const srv = createServer({ port: PORT, musicDir: lib.music, dataDir: lib.data, serverIp: "127.0.0.1", sonosHosts: [], upnpMulticast: false, identify: false });
  await srv.start();
  try {
    const token = await signIn(B);
    const H = { Authorization: "Bearer " + token };
    await scanned(B, H, st => st.index_count >= 3 && !st.library_importing, "3 albums in, no import under way");
    const run = async (size) => {
      const b = await Browser.launch(size);
      try {
        const page = await b.page(B + "/", { cookies: [{ name: "musicd_session", value: token, url: B }] });
        const r = await page.eval(DRIVER);
        assert.deepEqual(page.errors, []);
        return r;
      } finally { await b.close(); }
    };
    for (const size of [{ width: 1180, height: 820 }, { width: 820, height: 1180 }]) {
    const desk = await run(size);
    assert.equal(desk.list.w, size.width, size.width + "px: the list fills the screen, as the app's");
    // Wall Display and Shelf one of Setup's pages (v1.0.2), Shelf's switch on it and no page of its own (item 622).
    assert.deepEqual(desk.order, ["Account", "Music Folders", "Services", "Audio Devices", "Library Scanner", "Setup", "Audio Time Machine", "Backup & restore", "SQ-tool", "Updates"]);
    assert.deepEqual(desk.setup_order, ["Smart Picks", "Home Screen", "UI Settings", "Wall Display and Shelf", "Away from home"]);   // no Logs: the one log is read on the shared folder (item 425)
    assert.equal(desk.back_from_ui, true, "Back from UI Settings is Setup");
    assert.equal(desk.back_from_homescreen, true);
    assert.equal(desk.back_from_display, true, "Back from Wall Display and Shelf is Setup");
    assert.equal(desk.display_title, "Wall Display and Shelf");
    assert.deepEqual(desk.display_rows, ["Wall display", "Rotate every", "Shelf"]);
    assert.equal(desk.display_shelf, true, "Shelf's switch on its page");
    assert.equal(desk.shelf_page, false, "no Shelf page");
    assert.equal(desk.list.left, 0, "from the left");
    for (const [p, v] of Object.entries(desk.panes)) {
      assert.equal(v.w, size.width, p + " fills the screen");
      assert.equal(v.overflow, false, p + " fits its width");
    }
    assert.equal(desk.back_to_list, size.width, "back on the list, the whole screen");
    assert.deepEqual(desk.text_options, ["Normal", "+10%", "+25%", "+50%"], size.width + "px: text sizes offered, as the app's");
    assert.equal(desk.text_2, "1", size.width + "px: +100% is refused");
    }

    const phone = await run({ width: 390, height: 844 });
    assert.equal(phone.list.w, 390, "a phone keeps the full screen");
    assert.ok(phone.bar_disc && phone.bar_disc.w === 40 && phone.bar_disc.bg !== "rgba(0, 0, 0, 0)", "the top bar's disc was measured: " + JSON.stringify(phone.bar_disc));
    for (const k of ["close_disc", "back_disc"]) assert.deepEqual(phone[k], phone.bar_disc, k + " is the top bar's brass disc");
    assert.deepEqual(phone.text_options, ["Normal", "+10%", "+25%", "+50%"], "a phone stops at +50%");
    assert.equal(phone.text_2, "1", "+100% is refused");
    for (const v of Object.values(phone.panes)) assert.equal(v.w, 390);
    const sideways = await run({ width: 844, height: 390 });
    assert.equal(sideways.list.w, 844, "a phone on its side keeps the full screen");
  } finally {
    await srv.stop();
  }
});
