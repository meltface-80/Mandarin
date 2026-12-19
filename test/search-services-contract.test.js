"use strict";
/*
 * The search on the page: the row's Search opens the page's field, and a search seeded elsewhere (__runSearch) fills
 * it; the search's services and reviews against the screens contract, as test/parity.test.js holds its library half:
 * Qobuz and Pitchfork answering from fakes on loopback. (Once the Android app's native Search too, handed over from
 * the page's: gone with its WebView, item 646.) Skipped where no Chromium or Chrome is found.
 */
const test = require("node:test");
const assert = require("node:assert");
const path = require("node:path");
const { started, until } = require("./helpers");
const { Browser, findBrowser } = require("./browser-harness");
const { built } = require("./server");
const { FakeQobuz } = require("./fake-qobuz");
const { FakeWeb } = require("./fake-web");
const { CHECK } = require("./parity-check");
const contract = require("../docs/specs/screens.json");

const skip = built() || (!findBrowser() && !process.env.CI && "no Chromium or Chrome (set CHROME_PATH)");

const KIT = `
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const until = async (fn, ms = 10000) => { const t0 = Date.now(); while (!fn()) { if (Date.now() - t0 > ms) return false; await sleep(50); } return true; };
  const shown = (el) => !!el && !el.classList.contains("hidden") && getComputedStyle(el).display !== "none" && el.getClientRects().length > 0;
  const $ = (s) => document.querySelector(s);
  await until(() => document.querySelectorAll("#home-library .album").length > 1, 20000);
  await sleep(500);`;

/* The row's Search, then a search seeded: whether the page's field opened, and what it holds. */
const OPENED = `(async () => { ${KIT}
  $("#tnav-search").click(); await sleep(400);
  const fieldOpen = $("#topbar-search").classList.contains("is-open");
  window.__runSearch("Artist A"); await sleep(300);
  return { fieldOpen, typed: $("#search-input").value };
})()`;

/* The search's services and reviews: the row's Search, "artist" typed, Qobuz's and Pitchfork's sections waited for. */
const SERVICES = `(async () => { ${KIT}
  $("#tnav-search").click();
  await until(() => $("#topbar-search").classList.contains("is-open"));
  const f = $("#search-input"); f.value = "artist"; f.dispatchEvent(new Event("input", { bubbles: true }));
  const up = await until(() => $(".ext-search-wrap .qobuz-tile") && $(".ext-search-wrap .qobuz-artist-chip") && $(".ext-search-wrap .ext-search-row") && $("#album-grid > .album"), 20000);
  await sleep(800);
  return up ? "open" : "no sections: " + [...document.querySelectorAll(".search-section-header")].map(h => h.textContent).join(", ");
})()`;

test("the page's search: the row's and a seeded one open its field; the services' sections keep the contract", { skip, timeout: 240000 }, async (t) => {
  const lib = require("./fixtures").makeLibrary();
  const qobuz = new FakeQobuz({ art: path.join(lib.music, "Artist A", "Album One", "cover.jpg"), albums: [
    { id: 1001, title: "Q Album", artist: "Q Artist", year: 2021, rate: 96000, bits: 24, tracks: [{ id: 5001, title: "Q Song", file: path.join(lib.music, "Artist A", "Album One", "01 Song 1.flac"), duration: 3 }] }
  ] });
  const web = new FakeWeb({
    "/reviews/albums/": "<html>Access denied</html>",
    "/feed/feed-album-reviews/rss": `<rss><channel><item><title><![CDATA[Album One]]></title><link>https://pitchfork.com/reviews/albums/artist-a-album-one/</link>` +
      `<pubDate>Wed, 07 Oct 2026 10:00:00 +0000</pubDate></item></channel></rss>`,
    "/reviews/best/albums/": "<html><script>window.__PRELOADED_STATE__ = " + JSON.stringify({ transformed: { list: [
      { contentType: "review", url: "/reviews/albums/artist-b-hi-res/", ratingValue: { score: 9.1, isBestNewMusic: true }, dangerousHed: "<em>Hi Res</em>",
        subHed: { name: "Artist B" }, pubDate: "2026-10-01T10:00:00.000Z" }] } }) + ";</script></html>"
  });
  await Promise.all([qobuz.start(), web.start()]);
  t.after(() => Promise.all([qobuz.stop(), web.stop()]));
  const { base, token, api } = await started(t, { qobuzBaseUrl: qobuz.base, qobuzSyncDelayMs: 100000, pitchforkBaseUrl: web.base });
  const signed = await fetch(base + "/api/settings/qobuz/signin", { method: "POST", headers: { Authorization: "Bearer " + token, "Content-Type": "application/json" },
    body: JSON.stringify({ username: "tester@example.com", password: "pw" }) });
  assert.equal(signed.status, 200, "signed in to the fake Qobuz");
  await until(async () => (await api("settings/qobuz")).json.connected, 10000, "Qobuz connected");
  const b = await Browser.launch({ width: 412, height: 915 });
  t.after(() => b.close());
  const cookies = [{ name: "musicd_session", value: token, url: base }];
  const page = async (init) => b.page(base + "/", { cookies, touch: true, init: init || "" });
  const run = async (js, init) => {
    const p = await page(init);
    const r = await p.eval(js);
    assert.deepEqual(p.errors, [], "nothing thrown");
    return r;
  };

  await t.test("the row's Search and a seeded search: the page's own field, with the seeded words", async () => {
    const r = await run(OPENED);
    assert.equal(r.fieldOpen, true, "the page's field opens");
    assert.equal(r.typed, "Artist A", "and takes the seeded words");
  });

  await t.test("the services' and the reviews' sections keep the screens contract", async () => {
    const p = await page();
    assert.equal(await p.eval(SERVICES), "open");
    const wrong = await p.eval(CHECK("search", contract.screens.search.items, "body", ["mini-player", "nav"]));
    assert.deepEqual(wrong, [], "the page and the contract differ:\n  " + wrong.join("\n  "));
    assert.deepEqual(p.errors, [], "nothing thrown");
  });
});
