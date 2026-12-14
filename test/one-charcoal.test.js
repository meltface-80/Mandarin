"use strict";
/*
 * One charcoal (item 624): every screen of the page stands on the same ground,
 * the palette's --bg (#17191c), as the Android app's Palette.BG. A screen's
 * ground is the colour behind what is on it: the topmost element at the
 * screen's middle that is painted and spans the screen (a tile, a card or a
 * sheet over it is not the ground). Opened at a phone held upright: Home, a
 * row's wall, an album, Now playing, Settings and one of its pages, search, an
 * artist, each of the side menu's screens; and the pages of their own: Shelf,
 * the wall display, sign-in, and /display and /shelf while switched off.
 * Skipped where no Chromium or Chrome is found.
 */
const test = require("node:test");
const assert = require("node:assert");
const { started } = require("./helpers");
const { Browser, findBrowser } = require("./browser-harness");
const { built } = require("./server");

const skip = built() || (!findBrowser() && !process.env.CI && "no Chromium or Chrome (set CHROME_PATH)");
const CHARCOAL = "rgb(23, 25, 28)";

// In the page: waiting, what is shown, and the screen's ground.
const KIT = `
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const until = async (fn, ms = 10000) => { const t0 = Date.now(); while (!fn()) { if (Date.now() - t0 > ms) return false; await sleep(50); } return true; };
  const shown = (el) => !!el && !el.classList.contains("hidden") && getComputedStyle(el).display !== "none" && el.getClientRects().length > 0;
  const $ = (s) => document.querySelector(s);
  const ground = () => {
    const w = innerWidth, h = innerHeight;
    const painted = (el) => { const c = getComputedStyle(el).backgroundColor; return c !== "transparent" && !/rgba\\(.*, 0\\)$/.test(c) ? c : null; };
    for (const el of document.elementsFromPoint(w / 2, h / 2)) {
      const r = el.getBoundingClientRect(), c = painted(el);
      if (c && r.width >= w * 0.95 && r.height >= h * 0.6) return c + " (" + (el.id ? "#" + el.id : el.tagName.toLowerCase() + "." + [...el.classList].join(".")) + ")";
    }
    return (painted(document.body) || painted(document.documentElement) || "none") + " (body)";
  };`;

const MAIN = `(async () => { ${KIT}
  const out = {};
  const esc = async () => { for (let i = 0; i < 3; i++) { document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true })); await sleep(250); } };
  await until(() => document.querySelector("#home-random .album, #home-today .album, #home-library .album"), 20000);
  await sleep(400);
  out.home = ground();
  const row = [...document.querySelectorAll(".home-section-title.home-section-link")].find(shown);
  if (row) { row.click(); await until(() => !shown($("#home-view")), 5000); await sleep(500); out.wall = ground(); window.__showHome && window.__showHome(); await sleep(400); }
  ($("#home-library .album") || $(".album")).click();
  await until(() => shown($("#album-modal")), 8000); await sleep(600);
  out.album = ground();
  $("#modal-close-btn").click(); await sleep(400);
  $("#settings-toggle").click(); await sleep(500);
  out.settings = ground();
  document.querySelector('#settings-overlay .settings-nav-item[data-pane="account"]').click(); await sleep(500);
  out.settings_page = ground();
  await esc(); $("#settings-overlay .settings-backdrop") && !$("#settings-overlay").classList.contains("hidden") && $("#settings-overlay .settings-backdrop").click(); await sleep(400);
  $("#search-open").click(); await sleep(400);
  out.search = ground();
  await esc();
  window.__showArtistAlbums("Artist A"); await until(() => window.__artistViewActive && window.__artistViewActive(), 8000); await sleep(400);
  out.artist = ground();
  window.__showHome && window.__showHome(); await sleep(300);
  const skipItems = ["shelf", "rescan-library", "offline-mode", "settings-toggle"];
  const items = [...document.querySelectorAll(".menu-item")].filter(b => !b.classList.contains("hidden") && !skipItems.includes(b.dataset.action)).map(b => b.dataset.action || b.dataset.target);
  for (const key of items) {
    const open = $("#tnav-menu") && shown($("#tnav-menu")) ? $("#tnav-menu") : $("#menu-toggle");
    open.click(); await sleep(450);
    const b = [...document.querySelectorAll(".menu-item")].find(x => (x.dataset.action || x.dataset.target) === key);
    b.click(); await sleep(1200);
    out["menu " + key] = ground();
    await esc(); window.__showHome && window.__showHome(); await sleep(300);
  }
  return out;
})()`;

const PLAIN = `(async () => { ${KIT} await sleep(1500); return ground(); })()`;

test("one charcoal: every screen of the page on the palette's ground (item 624)", { skip, timeout: 300000 }, async (t) => {
  const { base, token, api } = await started(t);
  const b = await Browser.launch({ width: 412, height: 915 });
  t.after(() => b.close());
  const cookies = [{ name: "musicd_session", value: token, url: base }];
  const grounds = {};
  const page = await b.page(base + "/", { cookies, touch: true });
  Object.assign(grounds, await page.eval(MAIN));
  await api("settings/shelf", { enabled: true });
  grounds.shelf = await (await b.page(base + "/shelf", { cookies, touch: true })).eval(PLAIN);
  grounds.display = await (await b.page(base + "/display", { cookies, touch: true })).eval(PLAIN);
  // Sign-in as it is first drawn: its script asks nothing (it would go on to the page, as this install needs no sign-in).
  grounds.login = await (await b.page(base + "/login", { touch: true, init: "window.fetch = () => new Promise(() => {});" })).eval(PLAIN);
  await api("settings/shelf", { enabled: false });
  await api("settings/display", { enabled: false, seconds: 10 });
  grounds.shelf_off = await (await b.page(base + "/shelf", { cookies, touch: true })).eval(PLAIN);
  grounds.display_off = await (await b.page(base + "/display", { cookies, touch: true })).eval(PLAIN);
  const off = Object.entries(grounds).filter(([, g]) => !g.startsWith(CHARCOAL));
  assert.deepEqual(off, [], "screens off the charcoal:\n" + JSON.stringify(grounds, null, 1));
});

/*
 * The Android app's screens on the same ground, read from its sources (no device here): every screen-filling
 * Box, Column or Surface is painted Palette.BG (the theme's background), and every Activity's own view the same
 * charcoal. A drawer or a scrim over a screen is not a screen: the Shelf's queue (a drawer) and its sheets' scrim.
 */
test("one charcoal: the app's screens on Palette.BG (item 624)", () => {
  const fs = require("fs"), path = require("path");
  const dir = path.join(__dirname, "..", "android", "app", "src", "main", "java", "com", "musicd", "server", "android");
  const GROUND = /^(paletteColor\(Palette\.BG\)|MaterialTheme\.colorScheme\.background|bg)$/;
  const NOT_SCREENS = new Set(["ShelfQueue.kt", "ShelfSheets.kt"]);
  const off = [];
  for (const f of fs.readdirSync(dir).filter(n => n.endsWith(".kt"))) {
    const src = fs.readFileSync(path.join(dir, f), "utf8");
    for (const m of src.matchAll(/fillMaxSize\(\)\.background\(([^()]*(?:\([^()]*\))?)\)|Surface\(Modifier\.fillMaxSize\(\), color = ([^)]*\)?)\)/g)) {
      const paint = (m[1] || m[2]).trim();
      if (!GROUND.test(paint) && !paint.startsWith("Brush.") && !NOT_SCREENS.has(f)) off.push(f + ": " + paint);
    }
    for (const m of src.matchAll(/(?:setBackgroundColor\(|(?:BACKGROUND|BG) = )(0x[0-9A-Fa-f]{8})/g)) {
      if (m[1].toUpperCase() !== "0XFF17191C") off.push(f + ": " + m[1]);
    }
  }
  assert.deepEqual(off, [], "the app's screens off the charcoal");
});
