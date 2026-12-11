"use strict";
/*
 * The page against the screens contract (docs/specs/screens.json,
 * docs/specs/native-parity.md): each screen the Android app draws natively,
 * opened on the page in a browser at a phone's size, shows what the contract
 * says and nothing it doesn't. Every control on it and every thing it shows
 * carries a contract key (data-parity); every key in the contract is there,
 * where and when the contract says, called what it says. A button added to
 * the page and not to the contract fails here; one added to the contract
 * fails in the app's gate (npm run parity) until the app has it too.
 * Skipped where no Chromium or Chrome is found.
 */
const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const path = require("path");
const ports = require("./ports");
const { pdf } = require("./fixtures");
const { started, until } = require("./helpers");
const { FakeHousehold } = require("./fake-sonos");
const { FakeWeb } = require("./fake-web");
const { pitchforkPages, fakeQobuz } = require("./fake-pitchfork");
const { Browser, findBrowser } = require("./browser-harness");
const { built } = require("./server");
const contract = require("../docs/specs/screens.json");
const { CHECK } = require("./parity-check");

const skip = built() || (!findBrowser() && !process.env.CI && "no Chromium or Chrome (set CHROME_PATH)");

/* Now playing on the page: an album played to the Kitchen, then the mini player tapped. */
const OPEN_NOW_PLAYING = `(async () => {
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const until = async (fn, ms = 30000) => { const t0 = Date.now(); while (!fn()) { if (Date.now() - t0 > ms) return false; await sleep(50); } return true; };
  const shown = e => !!e && e.getClientRects().length > 0;
  const $ = s => document.querySelector(s);
  await until(() => $("#home-library .album") && /Kitchen/.test(($("#mt-kicker") || {}).textContent || ""));
  $("#home-library .album").click();
  const playBtn = () => [...document.querySelectorAll("#modal-actions .action-btn")].find(b => /^Play Now$/.test(b.textContent.trim()) && shown(b));
  if (!(await until(() => playBtn()))) return "no Play Now";
  playBtn().click();
  $("#modal-close-btn").click();
  await until(() => !shown($("#album-modal")));
  if (!(await until(() => /Song/.test(($("#mt-title") || {}).textContent || "")))) return "nothing playing";
  for (let i = 0; i < 6 && !shown($("#np-screen")); i++) { $(".mt-info").click(); await until(() => shown($("#np-screen")), 2500); }
  if (!shown($("#np-screen"))) return "no Now playing";
  await until(() => /^\\d+:\\d\\d$/.test(($("#np-tot") || {}).textContent || "") && $("#np-tot").textContent !== "0:00");
  await sleep(500);
  return "open";
})()`;

/* Now playing's Queue tab, a track played (so there is a "played earlier") and two to come. */
const OPEN_QUEUE = `(async () => {
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const until = async (fn, ms = 30000) => { const t0 = Date.now(); while (!fn()) { if (Date.now() - t0 > ms) return false; await sleep(50); } return true; };
  const $ = s => document.querySelector(s);
  if (await ${OPEN_NOW_PLAYING} !== "open") return "no Now playing";
  await until(() => !$("#np-next").disabled); $("#np-next").click();
  if (!(await until(() => /Song 2/.test(($("#np-track") || {}).textContent || "")))) return "no next track";
  document.querySelector('.modal-tab[data-tab="queue"]').click();
  if (!(await until(() => $(".q-history-head") && document.querySelectorAll("#queue-list [data-parity='queue.track']").length === 2, 15000))) return "no queue";
  await sleep(500);
  return "open";
})()`;

/* The page's yes-or-no sheet, as a queue's Play from here asks it. */
const OPEN_CONFIRM = `(async () => {
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  for (let i = 0; i < 400 && !window.__confirmDialog; i++) await sleep(50);
  window.__confirmDialog('Play from "Song 3"?');
  await sleep(300);
  return document.getElementById("confirm-overlay").classList.contains("hidden") ? "not open" : "open";
})()`;

/* The Offline dialog (item 105), as the app's Offline mode has it: the server's status answered as the app answers it
   offline, a request of the page's that finds no server so the page looks at once, then the row's Offline sign tapped. */
const OPEN_OFFLINE = `(async () => {
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const btn = () => document.getElementById("offline-btn");
  for (let i = 0; i < 400 && !btn(); i++) await sleep(50);
  window.MusicdDownloads = Object.assign(window.MusicdDownloads || {}, { set() {} });
  const prev = window.fetch;
  window.fetch = function (u, o) {
    if (String((u && u.url) || u).includes("/api/status")) return Promise.resolve(new Response(JSON.stringify({ offline: true, offline_mode: true }), { headers: { "Content-Type": "application/json" } }));
    return prev.apply(this, arguments);
  };
  // Nudged again every half second: a look already under way (the page's first, slow on a busy machine) is joined, not repeated.
  for (let i = 0; i < 400 && btn().classList.contains("hidden"); i++) {
    if (i % 10 === 0) prev("/api/zones", { method: "CONNECT" }).catch(() => {});
    await sleep(50);
  }
  btn().click();
  await sleep(300);
  return document.getElementById("offline-overlay").classList.contains("hidden") ? "not open" : "open";
})()`;

/* Offline said at the top (item 134): the page offline, as OPEN_OFFLINE makes it, the pill up and not yet tapped. */
const OPEN_OFFLINE_SIGN = OPEN_OFFLINE.replace(`  btn().click();
  await sleep(300);
  return document.getElementById("offline-overlay").classList.contains("hidden") ? "not open" : "open";`, `  await sleep(300);
  const pill = document.getElementById("offline-toast");
  return pill && pill.getClientRects().length ? "open" : "no pill";`);

/* An album's page, opened from the Library row on Home (so it has a previous and a next). */
const OPEN_ALBUM = `(async () => {
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const until = async (fn, ms = 30000) => { const t0 = Date.now(); while (!fn()) { if (Date.now() - t0 > ms) return false; await sleep(50); } return true; };
  const $ = s => document.querySelector(s);
  if (!(await until(() => document.querySelectorAll("#home-library .album").length > 1))) return "no albums";
  await sleep(500);
  [...document.querySelectorAll("#home-library .album")].find(t => /Album One/.test(t.textContent)).click();
  if (!(await until(() => $("#modal-total").textContent && document.querySelectorAll("#modal-tracks li").length === 3 && $("#modal-actions .overflow-btn")))) return "no album";
  await sleep(800);
  return "open";
})()`;

/* An album's editor: Album One's page, its ⋯, Edit album; its title changed, so what the files say shows under it with Put back. */
const OPEN_ALBUM_EDIT = `(async () => {
  const opened = await ${OPEN_ALBUM};
  if (opened !== "open") return opened;
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const until = async (fn, ms = 30000) => { const t0 = Date.now(); while (!fn()) { if (Date.now() - t0 > ms) return false; await sleep(50); } return true; };
  const $ = s => document.querySelector(s);
  $("#modal-actions .overflow-btn").click();
  if (!(await until(() => $('[data-parity~="album.edit"]')))) return "no Edit album";
  $('[data-parity~="album.edit"]').click();
  if (!(await until(() => !$("#album-edit-overlay").classList.contains("hidden") && !$("#ae-save").disabled && /cover/i.test($("#ae-cover-status").textContent)))) return "no editor";
  $("#ae-title").value = "Album One (Remaster)";
  $("#ae-title").dispatchEvent(new Event("input"));
  if (!(await until(() => $('[data-parity~="album-edit.put-back"]')))) return "no Put back";
  await sleep(400);
  return "open";
})()`;

/* The Share card: Album One's page, its share button, the card drawn and its buttons under it. */
const OPEN_SHARE_CARD = `(async () => {
  const opened = await ${OPEN_ALBUM};
  if (opened !== "open") return opened;
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const until = async (fn, ms = 30000) => { const t0 = Date.now(); while (!fn()) { if (Date.now() - t0 > ms) return false; await sleep(50); } return true; };
  document.getElementById("modal-share-btn").click();
  if (!(await until(() => document.querySelector("#share-frame img") && document.querySelector("#share-actions [data-parity]")))) return "no card";
  await sleep(1500);
  return "open";
})()`;

/* Settings, as the side menu's Settings opens it; a section's page by its row ([path]: the rows tapped, in turn). */
// The Android app's bridge for its own Downloads page (item 91), there before the page's scripts as the app's WebView has it:
// two albums (one downloaded, one on its way), two places to save to, a download folder that needs all files access, and
// albums saved elsewhere, so every row the page can show is shown.
const DL_APP = `window.MusicdDownloads = (() => {
  const s = { quality: "original", location: "internal", wifiOnly: true, limitGb: 0, autoPicks: false, autoAotd: true, autoRecent: 5, awayQuality: "opus",
    places: [{ id: "internal", label: "Phone storage", free: 21474836480 }, { id: "sd", label: "SD card", free: 64424509440 }], offlineMode: false,
    folder: { access: "needed", name: "Music", path: "/storage/emulated/0/Music", chosen: true }, elsewhere: 2, moving: null, used: 1288490188,
    cacheWifi: 20, cacheMobile: 10, cacheGb: 2, cacheChoices: { wifi: [5, 10, 20, 50], mobile: [0, 5, 10, 20], gb: [1, 2, 4, 8] } };
  const albums = [{ id: 1, state: "done", done: 9, total: 9, title: "Album One", artist: "Artist A", quality: "original", bytes: 412000000, auto: false, error: "", image_key: "" },
    { id: 2, state: "downloading", done: 3, total: 8, title: "Hi Res", artist: "Artist B", quality: "opus", bytes: 0, auto: true, error: "", image_key: "" },
    { id: 3, state: "failed", done: 1, total: 6, title: "Gone Wrong", artist: "Artist C", quality: "original", bytes: 0, auto: false, error: "HTTP 404", image_key: "" }];
  return { settings: () => JSON.stringify(s), all: () => JSON.stringify(albums), ids: () => "[1]", status: () => JSON.stringify({ state: "none" }),
    set: (k, v) => { s[k] = v; }, cacheStatus: () => JSON.stringify({ used: 52428800, ahead: 4, wanted: 20, metered: false }),
    localFolder: () => "null", localAlbums: () => "[]", clearCache() {}, chooseDownloadFolder() {}, forgetDownloadFolder() {}, allowAllFiles() {}, moveDownloads() {},
    removeMany() {}, remove() {}, retry() {}, play() {}, playLocal() {}, download() {}, open() {}, chooseLocalFolder() {}, forgetLocalFolder() {}, rescanLocal() {} };
})();`;

// The Android app's WebView, by its name to the server: the page as the app has it, android.css and all (Pages.cs IsApp).
const APP_UA = "Mozilla/5.0 (Linux; Android 16) MusicDAndroid/1.0.17";

const OPEN_SETTINGS = (path, ready) => `(async () => {
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const until = async (fn, ms = 30000) => { const t0 = Date.now(); while (!fn()) { if (Date.now() - t0 > ms) return false; await sleep(50); } return true; };
  const shown = e => !!e && e.getClientRects().length > 0;
  if (!(await until(() => document.querySelectorAll("#home-library .album").length > 0))) return "no home";
  document.getElementById("settings-toggle").click();
  if (!(await until(() => shown(document.querySelector('#settings-overlay .settings-view[data-view="home"]'))))) return "no settings";
  for (const pane of ${JSON.stringify(path)}) {
    const row = [...document.querySelectorAll('#settings-overlay .settings-nav-item[data-pane="' + pane + '"]')].find(shown);
    if (!row) return "no " + pane;
    row.click();
    if (!(await until(() => shown(document.querySelector('#settings-overlay .settings-view[data-pane="' + pane + '"]'))))) return "no " + pane + " page";
  }
  if (!(await until(() => ${ready || "true"}))) return "not ready";
  await sleep(800);
  return "open";
})()`;

/* The mini player: an album played to the Kitchen, the bar showing its first track. */
const OPEN_MINI_PLAYER = `(async () => {
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const until = async (fn, ms = 30000) => { const t0 = Date.now(); while (!fn()) { if (Date.now() - t0 > ms) return false; await sleep(50); } return true; };
  const shown = e => !!e && e.getClientRects().length > 0;
  const $ = s => document.querySelector(s);
  await until(() => $("#home-library .album") && /Kitchen/.test(($("#mt-kicker") || {}).textContent || ""));
  $("#home-library .album").click();
  const playBtn = () => [...document.querySelectorAll("#modal-actions .action-btn")].find(b => /^Play Now$/.test(b.textContent.trim()) && shown(b));
  if (!(await until(() => playBtn()))) return "no Play Now";
  playBtn().click();
  $("#modal-close-btn").click();
  await until(() => !shown($("#album-modal")));
  if (!(await until(() => /Song/.test(($("#mt-title") || {}).textContent || "") && $("#mt-playpause").getAttribute("aria-label") === "Pause"))) return "nothing playing";
  await sleep(500);
  return shown($("#mini-transport")) ? "open" : "no mini player";
})()`;

/* An album's booklet: Album One's page (its folder given one before this runs), the book on its cover tapped. */
const OPEN_BOOKLET = `(async () => {
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const until = async (fn, ms = 30000) => { const t0 = Date.now(); while (!fn()) { if (Date.now() - t0 > ms) return false; await sleep(50); } return true; };
  const shown = e => !!e && e.getClientRects().length > 0;
  const $ = s => document.querySelector(s);
  if (!(await until(() => document.querySelectorAll("#home-library .album").length > 1))) return "no albums";
  [...document.querySelectorAll("#home-library .album")].find(t => /Album One/.test(t.textContent)).click();
  if (!(await until(() => shown($("#modal-booklet")), 15000))) return "no booklet";
  $("#modal-booklet").click();
  if (!(await until(() => shown($("#booklet-viewer")) && $("#booklet-viewer .booklet-page"), 10000))) return "no viewer";
  await sleep(300);
  return "open";
})()`;

/* The Artists wall (item 130): the row's Artists tapped, the round pictures and the count up. */
const OPEN_ARTISTS = `(async () => {
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const until = async (fn, ms = 30000) => { const t0 = Date.now(); while (!fn()) { if (Date.now() - t0 > ms) return false; await sleep(50); } return true; };
  if (!(await until(() => document.querySelectorAll("#home-library .album").length > 1 && /Kitchen/.test((document.getElementById("mt-kicker") || {}).textContent || "")))) return "no Home";
  await sleep(400);
  document.getElementById("tnav-artists").click();
  if (!(await until(() => /Artists · \\d/.test(document.getElementById("album-count").textContent) && document.querySelectorAll("#album-grid .artist-tile").length >= 1))) return "no artists";
  await sleep(600);
  return "open";
})()`;

/* The touch layout's row: on Home, as the page opens on a phone. */
const OPEN_NAV = `(async () => {
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const until = async (fn, ms = 30000) => { const t0 = Date.now(); while (!fn()) { if (Date.now() - t0 > ms) return false; await sleep(50); } return true; };
  if (!(await until(() => document.querySelector("#home-library .album")))) return "no Home";
  await sleep(300);
  return document.getElementById("touch-nav").getClientRects().length ? "open" : "no row";
})()`;

/* The Library wall: Home's Library heading tapped, the wall's tiles and its count up. */
const OPEN_LIBRARY = `(async () => {
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const until = async (fn, ms = 30000) => { const t0 = Date.now(); while (!fn()) { if (Date.now() - t0 > ms) return false; await sleep(50); } return true; };
  if (!(await until(() => document.querySelectorAll("#home-library .album").length > 1 && /Kitchen/.test((document.getElementById("mt-kicker") || {}).textContent || "")))) return "no Home";
  await sleep(400);
  const up = () => /Library · \\d/.test(document.getElementById("album-count").textContent) && document.querySelectorAll("#album-grid .album:not(.skeleton)").length >= 3;
  const banner = () => { const b = document.getElementById("status-banner"); return !!b && !b.classList.contains("hidden"); };
  // Asked for while the library is being read again (the suite's own files changing under the watch), the wall says so
  // and waits to be entered again: Back to Home and in once more, a few times.
  for (let tries = 0; tries < 6; tries++) {
    document.getElementById("home-library-title").click();
    if (await until(() => up() || banner(), 8000) && up()) { await sleep(500); return "open"; }
    document.getElementById("topbar-back").click();
    await sleep(2000);
  }
  return "no wall";
})()`;

/* A wall Home links to: Random albums (its heading tapped), the one wall the suite's library always fills. */
const OPEN_WALL = `(async () => {
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const until = async (fn, ms = 30000) => { const t0 = Date.now(); while (!fn()) { if (Date.now() - t0 > ms) return false; await sleep(50); } return true; };
  // Home as painted from its cache comes first; the startup's own showHome() follows once the rooms are loaded (the mini player names one), and would undo a wall opened before it.
  if (!(await until(() => document.querySelectorAll("#home-library .album").length > 1 && /Kitchen/.test((document.getElementById("mt-kicker") || {}).textContent || "")))) return "no Home";
  await sleep(400);
  document.getElementById("home-random-title").click();
  if (!(await until(() => /Random albums/.test(document.getElementById("album-count").textContent) && document.querySelectorAll("#album-grid .album:not(.skeleton)").length >= 3))) return "no wall";
  await sleep(500);
  return "open";
})()`;

/* An artist's page: Artist A's, as an album's artist link opens it. */
const OPEN_ARTIST = `(async () => {
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const until = async (fn, ms = 30000) => { const t0 = Date.now(); while (!fn()) { if (Date.now() - t0 > ms) return false; await sleep(50); } return true; };
  if (!(await until(() => document.querySelectorAll("#home-library .album").length > 1 && /Kitchen/.test((document.getElementById("mt-kicker") || {}).textContent || "")))) return "no Home";
  await sleep(400);
  window.__showArtistAlbums("Artist A");
  if (!(await until(() => /albums? · Artist A/.test(document.getElementById("album-count").textContent) && document.querySelectorAll("#album-grid .album").length >= 1))) return "no artist";
  await sleep(800);
  return "open";
})()`;

/* Home, as the page opens on a phone, its rows drawn: the strip's Random Album, and today's album where it hasn't been played
   today (the day's album leaves Home once played, and the day decides which album it is: on a day it is the one an earlier
   screen's check plays, Home comes up without it, which is Home as well). */
const OPEN_HOME = `(async () => {
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const until = async (fn, ms = 30000) => { const t0 = Date.now(); while (!fn()) { if (Date.now() - t0 > ms) return false; await sleep(50); } return true; };
  const day = await fetch("/api/home/album-of-the-day", { cache: "no-store" }).then(r => r.json()).catch(() => null);
  const today = () => !(day && day.album) || document.querySelector("#home-today .home-aotd");
  // The Library's bookmark (item 567, put in by the test) on its row, its 2 × 2 drawn.
  if (!(await until(() => document.querySelectorAll("#home-library .album").length > 1 && document.querySelectorAll("#home-genres .home-genre-card").length > 0 &&
    document.querySelectorAll("#home-bookmarks .home-bookmark-tile .marks-art img").length > 0 &&
    today() && /Kitchen/.test((document.getElementById("mt-kicker") || {}).textContent || "")))) return "no Home";
  await sleep(500);
  return "open";
})()`;

/* Smart Picks: the day's picks there (put in by the test), the row's heading tapped, the cards up. */
// The Library's bookmarks (item 567): one made by the test, the screen from the side menu, its row and its 2 × 2 drawn.
const OPEN_BOOKMARKS = `(async () => {
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const until = async (fn, ms = 30000) => { const t0 = Date.now(); while (!fn()) { if (Date.now() - t0 > ms) return false; await sleep(50); } return true; };
  if (!(await until(() => document.querySelectorAll("#home-library .album").length > 1 && /Kitchen/.test((document.getElementById("mt-kicker") || {}).textContent || "")))) return "no Home";
  window.__showBookmarks();
  if (!(await until(() => document.querySelectorAll(".marks-page .bm-row .marks-art img").length > 0))) return "no list";
  await sleep(300);
  return "open";
})()`;
// A bookmark of the Library's, for Home's row and the Bookmarks screen (item 567).
const BOOKMARK = (api) => api("bookmarks", { name: "Rock, newest first", view: { sort: "year", dir: "desc", genre: ["Rock"] } });
// Listening History (item 552): from the side menu, its list drawn.
const OPEN_HISTORY = `(async () => {
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const until = async (fn, ms = 30000) => { const t0 = Date.now(); while (!fn()) { if (Date.now() - t0 > ms) return false; await sleep(50); } return true; };
  if (!(await until(() => document.querySelectorAll("#home-library .album").length > 1 && /Kitchen/.test((document.getElementById("mt-kicker") || {}).textContent || "")))) return "no Home";
  window.__showListenHistory();
  if (!(await until(() => document.querySelectorAll(".history-page .history-row").length > 1))) return "no list";
  await sleep(300);
  return "open";
})()`;

const OPEN_PICKS = `(async () => {
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const until = async (fn, ms = 30000) => { const t0 = Date.now(); while (!fn()) { if (Date.now() - t0 > ms) return false; await sleep(50); } return true; };
  if (!(await until(() => document.querySelectorAll("#home-library .album").length > 1 && /Kitchen/.test((document.getElementById("mt-kicker") || {}).textContent || "")))) return "no Home";
  let made = false;
  for (let i = 0; i < 60 && !made; i++) { made = ((await (await fetch("/api/smart-picks")).json()).picks || []).length > 0; if (!made) await sleep(500); }
  if (!made) return "no picks";
  showSmartPicks();
  if (!(await until(() => /Smart Picks/.test(document.getElementById("album-count").textContent) && document.querySelectorAll("#album-grid .pick-card-full").length > 0))) return "no screen";
  await sleep(500);
  return "open";
})()`;

/* Smart Picks' sheets (item 550): the screen opened, then Why these picks, Tune, or the first pick's own Tune tapped. */
const OPEN_PICK_SHEET = (button, ready) => `(async () => {
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const until = async (fn, ms = 30000) => { const t0 = Date.now(); while (!fn()) { if (Date.now() - t0 > ms) return false; await sleep(50); } return true; };
  const opened = await ${OPEN_PICKS};
  if (opened !== "open") return opened;
  const b = document.querySelector('[data-parity~="${button}"]');
  if (!b) return "no ${button}";
  b.click();
  if (!(await until(() => !!document.querySelector('.lib-sheet [data-parity~="${ready}"]')))) return "no ${ready}";
  await sleep(600);
  return "open";
})()`;

/* Random Album's choice: the tile in the strip tapped, the disc's turn waited out, the album offered. */
const OPEN_RANDOM_PICK = `(async () => {
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const until = async (fn, ms = 30000) => { const t0 = Date.now(); while (!fn()) { if (Date.now() - t0 > ms) return false; await sleep(50); } return true; };
  if (!(await until(() => document.getElementById("home-unheard-tile") && /Kitchen/.test((document.getElementById("mt-kicker") || {}).textContent || "")))) return "no Home";
  document.getElementById("home-unheard-tile").click();
  if (!(await until(() => !document.getElementById("random-pick-overlay").classList.contains("hidden") && document.getElementById("random-pick-title").textContent, 15000))) return "no pick";
  await sleep(300);
  return "open";
})()`;

/* The search: the row's Search tapped on Home, "artist" typed; the library's artists as chips and its albums as tiles. */
const OPEN_SEARCH = `(async () => {
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const until = async (fn, ms = 30000) => { const t0 = Date.now(); while (!fn()) { if (Date.now() - t0 > ms) return false; await sleep(50); } return true; };
  if (!(await until(() => document.querySelectorAll("#home-library .album").length > 1 && /Kitchen/.test((document.getElementById("mt-kicker") || {}).textContent || "")))) return "no Home";
  await sleep(400);
  document.getElementById("tnav-search").click();
  const field = document.getElementById("search-input");
  if (!(await until(() => document.getElementById("topbar-search").classList.contains("is-open")))) return "no field";
  field.value = "artist"; field.dispatchEvent(new Event("input", { bubbles: true }));
  if (!(await until(() => document.querySelectorAll("#album-grid .search-chip").length > 0 && document.querySelectorAll("#album-grid .album").length > 0 &&
    /album/.test(document.getElementById("search-status").textContent)))) return "no results";
  await sleep(1500);
  return "open";
})()`;

/* The side menu: the row's Menu tapped (item 296: Home's top left from item 210), the library's age under Rescan. */
const OPEN_MENU = `(async () => {
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const until = async (fn, ms = 30000) => { const t0 = Date.now(); while (!fn()) { if (Date.now() - t0 > ms) return false; await sleep(50); } return true; };
  if (!(await until(() => document.querySelectorAll("#home-library .album").length > 1 && /Kitchen/.test((document.getElementById("mt-kicker") || {}).textContent || "")))) return "no Home";
  await sleep(400);
  document.getElementById("tnav-menu").click();
  if (!(await until(() => !document.getElementById("menu-overlay").classList.contains("hidden") && /albums/.test(document.getElementById("rescan-sub").textContent)))) return "no menu";
  await sleep(600);
  return "open";
})()`;

/* Group zones and Device power: the page's sheets, opened as Play on opens them, in the room the mini player is in. */
const OPEN_GROUP = `(async () => {
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const until = async (fn, ms = 30000) => { const t0 = Date.now(); while (!fn()) { if (Date.now() - t0 > ms) return false; await sleep(50); } return true; };
  if (!(await until(() => /Kitchen/.test((document.getElementById("mt-kicker") || {}).textContent || "")))) return "no room";
  openGroupSheet();
  if (!(await until(() => document.querySelectorAll(".lib-sheet .group-row").length > 1))) return "no rows";
  await sleep(600);
  return "open";
})()`;
const OPEN_POWER = `(async () => {
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const until = async (fn, ms = 30000) => { const t0 = Date.now(); while (!fn()) { if (Date.now() - t0 > ms) return false; await sleep(50); } return true; };
  if (!(await until(() => /Kitchen/.test((document.getElementById("mt-kicker") || {}).textContent || "")))) return "no room";
  openDevicePowerSheet();
  if (!(await until(() => !!document.querySelector(".lib-sheet .lib-sheet-note, .lib-sheet .dev-row")))) return "no sheet";
  await sleep(600);
  return "open";
})()`;

/* Pitchfork: the side menu's Pitchfork, its Latest Reviews read; then a review's page, the first one's (an album the library has). */
const OPEN_PITCHFORK = `(async () => {
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const until = async (fn, ms = 30000) => { const t0 = Date.now(); while (!fn()) { if (Date.now() - t0 > ms) return false; await sleep(50); } return true; };
  if (!(await until(() => document.querySelectorAll("#home-library .album").length > 0))) return "no Home";
  document.getElementById("pitchfork-toggle").click();
  if (!(await until(() => document.querySelectorAll("#pitchfork-list .pf-card").length > 3))) return "no reviews";
  await sleep(600);
  return "open";
})()`;
const OPEN_PITCHFORK_REVIEW = `(async () => {
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const until = async (fn, ms = 30000) => { const t0 = Date.now(); while (!fn()) { if (Date.now() - t0 > ms) return false; await sleep(50); } return true; };
  if (!(await until(() => document.querySelectorAll("#home-library .album").length > 0))) return "no Home";
  document.getElementById("pitchfork-toggle").click();
  if (!(await until(() => document.querySelectorAll("#pitchfork-list .pf-card").length > 3))) return "no reviews";
  document.querySelector("#pitchfork-list .pf-card").click();
  if (!(await until(() => !!document.querySelector("#pitchfork-detail .pf-action-primary")))) return "no review";
  await sleep(600);
  return "open";
})()`;

/* The Qobuz browser: signed in to the stand-in Qobuz, opened from its hidden button, a search made (its artists and albums); then an artist of it. */
const SERVICE_KIT = `
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const until = async (fn, ms = 30000) => { const t0 = Date.now(); while (!fn()) { if (Date.now() - t0 > ms) return false; await sleep(50); } return true; };
  if (!(await until(() => document.querySelectorAll("#home-library .album").length > 0))) return "no Home";
  await fetch("/api/settings/qobuz/signin", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ username: "tester@example.com", password: "pw" }) });
  document.getElementById("qobuz-toggle").click();
  // The stand-in's albums are years old: New Releases answers with none (its status says so), then the search.
  if (!(await until(() => /releases/.test(document.getElementById("qobuz-nr-status").textContent) && !/Loading/.test(document.getElementById("qobuz-nr-status").textContent)))) return "no releases";
  const input = document.getElementById("qobuz-search-input");
  input.value = "Q"; input.dispatchEvent(new Event("input", { bubbles: true }));
  input.value = "Q Artist"; input.dispatchEvent(new Event("input", { bubbles: true }));
  if (!(await until(() => document.querySelectorAll("#qobuz-artists .qobuz-artist-chip").length > 0 && /albums for/.test(document.getElementById("qobuz-nr-status").textContent)))) return "no search";
  input.blur();`;
const OPEN_SERVICE = `(async () => { ${SERVICE_KIT}
  await sleep(600);
  return "open";
})()`;
const OPEN_SERVICE_ARTIST = `(async () => { ${SERVICE_KIT}
  document.querySelector("#qobuz-artists .qobuz-artist-chip").click();
  if (!(await until(() => !!document.querySelector("#qobuz-artist-head .qobuz-artist-head-name") && document.querySelectorAll("#qobuz-nr-list .qobuz-tile").length > 0))) return "no artist";
  await sleep(600);
  return "open";
})()`;

/* The Shelf (/shelf, item 207), switched on, its gestures' help put away: at rest, the zone's state read (Kitchen),
   its volume to be had; then its choices opened, or the case in front turned over into the album view. */
const SHELF_KIT = `
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const until = async (fn, ms = 30000) => { const t0 = Date.now(); while (!fn()) { if (Date.now() - t0 > ms) return false; await sleep(50); } return true; };
  const $ = s => document.querySelector(s);
  const S = () => window.__shelfState && window.__shelfState();
  if (!(await until(() => S() && S().N > 0 && S().mode === "idle" && /Kitchen/.test($("#mt-zone").textContent) && !$("#mt-vol-btn").disabled))) return "no shelf";
  await sleep(500);`;
const OPEN_SHELF = `(async () => { ${SHELF_KIT} return "open"; })()`;
const OPEN_SHELF_CHOICES = `(async () => { ${SHELF_KIT}
  $("#pick-tab").click();
  if (!(await until(() => S().pick && document.querySelectorAll("#tiles .tile").length > 0))) return "no choices";
  await sleep(600);
  return "open";
})()`;
const SHELF = { url: "/shelf", before: (api) => api("settings/shelf", { enabled: true }), init: `localStorage.setItem("rra-shelf-help", JSON.stringify({ seen: "", never: true }));` };

/* How the page is brought to each screen of the contract, and what holds it; `shared`: screens of the contract's under the same root, held by their own checks. */
const SCREENS = {
  // Home and what opens from it first, before any screen's check plays an album: today's album is still on Home, so its badge is checked too.
  "home": { open: OPEN_HOME, root: "body", shared: ["mini-player", "nav"], before: BOOKMARK },
  "picks": { open: OPEN_PICKS, root: "body", shared: ["mini-player", "nav"] },
  "history": { open: OPEN_HISTORY, root: ".history-page" },
  "bookmarks": { open: OPEN_BOOKMARKS, root: ".marks-page", before: BOOKMARK },
  "picks-why": { open: OPEN_PICK_SHEET("picks.why", "picks-why.seed"), root: ".lib-sheet-backdrop" },
  "picks-tune": { open: OPEN_PICK_SHEET("picks.tune", "picks-tune.window"), root: ".lib-sheet-backdrop" },
  "pick-tune": { open: OPEN_PICK_SHEET("picks.pick-tune", "pick-tune.more"), root: ".lib-sheet-backdrop" },
  "random-pick": { open: OPEN_RANDOM_PICK, root: "#random-pick-overlay" },
  "now-playing": { open: OPEN_NOW_PLAYING, root: "#album-modal .modal-panel" },
  "queue": { open: OPEN_QUEUE, root: "#album-modal .modal-panel" },
  "confirm": { open: OPEN_CONFIRM, root: "#confirm-overlay" },
  "mini-player": { open: OPEN_MINI_PLAYER, root: "#mini-transport" },
  "nav": { open: OPEN_NAV, root: "#touch-nav" },
  "booklet": { open: OPEN_BOOKLET, root: "#booklet-viewer" },
  "album": { open: OPEN_ALBUM, root: "#album-modal .modal-panel" },
  "album-edit": { open: OPEN_ALBUM_EDIT, root: "#album-edit-overlay .album-edit-sheet" },
  "share-card": { open: OPEN_SHARE_CARD, root: "#share-overlay .share-panel" },
  "settings": { open: OPEN_SETTINGS([], `/Mandarin v/.test(document.getElementById("settings-version").textContent)`), root: '#settings-overlay .settings-view[data-view="home"]' },
  "settings-setup": { open: OPEN_SETTINGS(["setup"]), root: '#settings-overlay .settings-view[data-pane="setup"]' },
  "settings-account": { open: OPEN_SETTINGS(["account"], `document.querySelectorAll("#acct-devices .acct-device").length > 0`), root: '#settings-overlay .settings-view[data-pane="account"]' },
  "settings-picks": { open: OPEN_SETTINGS(["setup", "smartpicks"]), root: '#settings-overlay .settings-view[data-pane="smartpicks"]' },
  "settings-ui": { open: OPEN_SETTINGS(["setup", "ui"]), root: '#settings-overlay .settings-view[data-pane="ui"]' },
  "settings-display": { open: OPEN_SETTINGS(["setup", "display"]), root: '#settings-overlay .settings-view[data-pane="display"]' },
  "settings-shelf": { open: OPEN_SETTINGS(["setup", "shelfset"]), root: '#settings-overlay .settings-view[data-pane="shelfset"]' },
  "settings-homescreen": { open: OPEN_SETTINGS(["setup", "homescreen"], `document.querySelectorAll("#home-rows-list .home-row-item").length > 0`), root: '#settings-overlay .settings-view[data-pane="homescreen"]' },
  "power-cover": { open: `(async () => { const t0 = Date.now(); while (!window.__serverAwayScreen) { if (Date.now() - t0 > 20000) return "no power"; await new Promise(r => setTimeout(r, 50)); } window.__serverAwayScreen("Restarting Mandarin…", "This page reloads when it's back.", 3600000); return "open"; })()`, root: "#power-cover" },
  "settings-services": { open: OPEN_SETTINGS(["streaming"], `!!document.querySelector('[data-parity="settings-services.qobuz"]')`), root: '#settings-overlay .settings-view[data-pane="streaming"]' },
  "settings-service": { open: OPEN_SETTINGS(["streaming", "qobuz"], `!!document.getElementById("qobuz-status").textContent`), root: '#settings-overlay .settings-view[data-pane="qobuz"]' },
  "settings-downloads": { open: OPEN_SETTINGS(["setup", "downloads"], `!!document.getElementById("dl-cache-status")`), root: '#settings-overlay .settings-view[data-pane="downloads"]', init: DL_APP, app: true },
  "settings-downloads-albums": { open: OPEN_SETTINGS(["setup", "downloads"], `!!document.querySelector('[data-dl-folder]') && (document.querySelector('[data-dl-folder]').click(), true) && !!document.querySelector(".dl-row")`), root: '#settings-overlay .settings-view[data-pane="downloads"]', init: DL_APP, app: true },
  "settings-folders": { open: OPEN_SETTINGS(["folders"], `!!document.querySelector("#folders-pane-body .mf-row, #folders-pane-body .settings-note")`), root: '#settings-overlay .settings-view[data-pane="folders"]' },
  "settings-audio": { open: OPEN_SETTINGS(["playback"], `document.querySelectorAll("#devices-list .dev-row").length > 0`), root: '#settings-overlay .settings-view[data-pane="playback"]' },
  "settings-device": { open: OPEN_SETTINGS(["playback"], `(() => { const b = document.querySelector("#devices-list [data-dev]"); if (!b) return false; if (!window.__deviceOpened) { window.__deviceOpened = true; b.click(); return false; } return shown(document.querySelector('#settings-overlay .settings-view[data-pane="device"]')) && !!document.getElementById("device-pane-body").textContent; })()`), root: '#settings-overlay .settings-view[data-pane="device"]' },
  "settings-system": { open: OPEN_SETTINGS(["system"]), root: '#settings-overlay .settings-view[data-pane="system"]' },
  "settings-timemachine": { open: OPEN_SETTINGS(["timemachine"], `document.querySelectorAll("#tm-tiles-list .home-row-item").length > 0 && document.querySelectorAll("#tm-genres .tm-genre").length > 0`), root: '#settings-overlay .settings-view[data-pane="timemachine"]' },
  "settings-backup": { open: OPEN_SETTINGS(["backup"], `document.getElementById("backup-to-server") && !!document.querySelector("#backup-list .settings-note, #backup-list .backup-item")`), root: '#settings-overlay .settings-view[data-pane="backup"]' },
  "settings-scanner": { open: OPEN_SETTINGS(["identify"], `!!document.querySelector("#identify-pane-body .id-progress") && !document.querySelector("#identify-pane-body .id-wait")`), root: '#settings-overlay .settings-view[data-pane="identify"]' },
  "settings-away": { open: OPEN_SETTINGS(["setup", "away"], `!!document.querySelector("#away-pane-body .settings-note")`), root: '#settings-overlay .settings-view[data-pane="away"]' },
  "library": { open: OPEN_LIBRARY, root: "body", shared: ["mini-player", "nav"] },
  "wall": { open: OPEN_WALL, root: "body", shared: ["mini-player", "nav"] },
  "artist": { open: OPEN_ARTIST, root: "body", shared: ["mini-player", "nav"] },
  "artists": { open: OPEN_ARTISTS, root: "body", shared: ["mini-player", "nav"] },
  "search": { open: OPEN_SEARCH, root: "body", shared: ["mini-player", "nav"] },
  "menu": { open: OPEN_MENU, root: "#menu-overlay" },
  "offline": { open: OPEN_OFFLINE, root: "#offline-overlay" },
  "offline-sign": { open: OPEN_OFFLINE_SIGN, root: "#offline-sign" },
  "group": { open: OPEN_GROUP, root: ".lib-sheet-backdrop" },
  "device-power": { open: OPEN_POWER, root: ".lib-sheet-backdrop" },
  "pitchfork": { open: OPEN_PITCHFORK, root: "#pitchfork-overlay" },
  "pitchfork-review": { open: OPEN_PITCHFORK_REVIEW, root: "#pitchfork-overlay", shared: ["pitchfork"] },
  "service-browser": { open: OPEN_SERVICE, root: "#qobuz-overlay" },
  "service-artist": { open: OPEN_SERVICE_ARTIST, root: "#qobuz-overlay", shared: ["service-browser"] },
  // The Shelf, a page of its own (/shelf), switched on first (item 207).
  "shelf": Object.assign({ open: OPEN_SHELF, root: "body" }, SHELF),
  "shelf-choices": Object.assign({ open: OPEN_SHELF_CHOICES, root: "#pick" }, SHELF)
};

test("every screen of the contract has a way to open it on the page", () => {
  assert.deepEqual(Object.keys(SCREENS).sort(), Object.keys(contract.screens).sort());
});

test("the page keeps the screens contract: each native screen's controls and readouts, and nothing else", { skip, timeout: 240000 }, async (t) => {
  const house = new FakeHousehold();
  await house.start();
  t.after(() => house.stop());
  // Pitchfork's listings on loopback, for its screens (item 70); a stand-in Qobuz, signed in to only by its browser's screens (item 72).
  const web = new FakeWeb(pitchforkPages());
  const qobuz = fakeQobuz();
  await Promise.all([web.start(), qobuz.start()]);
  t.after(() => Promise.all([web.stop(), qobuz.stop()]));
  const { lib, base, token, api, ctx } = await started(t, { sonosHosts: [ports.host(0)], pitchforkBaseUrl: web.base, qobuzBaseUrl: qobuz.base, qobuzSyncDelayMs: 100000 });
  // Smart Picks: today's two as a build leaves them, albums on Qobuz by artists new to the library (how they are made,
  // against ListenBrainz and Qobuz, is test/smart-picks.test.js's); the screen is what is held here.
  const day = (await api("smart-picks")).json.day;
  const pick = ctx.db.raw.prepare("INSERT INTO smart_daily(day, rank, artist, canon, mbid, service, album, title, image, reason, seeds) VALUES(?, ?, ?, ?, NULL, 'qobuz', ?, ?, NULL, ?, ?)");
  pick.run(day, 1, "Labradford", "labradford", "3001", "Mi Media Naranja", "Because you play Artist A", JSON.stringify(["Artist A"]));
  pick.run(day, 2, "Stars of the Lid", "stars of the lid", "3002", "Tired Sounds", "Because you play Artist A", JSON.stringify(["Artist A"]));
  // And their Why, as the build keeps it (PickWhy.cs): a seed of each kind, one tuned, the next in line.
  const why = { day, at: Date.now(), slots: [["Rock", 1]], seeds: [
    { name: "Artist A", genre: "Rock", decade: "1960s", via: "listening", score: 1.2, albumPlays: 2, recentPlays: 1, tracks: 1, hub: false, albums: [{ title: "Album One", plays: 2 }], used: true },
    { name: "Artist B", genre: "Jazz", decade: "unknown", via: "owned", score: 0.5, albumPlays: 0, recentPlays: 0, tracks: 0, hub: true, albums: [], used: false }],
    left: [{ name: "Various", score: 0.1, hub: false }], picks: [{ artist: "Labradford", seeds: ["Artist A"] }, { artist: "Stars of the Lid", seeds: ["Artist A"] }],
    tuned: ["Adventure: Near"], numbers: { halfLifeDays: 90, track: 0.1, hub: 0.25, minShare: 0.05 } };
  ctx.db.raw.prepare("INSERT INTO cache(ns, key, value, ts) VALUES('smart-why', 'why', ?, ?) ON CONFLICT(ns, key) DO UPDATE SET value = excluded.value, ts = excluded.ts").run(JSON.stringify(why), Date.now());
  // Listening History (item 552): Album One heard through, and a track of Hi Res heard alone, as the hub keeps them.
  await api("history");   // its table made
  const one = ctx.db.raw.prepare("SELECT id FROM albums WHERE title = 'Album One'").get().id, hi = ctx.db.raw.prepare("SELECT id FROM albums WHERE title = 'Hi Res'").get().id;
  const heard = ctx.db.raw.prepare("INSERT INTO listened(album_id, track_id, title, artist, album, zone, ts) VALUES(?, NULL, ?, ?, ?, 'Lounge', ?)");
  const now = Date.now();
  heard.run(one, "Song 1", "Artist A", "Album One", now - 7200000);
  heard.run(one, "Song 2", "Artist A", "Album One", now - 7000000);
  heard.run(hi, "Hi 1", "Artist B", "Hi Res", now - 3600000);
  // Album One's booklet (one blue page), found in its folder when its page asks: the booklet screen's way in.
  fs.writeFileSync(path.join(lib.music, "Artist A", "Album One", "Booklet.pdf"), pdf(["0 0 1"]));
  const kitchen = await until(async () => ((await api("zones")).json.zones || []).find(z => z.display_name === "Kitchen"), 20000, "the Kitchen room");
  const b = await Browser.launch({ width: 412, height: 915 });
  t.after(() => b.close());
  for (const [name, how] of Object.entries(SCREENS)) {
    await t.test(name, async () => {
      if (how.before) await how.before(api);
      const page = await b.page(base + (how.url || "/"), {
        cookies: [{ name: "musicd_session", value: token, url: base }], touch: true,
        init: `localStorage.setItem("rra-zone", ${JSON.stringify(kitchen.zone_id)});` + (how.init || ""), userAgent: how.app ? APP_UA : null
      });
      assert.equal(await page.eval(how.open), "open", name + " opened");
      const wrong = await page.eval(CHECK(name, contract.screens[name].items, how.root, how.shared || []));
      assert.deepEqual(wrong, [], name + ": the page and the contract differ:\n  " + wrong.join("\n  "));
      assert.deepEqual(page.errors, [], "nothing thrown");
    });
  }
});
