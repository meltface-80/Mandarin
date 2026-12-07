"use strict";
/*
 * A Qobuz section on Home, in a real browser, phone-sized (item 568; Mallard's items 270 to 274): in the Qobuz browser,
 * holding a section pill (Best Sellers) opens, above it, the pill's name over one Add to Home (the pill held isn't
 * switched to); Add to Home keeps the row on the server and says so ("… is on Home already" the second time). On Home
 * the section is a carousel like the others under the pill's name, the section's albums as tiles (no favourite on
 * them), the first of the rows; its title opens the browser on that section, and a tile its album's page. Settings →
 * Home Screen lists it as "Best Sellers · Qobuz"; switched off, it leaves Home, the list and the server.
 * Against a fake Qobuz; skipped where no Chromium or Chrome is found (test/browser-harness.js).
 */
const path = require("path");
const test = require("node:test");
const assert = require("node:assert");
const { started, until } = require("./helpers");
const { FakeQobuz } = require("./fake-qobuz");
const { Browser, findBrowser } = require("./browser-harness");
const { built } = require("./server");

const skip = built() || (!findBrowser() && !process.env.CI && "no Chromium or Chrome (set CHROME_PATH)");

const DRIVER = `(async () => {
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const until = async (fn, ms = 15000) => { const t0 = Date.now(); while (!fn()) { if (Date.now() - t0 > ms) return false; await sleep(50); } return true; };
  const $ = s => document.querySelector(s);
  const text = s => (($(s) || {}).textContent || "").trim();
  const shown = e => !!e && e.getClientRects().length > 0;
  const out = {};
  if (!(await until(() => document.querySelectorAll("#home-library .album").length > 0))) return { failed: "no Home" };
  out.before = document.querySelectorAll(".home-section-service").length;
  const browser = async () => until(() => shown($("#qobuz-overlay")) && /\\d/.test(text("#qobuz-nr-status")) && !/Loading/.test(text("#qobuz-nr-status")));
  $("#qobuz-toggle").click();
  if (!(await browser())) return { failed: "no browser" };
  const pill = () => $('#qobuz-tabs .qobuz-tab[data-qtab="best-sellers"]');
  // Held: a touch's press, kept still past the hold, then let go (its click follows).
  const hold = async () => {
    const at = pill().getBoundingClientRect();
    const ev = type => pill().dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, pointerType: "touch", isPrimary: true, clientX: at.left + 6, clientY: at.top + 6 }));
    ev("pointerdown"); await sleep(250);
    const early = shown($("#home-add-pop"));
    await sleep(450);
    ev("pointerup"); pill().click();
    return early;
  };
  out.early = await hold();
  const pop = $("#home-add-pop");
  out.pop = shown(pop);
  out.popTitle = text("#home-add-pop .home-add-title");
  out.popButton = text("#home-add-pop .home-add-btn");
  out.keys = [...pop.querySelectorAll("[data-parity]")].map(e => e.dataset.parity);
  const pr = pop.getBoundingClientRect(), at = pill().getBoundingClientRect();
  out.above = pr.bottom <= at.top;
  out.width = Math.round(pr.width);
  out.stayed = text("#qobuz-tabs .qobuz-tab.is-active");
  $("#home-add-pop .home-add-btn").click();
  await until(() => /Home/.test(text("#toast")));
  out.toast = text("#toast");
  out.popGone = !shown(pop);
  out.kept = (await (await fetch("/api/settings/home-rows")).json()).rows.filter(r => /^svc:/.test(r.id)).map(r => [r.id, r.title]);
  await sleep(300);
  await hold();
  $("#home-add-pop .home-add-btn").click();
  await until(() => /already/.test(text("#toast")));
  out.again = text("#toast");
  // A tap (no hold) switches as ever, and offers nothing.
  pill().click();
  await until(() => text("#qobuz-tabs .qobuz-tab.is-active") === "Best Sellers");
  out.tapped = [text("#qobuz-tabs .qobuz-tab.is-active"), shown(pop)];
  $("#qobuz-overlay-close").click();
  await until(() => !shown($("#qobuz-overlay")));
  // Home: the row, its tiles, the first shown.
  const sec = () => $('.home-section-service[data-row="svc:qobuz:best-sellers"]');
  if (!(await until(() => shown(sec()) && sec().querySelectorAll(".album").length > 0))) return Object.assign(out, { failed: "no Home row" });
  out.rowTitle = sec().querySelector("h2").textContent.trim();
  out.rowTiles = [...sec().querySelectorAll(".album .album-title")].map(e => e.textContent.trim());
  out.rowFavs = sec().querySelectorAll(".qobuz-tile-fav").length;
  out.rowKeys = [sec().querySelector("h2").dataset.parity, sec().querySelector(".album").dataset.parity, sec().querySelector(".album .album-source").dataset.parity];
  out.first = [...document.querySelectorAll("#home-sections > .home-section")].filter(shown)[0].dataset.row;
  // Its title: the browser on that section.
  sec().querySelector("h2").click();
  await browser();
  out.titleOpens = text("#qobuz-tabs .qobuz-tab.is-active");
  $("#qobuz-overlay-close").click();
  await until(() => !shown($("#qobuz-overlay")));
  // A tile: its album's page.
  sec().querySelector(".album").click();
  await until(() => shown($("#album-modal")) && text("#modal-title") !== "—");
  out.tileOpens = text("#modal-title");
  $("#modal-close-btn").click();
  await until(() => !shown($("#album-modal")));
  // Settings → Home Screen: listed, then switched off.
  $("#settings-toggle").click();
  await until(() => shown($('#settings-overlay .settings-view[data-view="home"]')));
  for (const pane of ["setup", "homescreen"]) {
    const row = [...document.querySelectorAll('#settings-overlay .settings-nav-item[data-pane="' + pane + '"]')].find(shown);
    if (!row) return Object.assign(out, { failed: "no " + pane });
    row.click();
    await until(() => shown($('#settings-overlay .settings-view[data-pane="' + pane + '"]')));
  }
  const item = () => $('#home-rows-list .home-row-item[data-row="svc:qobuz:best-sellers"]');
  if (!(await until(() => item()))) return Object.assign(out, { failed: "not listed" });
  out.listed = item().querySelector(".home-row-name").textContent.trim();
  out.listedAt = [...document.querySelectorAll("#home-rows-list .home-row-item")].indexOf(item());
  item().querySelector("input[type=checkbox]").click();
  await until(() => !item());
  out.unlisted = !item();
  out.homeGone = !sec();
  out.after = (await (await fetch("/api/settings/home-rows")).json()).rows.filter(r => /^svc:/.test(r.id)).length;
  return out;
})()`;

test("a Qobuz section on Home in a browser: held, Add to Home above the pill; a carousel on Home whose title opens the section; switched off in Settings", { skip, timeout: 180000 }, async (t) => {
  const lib = require("./fixtures").makeLibrary();
  const song = path.join(lib.music, "Artist A", "Album One", "01 Song 1.flac");
  const qobuz = new FakeQobuz({ art: path.join(lib.music, "Artist A", "Album One", "cover.jpg"), albums: [
    { id: 1001, title: "Q Album", artist: "Q Artist", year: 2021, rate: 96000, bits: 24, tracks: [{ id: 5001, title: "Q Song", file: song, duration: 3 }] },
    { id: 1002, title: "Q Second", artist: "Q Other", year: 2020, rate: 44100, bits: 16, tracks: [{ id: 5002, title: "Q Song 2", file: song, duration: 3 }] }
  ] });
  await qobuz.start();
  t.after(() => qobuz.stop());
  const { base, token, api } = await started(t, { qobuzBaseUrl: qobuz.base, qobuzSyncDelayMs: 100000 });
  const signed = await fetch(base + "/api/settings/qobuz/signin", { method: "POST", headers: { Authorization: "Bearer " + token, "Content-Type": "application/json" },
    body: JSON.stringify({ username: "tester@example.com", password: "pw" }) });
  assert.equal(signed.status, 200, "signed in to the fake Qobuz");
  await until(async () => (await api("settings/qobuz")).json.connected, 10000, "Qobuz connected");
  const b = await Browser.launch({ width: 390, height: 844 });
  t.after(() => b.close());
  const page = await b.page(base + "/", { cookies: [{ name: "musicd_session", value: token, url: base }], touch: true });
  const r = await page.eval(DRIVER);
  assert.deepEqual(page.errors, [], "nothing thrown");
  assert.equal(r.failed, undefined, r.failed + " " + JSON.stringify(r));
  assert.equal(r.before, 0, "no section on Home to start");
  assert.equal(r.early, false, "nothing offered before the hold");
  assert.equal(r.pop, true, "held: Add to Home offered");
  assert.equal(r.popTitle, "Best Sellers", "the pill's name");
  assert.equal(r.popButton, "Add to Home");
  assert.deepEqual(r.keys, ["service-browser.add-home-title", "service-browser.add-home"]);
  assert.equal(r.above, true, "above the pill held");
  assert.equal(r.width, 252, "the zone picker's width");
  assert.equal(r.stayed, "New Releases", "the pill held isn't switched to");
  assert.equal(r.toast, "“Best Sellers” added to Home");
  assert.equal(r.popGone, true);
  assert.deepEqual(r.kept, [["svc:qobuz:best-sellers", "Best Sellers"]], "kept on the server");
  assert.equal(r.again, "“Best Sellers” is on Home already");
  assert.deepEqual(r.tapped, ["Best Sellers", false], "a tap switches, and offers nothing");
  assert.equal(r.rowTitle, "Best Sellers", "the carousel under the pill's name");
  assert.deepEqual(r.rowTiles, ["Q Album", "Q Second"], "the section's albums");
  assert.equal(r.rowFavs, 0, "no favourite on Home's tiles");
  assert.deepEqual(r.rowKeys, ["home.service-title", "home.album", "home.album-source"], "keyed as Home's");
  assert.equal(r.first, "svc:qobuz:best-sellers", "at the top of Home");
  assert.equal(r.titleOpens, "Best Sellers", "its title opens the browser on the section");
  assert.equal(r.tileOpens, "Q Album", "a tile opens its album's page");
  assert.equal(r.listed, "Best Sellers · Qobuz", "in Settings → Home Screen, named with its service");
  assert.equal(r.unlisted, true, "switched off: gone from the list");
  assert.equal(r.homeGone, true, "and from Home");
  assert.equal(r.after, 0, "and forgotten by the server");
});
