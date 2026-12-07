"use strict";
/*
 * The Library's bookmarks in a real browser, phone-sized (item 567; Mallard's): the ribbon after Focus and Sort opens
 * the Bookmarks screen, which says there are none; Bookmark this view, with the Library's view in a line under it, asks a
 * name (the line given) and keeps it; Back returns to the Library; with the Library's view changed since, the bookmark
 * tapped opens the Library as it was saved, and keeps that view as the Library's own. Home's Bookmarks row shows only
 * while there are bookmarks: each a tile with its name and way. Rename and Delete (asked first) from the screen.
 * Skipped where no Chromium or Chrome is found (test/browser-harness.js).
 */
const ports = require("./ports");
const test = require("node:test");
const assert = require("node:assert");
const { haveFfmpeg, makeLibrary } = require("./fixtures");
const { signIn } = require("./auth-helper");
const { Browser, findBrowser } = require("./browser-harness");
const { createServer, built } = require("./server");

const skip = built() || (!haveFfmpeg() && "ffmpeg is not installed") || (!findBrowser() && !process.env.CI && "no Chromium or Chrome (set CHROME_PATH)");
const PORT = ports.port();
const B = "http://127.0.0.1:" + PORT;

const DRIVER = `(async () => {
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const until = async (fn, ms = 15000) => { const t0 = Date.now(); while (!fn()) { if (Date.now() - t0 > ms) return false; await sleep(50); } return true; };
  const $ = s => document.querySelector(s);
  const text = s => (($(s) || {}).textContent || "").trim();
  const shown = e => !!e && e.getClientRects().length > 0;
  const out = { asked: [] };
  const homeRow = () => $(".home-section-bookmarks");
  if (!(await until(() => document.querySelectorAll("#home-library .album").length > 1))) return { failed: "no Home" };
  await sleep(500);
  out.home_row_before = shown(homeRow());
  // The Library, its view set: newest first, Rock alone.
  const libraryUp = () => /Library · \\d/.test(text("#album-count")) && document.querySelectorAll("#album-grid .album:not(.skeleton)").length >= 1;
  $("#home-library-title").click();
  if (!(await until(libraryUp))) return { failed: "no Library" };
  libView.sort = "year"; libView.dir = "desc"; libView.genre = ["Rock"]; applyLibView();
  if (!(await until(() => /matching/.test(text("#album-count")) && $(".lib-ctl-bookmarks")))) return { failed: "no view" };
  out.ribbon_after = [...document.querySelectorAll("#library-controls .lib-ctl")].map(b => b.classList.contains("lib-ctl-bookmarks") ? "bookmarks" : b.classList.contains("lib-ctl-sort") ? "sort" : "focus");
  $(".lib-ctl-bookmarks").click();
  if (!(await until(() => $(".marks-page .bm-empty")))) return { failed: "no screen" };
  out.title = text("#album-count");
  out.empty = text(".marks-page .bm-empty");
  out.sub = text(".marks-page .bm-add .bm-sub");
  // Bookmark this view: asked its name, the line given.
  window.prompt = (q, v) => { out.asked.push([q, v]); return "  Rock by date  "; };
  $(".marks-page .bm-add").click();
  if (!(await until(() => $(".marks-page .bm-row")))) return { failed: "not kept" };
  out.toast = text("#toast");
  out.row = [text(".bm-row .bm-name"), text(".bm-row .bm-sub")];
  await until(() => document.querySelector(".bm-row .marks-art img"));
  out.row_covers = document.querySelectorAll(".bm-row .marks-art img").length;
  out.kept = (await (await fetch("/api/bookmarks")).json()).bookmarks.map(b => [b.name, b.view.sort, b.view.dir, b.view.genre]);
  // Back: the Library it was opened from.
  $("#topbar-back").click();
  if (!(await until(libraryUp))) return { failed: "Back didn't return to the Library" };
  out.back_to = text("#album-count").replace(/ · .*/, "");
  // The Library's view changed; the bookmark brings it back.
  libView.sort = "album"; libView.dir = "asc"; libView.genre = []; applyLibView();
  await until(() => !/matching/.test(text("#album-count")));
  window.__showBookmarks();
  if (!(await until(() => $(".marks-page .bm-row .bm-open")))) return { failed: "no rows" };
  $(".marks-page .bm-row .bm-open").click();
  if (!(await until(() => libraryUp() && /matching/.test(text("#album-count"))))) return { failed: "the bookmark didn't open the Library" };
  out.opened = [libView.sort, libView.dir, libView.genre, text(".lib-ctl-sort")];
  out.stored = JSON.parse(localStorage.getItem("rra-library-view") || "{}").genre;
  // Home: the row, with its tile.
  $("#topbar-back").click();
  if (!(await until(() => shown(homeRow()) && document.querySelector("#home-bookmarks .home-bookmark-tile")))) return { failed: "no Home row" };
  out.home_row_after = shown(homeRow());
  out.tile = [text("#home-bookmarks .home-bookmark-tile .album-title"), document.querySelector("#home-bookmarks .home-bookmark-tile").getAttribute("aria-label")];
  // Its title: the screen; Rename and Delete there.
  $("#home-bookmarks-title").click();
  if (!(await until(() => $(".marks-page .bm-row")))) return { failed: "no screen from Home" };
  window.prompt = (q, v) => { out.asked.push([q, v]); return "Rock, newest"; };
  $('.bm-row [data-parity="bookmarks.rename"]').click();
  await until(() => text(".bm-row .bm-name") === "Rock, newest");
  out.renamed = text(".bm-row .bm-name");
  $('.bm-row [data-parity="bookmarks.delete"]').click();
  if (!(await until(() => shown($("#confirm-overlay")) && text("#confirm-msg")))) return { failed: "not asked" };
  out.confirm = text("#confirm-msg");
  $("#confirm-yes").click();
  await until(() => $(".marks-page .bm-empty"));
  out.after_delete = text(".marks-page .bm-empty");
  $("#topbar-back").click();
  await until(() => document.querySelectorAll("#home-library .album").length > 1);
  await sleep(1500);
  out.home_row_gone = !shown(homeRow());
  return out;
})()`;

test("bookmarks in a browser: the Library's ribbon, Bookmark this view, Back to the Library, a tap opens the view saved; Home's row while there are any", { skip, timeout: 120000 }, async () => {
  const lib = makeLibrary();
  const srv = createServer({ port: PORT, musicDir: lib.music, dataDir: lib.data, serverIp: "127.0.0.1", sonosHosts: [], upnpMulticast: false, identify: false });
  await srv.start();
  try {
    const token = await signIn(B);
    const H = { Authorization: "Bearer " + token };
    for (let i = 0; i < 100; i++) {
      const s = await (await fetch(B + "/api/status", { headers: H })).json();
      if (s.index_count >= 3 && !s.library_importing) break;
      await new Promise(r => setTimeout(r, 100));
    }
    const b = await Browser.launch({ width: 390, height: 844 });
    let r;
    try {
      const page = await b.page(B + "/", { cookies: [{ name: "musicd_session", value: token, url: B }] });
      r = await page.eval(DRIVER);
      assert.deepEqual(page.errors, []);
    } finally { await b.close(); }
    assert.equal(r.failed, undefined, r.failed);
    assert.equal(r.home_row_before, false, "no row on Home while there are no bookmarks");
    assert.deepEqual(r.ribbon_after, ["focus", "sort", "bookmarks"], "the ribbon after Focus and Sort");
    assert.equal(r.title, "Bookmarks");
    assert.equal(r.empty, "No bookmarks yet. Set the Library's Focus and Sort, then bookmark it here to come back to it in one tap.");
    assert.equal(r.sub, "Release date ↓ · 1 in Focus", "the Library's view in a line");
    assert.deepEqual(r.asked[0], ["Name this bookmark", "Release date ↓ · 1 in Focus"]);
    assert.equal(r.toast, "Bookmarked “Rock by date”");
    assert.deepEqual(r.row, ["Rock by date", "Release date ↓ · 1 in Focus"]);
    assert.ok(r.row_covers >= 1, "its first albums' covers");
    assert.deepEqual(r.kept, [["Rock by date", "year", "desc", ["Rock"]]], "kept on the server");
    assert.equal(r.back_to, "Library", "Back returns to the Library");
    assert.deepEqual(r.opened.slice(0, 3), ["year", "desc", ["Rock"]], "the Library as the bookmark saved it");
    assert.match(r.opened[3], /^Release date/);
    assert.deepEqual(r.stored, ["Rock"], "kept as the Library's own view");
    assert.equal(r.home_row_after, true, "Home's row once there is one");
    assert.deepEqual(r.tile, ["Rock by date ↓", "Rock by date"], "its name and way");
    assert.deepEqual(r.asked[1], ["Rename this bookmark", "Rock by date"]);
    assert.equal(r.renamed, "Rock, newest");
    assert.equal(r.confirm, "Delete the bookmark “Rock, newest”? The albums stay where they are.");
    assert.match(r.after_delete, /^No bookmarks yet/);
    assert.equal(r.home_row_gone, true, "Home's row gone with the last one");
  } finally { await srv.stop(); }
});
