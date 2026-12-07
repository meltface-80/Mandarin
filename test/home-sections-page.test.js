"use strict";
/*
 * A Qobuz section on Home, in a real browser, phone-sized (item 568; Mallard's items 270 to 274), against a fake Qobuz
 * of 45 albums and the fake Sonos household:
 *   - in the Qobuz browser, holding a section pill (Best Sellers) opens, above it, the pill's name over one Add to Home
 *     (the pill held isn't switched to); Add to Home keeps the row on the server and says so ("… is on Home already"
 *     the second time); a tap still switches;
 *   - on Home the section is the first row, a carousel under the pill's name of its first forty albums as Home's own
 *     tiles (the service's mark, no favourite); a long press selects as on every row, and the select ⋯ (no Listen
 *     later) queues the pick to the room, the server making it the library's rows first;
 *   - its title opens the album grid of all 45 under the pill's name; the bar's ⋯ adds them all to the queue, or starts
 *     selecting (then the picks' own ⋯); a tile opens its album's page;
 *   - Settings → Home Screen names it as its pill ("Best Sellers"); with Tidal's Best Sellers too, each with its service
 *     before it, the newest at the top; switched off, it leaves Home, the list and the server; Tidal's, signed out of
 *     Tidal, says so on its row.
 * Skipped where no Chromium or Chrome is found (test/browser-harness.js).
 */
const path = require("path");
const test = require("node:test");
const assert = require("node:assert");
const ports = require("./ports");
const { started, until } = require("./helpers");
const { FakeQobuz } = require("./fake-qobuz");
const { FakeHousehold } = require("./fake-sonos");
const { Browser, findBrowser } = require("./browser-harness");
const { built } = require("./server");

const skip = built() || (!findBrowser() && !process.env.CI && "no Chromium or Chrome (set CHROME_PATH)");
const N = 45;
const name = i => "Q Album " + String(i + 1).padStart(2, "0");

const DRIVER = `(async () => {
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const until = async (fn, ms = 20000) => { const t0 = Date.now(); while (!fn()) { if (Date.now() - t0 > ms) return false; await sleep(50); } return true; };
  const $ = s => document.querySelector(s);
  const text = s => (($(s) || {}).textContent || "").trim();
  const shown = e => !!e && e.getClientRects().length > 0;
  const toastSays = async re => { await until(() => re.test(text("#toast"))); return text("#toast"); };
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
  out.toast = await toastSays(/Home/);
  out.popGone = !shown(pop);
  out.kept = (await (await fetch("/api/settings/home-rows")).json()).rows.filter(r => /^svc:/.test(r.id)).map(r => [r.id, r.title]);
  await sleep(300);
  await hold();
  $("#home-add-pop .home-add-btn").click();
  out.again = await toastSays(/already/);
  // A tap (no hold) switches as ever, and offers nothing.
  pill().click();
  await until(() => text("#qobuz-tabs .qobuz-tab.is-active") === "Best Sellers");
  out.tapped = [text("#qobuz-tabs .qobuz-tab.is-active"), shown(pop)];
  $("#qobuz-overlay-close").click();
  await until(() => !shown($("#qobuz-overlay")));

  // Home: the first row, Home's own tiles.
  const sec = () => $('.home-section-service[data-row="svc:qobuz:best-sellers"]');
  if (!(await until(() => shown(sec()) && sec().querySelectorAll(".album").length > 0))) return Object.assign(out, { failed: "no Home row" });
  out.first = [...document.querySelectorAll("#home-sections > .home-section")].filter(shown)[0].dataset.row;
  out.rowTitle = sec().querySelector("h2").textContent.trim();
  out.rowCount = sec().querySelectorAll(".album").length;
  const t0 = sec().querySelector(".album");
  out.rowTile = [t0.tagName, t0.dataset.offset, t0.querySelector(".album-title").textContent, !!t0.querySelector(".album-art-wrap img")];
  out.rowFavs = sec().querySelectorAll(".qobuz-tile-fav").length;
  out.rowKeys = [sec().querySelector("h2").dataset.parity, t0.dataset.parity, t0.querySelector(".album-source.qobuz").dataset.parity];
  // A long press on a tile selects it, as on every row; the select ⋯ has no Listen later; Add to end of queue.
  const t2 = sec().querySelectorAll(".album")[1];
  t2.dispatchEvent(new TouchEvent("touchstart", { bubbles: true }));
  await sleep(650);
  t2.dispatchEvent(new TouchEvent("touchend", { bubbles: true }));
  t2.click();
  out.picked = [t2.classList.contains("is-selected"), text("#select-count")];
  $("#select-menu-btn").click();
  // (On a phone's Home the top bar, and the ⋯ in it, is hidden, as for every row's picks: what it offers is read.)
  out.selItems = [...document.querySelectorAll("#select-menu .sel-menu-item")].filter(e => getComputedStyle(e).display !== "none").map(e => e.textContent.trim());
  $('#select-menu [data-sel-act="queue"]').click();
  out.queuedOne = await toastSays(/Queued/);

  // Its title: the album grid of all of them.
  sec().querySelector("h2").click();
  await until(() => document.querySelectorAll("#album-grid .album").length === ${N});
  out.wallTitle = text("#album-count");
  out.wallCount = document.querySelectorAll("#album-grid .album").length;
  out.wallKey = $("#album-grid .album").dataset.parity;
  const menu = $(".service-wall-menu");
  out.menuShown = shown(menu);
  menu.querySelector("button").click();
  out.menuItems = [...menu.querySelectorAll(".sel-menu-item")].filter(shown).map(e => [e.textContent.trim(), e.dataset.parity]);
  [...menu.querySelectorAll(".sel-menu-item")].find(e => /queue/.test(e.textContent)).click();
  out.queuedAll = await toastSays(/Queued ${N}/);
  // Select albums: then the picks' own ⋯, the bar's hidden.
  menu.querySelector("button").click();
  [...menu.querySelectorAll(".sel-menu-item")].find(e => /Select/.test(e.textContent)).click();
  out.selecting = shown($("#album-action-bar"));
  document.querySelectorAll("#album-grid .album")[44].click();
  await sleep(100);
  out.wallPicked = [text("#select-count"), shown(menu), shown($("#select-menu-wrap"))];
  $("#select-menu-btn").click();
  $('#select-menu [data-sel-act="clear"]').click();
  // A tile: its album's page.
  document.querySelectorAll("#album-grid .album")[0].click();
  await until(() => shown($("#album-modal")) && text("#modal-title") !== "—");
  out.tileOpens = text("#modal-title");
  $("#modal-close-btn").click();
  await until(() => !shown($("#album-modal")));
  $("#topbar-back").click();
  await until(() => shown(sec()));
  await sleep(100);
  out.menuAfter = shown(menu);

  // Named as its pill; with Tidal's Best Sellers added too, each with its service before it.
  const layout = async () => (await (await fetch("/api/settings/home-rows")).json()).rows;
  out.alone = window.__homeServiceRows.titles(await layout());
  const r = await fetch("/api/home/services/add", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ service: "tidal", tab: "best-sellers", title: "Best Sellers" }) });
  window.__applyHomeLayout((await r.json()).rows);
  // Settings → Home Screen: both listed at the top, then the Qobuz one switched off.
  $("#settings-toggle").click();
  await until(() => shown($('#settings-overlay .settings-view[data-view="home"]')));
  for (const pane of ["setup", "homescreen"]) {
    const row = [...document.querySelectorAll('#settings-overlay .settings-nav-item[data-pane="' + pane + '"]')].find(shown);
    if (!row) return Object.assign(out, { failed: "no " + pane });
    row.click();
    await until(() => shown($('#settings-overlay .settings-view[data-pane="' + pane + '"]')));
  }
  const item = id => $('#home-rows-list .home-row-item[data-row="' + id + '"]');
  if (!(await until(() => item("svc:qobuz:best-sellers") && item("svc:tidal:best-sellers")))) return Object.assign(out, { failed: "not listed" });
  const listItems = () => [...document.querySelectorAll("#home-rows-list .home-row-item")];
  out.both = ["svc:tidal:best-sellers", "svc:qobuz:best-sellers"].map(id => [item(id).querySelector(".home-row-name").textContent.trim(), listItems().indexOf(item(id))]);
  item("svc:qobuz:best-sellers").querySelector("input[type=checkbox]").click();
  await until(() => !item("svc:qobuz:best-sellers"));
  out.unlisted = !item("svc:qobuz:best-sellers");
  out.homeGone = !sec();
  // Tidal's, signed out of Tidal: its row says so (and the page stays: no 401 read as Mandarin signed out).
  out.tidalNote = text('.home-section-service[data-row="svc:tidal:best-sellers"] .home-carousel-empty');
  out.after = (await layout()).filter(r => /^svc:/.test(r.id)).map(r => r.id);
  return out;
})()`;

test("a Qobuz section on Home in a browser: held, Add to Home; Home's own tiles at the top; its title the album grid of all, queued; named in Settings", { skip, timeout: 240000 }, async (t) => {
  const lib = require("./fixtures").makeLibrary();
  const song = path.join(lib.music, "Artist A", "Album One", "01 Song 1.flac");
  const qobuz = new FakeQobuz({ art: path.join(lib.music, "Artist A", "Album One", "cover.jpg"),
    albums: Array.from({ length: N }, (_, i) => ({ id: 1001 + i, title: name(i), artist: "Q Artist", year: 2021, rate: 44100, bits: 16, tracks: [{ id: 5001 + i, title: "Q Song " + i, file: song, duration: 3 }] })) });
  await qobuz.start();
  t.after(() => qobuz.stop());
  const house = new FakeHousehold();
  await house.start();
  t.after(() => house.stop());
  const { base, token, api } = await started(t, { qobuzBaseUrl: qobuz.base, qobuzSyncDelayMs: 100000, sonosHosts: [ports.host(0)] });
  const signed = await fetch(base + "/api/settings/qobuz/signin", { method: "POST", headers: { Authorization: "Bearer " + token, "Content-Type": "application/json" },
    body: JSON.stringify({ username: "tester@example.com", password: "pw" }) });
  assert.equal(signed.status, 200, "signed in to the fake Qobuz");
  await until(async () => (await api("settings/qobuz")).json.connected, 10000, "Qobuz connected");
  const kitchen = await until(async () => ((await api("zones")).json.zones || []).find(z => z.display_name === "Kitchen"), 15000, "the fake room");
  const b = await Browser.launch({ width: 390, height: 844 });
  t.after(() => b.close());
  const page = await b.page(base + "/", { cookies: [{ name: "musicd_session", value: token, url: base }], touch: true,
    init: "localStorage.setItem('rra-zone', " + JSON.stringify(kitchen.zone_id) + ");" });
  const r = await page.eval(DRIVER);
  assert.deepEqual(page.errors, [], "nothing thrown");
  assert.equal(r.failed, undefined, r.failed + " " + JSON.stringify(r));
  assert.equal(r.before, 0, "no section on Home to start");
  // The popover, as it was.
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
  // Home: the first row, Home's own tiles.
  assert.equal(r.first, "svc:qobuz:best-sellers", "at the top of Home, above every row");
  assert.equal(r.rowTitle, "Best Sellers", "the carousel under the pill's name");
  assert.equal(r.rowCount, 40, "its first forty");
  assert.deepEqual(r.rowTile, ["BUTTON", "svc:qobuz:1001", name(0), true], "Home's own tile, the service's cover on it");
  assert.equal(r.rowFavs, 0, "no favourite on Home's tiles");
  assert.deepEqual(r.rowKeys, ["home.service-title", "home.album", "home.album-source"], "keyed as Home's");
  assert.deepEqual(r.picked, [true, "1"], "a long press selects, as on every row");
  assert.deepEqual(r.selItems, ["Play now", "Play next", "Add to end of queue", "Clear selection"], "no Listen later for a service's album");
  assert.equal(r.queuedOne, "Queued 1 album → Kitchen");
  // The album grid of all of them.
  assert.equal(r.wallTitle, "Best Sellers", "under the pill's name");
  assert.equal(r.wallCount, N, "every album of the section, past the carousel's forty");
  assert.equal(r.wallKey, "wall.album", "the walls' tiles");
  assert.equal(r.menuShown, true, "the bar's ⋯ on the wall");
  assert.deepEqual(r.menuItems, [["Play all", "wall.play-all"], ["Add all to queue", "wall.queue-all"], ["Select albums", "wall.select-albums"]]);
  assert.equal(r.queuedAll, "Queued " + N + " albums → Kitchen", "all of them queued");
  assert.equal(r.selecting, true, "Select albums: selecting");
  assert.deepEqual(r.wallPicked, ["1", false, true], "a pick: its own ⋯, the bar's hidden");
  assert.equal(r.tileOpens, name(0), "a tile opens its album's page");
  assert.equal(r.menuAfter, false, "the bar's ⋯ only on the wall");
  const room = house.room("Kitchen");
  await until(() => room.queue.length >= 1 + N, 15000, "the room's queue");
  assert.equal(room.queue.length, 1 + N, "the pick, then all of them, in the room's queue");
  // Named as its pill; two of one name each with its service, the newest at the top.
  assert.deepEqual(r.alone, { "svc:qobuz:best-sellers": "Best Sellers" }, "named as its pill");
  assert.deepEqual(r.both, [["Tidal Best Sellers", 0], ["Qobuz Best Sellers", 1]], "two of one name: each with its service, at the top of the list");
  assert.equal(r.unlisted, true, "switched off: gone from the list");
  assert.equal(r.homeGone, true, "and from Home");
  assert.deepEqual(r.after, ["svc:tidal:best-sellers"], "and forgotten by the server");
  assert.equal(r.tidalNote, "Sign in to Tidal in Settings → Services to browse Tidal.", "a section of a service signed out says so");
});
