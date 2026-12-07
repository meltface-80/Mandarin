"use strict";
/*
 * The Shelf as rows on a phone or a tablet held upright (item 569, as Mallard's items 250, 252 and 256), in a real
 * browser against the real server: the albums down the screen, each row its cover, the artist over the album, and the
 * genre over "quality • year" at the right edge; the album in front marked and at the top on entering, the gestures'
 * help waiting. Landscape and a desktop keep the 3D stage, and a phone turned keeps to the rule. A tap on a row opens
 * its album view, as a tap on the case in front does; Spin moves the list with the shelf and marks where it lands.
 * Skipped where no Chromium or Chrome is found.
 */
const ports = require("./ports");
const test = require("node:test");
const assert = require("node:assert");
const path = require("path");
const { haveFfmpeg, makeLibrary, gen } = require("./fixtures");
const { signIn } = require("./auth-helper");
const { Browser, findBrowser } = require("./browser-harness");
const { createServer, built } = require("./server");

const PORT = ports.port();
const B = "http://127.0.0.1:" + PORT;
const sleep = ms => new Promise(r => setTimeout(r, ms));
const COUNT = 33;

// makeLibrary's three albums and thirty more, across four genres and the decades: more than a phone's screen of rows.
function library() {
  const lib = makeLibrary();
  const genres = ["Rock", "Jazz", "Electronic", "Alternative & Indie"];
  gen(path.join(lib.music, "Miles Davis", "Kind of Blue", "01 x.flac"), { seconds: 1, tags: { title: "So What", artist: "Miles Davis", album: "Kind of Blue", track: 1, genre: "Jazz", date: "1959" } });
  for (let i = 1; i < 30; i++) {
    const artist = "Band " + String(i).padStart(2, "0"), album = "Record " + i;
    gen(path.join(lib.music, artist, album, "01 x.flac"), { seconds: 1, tags: { title: album + " one", artist, album, track: 1, genre: genres[i % 4], date: String(1960 + i) } });
  }
  return lib;
}

const skip = built() || (!haveFfmpeg() && "ffmpeg is not installed") || (!findBrowser() && !process.env.CI && "no Chromium or Chrome (set CHROME_PATH)");

// In the page: the shelf read and at rest.
const READY = `
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const until = async (fn, ms = 15000) => { const t0 = Date.now(); while (!fn()) { if (Date.now() - t0 > ms) throw new Error("timed out: " + fn); await sleep(50); } };
  const $ = s => document.querySelector(s);
  const S = () => window.__shelfState();
  const box = (e) => (typeof e === "string" ? $(e) : e).getBoundingClientRect();
  const visible = (s) => { const e = $(s); return !!e && getComputedStyle(e).display !== "none" && box(e).height > 0; };
  await until(() => window.__shelfState && S().N === ${COUNT});
  await sleep(400);
  await until(() => S().mode === "idle");
  const rowsOn = () => document.documentElement.classList.contains("shelf-rows");
  const drawn = () => [...document.querySelectorAll("#rows .row")];
  const rowOf = (t) => drawn().find(r => r.querySelector(".row-album").textContent === t);
  const front = () => document.querySelector("#rows .row.is-front");
  const read = (r) => ({ artist: r.querySelector(".row-artist").textContent, album: r.querySelector(".row-album").textContent,
    genre: r.querySelector(".row-genre").textContent, facts: r.querySelector(".row-facts").textContent, cover: !!r.querySelector(".row-cover img"),
    label: r.getAttribute("aria-label") });
`;

test("Shelf rows on a phone or tablet held upright (item 569)", { skip, timeout: 300000 }, async (t) => {
  const lib = library();
  const srv = createServer({ port: PORT, musicDir: lib.music, dataDir: lib.data, serverIp: "127.0.0.1", sonosHosts: [], upnpMulticast: false, identify: false });
  await srv.start();
  try {
    const token = await signIn(B);
    const H = { Authorization: "Bearer " + token };
    await fetch(B + "/api/settings/shelf", { method: "POST", headers: Object.assign({ "Content-Type": "application/json" }, H), body: JSON.stringify({ enabled: true }) });
    for (let i = 0; i < 300; i++) {
      const st = await (await fetch(B + "/api/status", { headers: H })).json();
      if (st.index_count >= COUNT && !st.scan.running) break;
      await sleep(100);
    }
    // A browser of [size] on the Shelf; [help]: its gestures' help still to be said.
    const at = async (size, fn, help = false) => {
      const b = await Browser.launch(Object.assign({ mouse: false }, size));
      try {
        const page = await b.page(B + "/shelf", { cookies: [{ name: "musicd_session", value: token, url: B }], touch: true,
          init: help ? "" : `localStorage.setItem("rra-shelf-help", JSON.stringify({ seen: "0", never: true }));` });
        const r = await fn(page);
        return Object.assign({ errors: page.errors }, r);
      } finally { await b.close(); }
    };

    for (const [name, size] of [["a phone", { width: 390, height: 844 }], ["a tablet", { width: 820, height: 1180 }]]) {
      await t.test(`${name} held upright: rows — the cover, the artist over the album, the genre over quality • year; the album in front marked and at the top; the help waits`, async () => {
        const r = await at(size, (page) => page.eval(`(async () => { ${READY}
          const out = { rows: rowsOn(), stage: visible(".scene"), list: visible("#rows"), title: S().title, pick: S().pick };
          out.help = { said: !$("#help").classList.contains("hidden"), shown: getComputedStyle($("#help")).display !== "none" };
          const f = front(); out.front = f && f.querySelector(".row-album").textContent;
          // At the top; or, where the album the Shelf starts on (a random one) is on the list's last screen, the list
          // scrolled to its end with it in view: no further to go.
          const L = $("#rows"), atEnd = L.scrollTop >= L.scrollHeight - L.clientHeight - 1;
          out.frontAtTop = f && (Math.abs(box(f).top - box(L).top) < 8 || (atEnd && box(f).top >= box(L).top - 1 && box(f).bottom <= box(L).bottom + 1));
          out.oneFront = document.querySelectorAll("#rows .row.is-front").length;
          out.under = Math.round(box("#rows").top - box("#to-remote").bottom);
          out.lane = S().pick ? Math.round(box("#rows").top - box("#pick").bottom) : null;
          out.height = Math.round(box(drawn()[0]).height);
          // two albums' rows, each scrolled to (only the rows near the screen are drawn)
          const see = async (t) => { $("#rows").scrollTop = window.__shelfOrder().indexOf(t) * 68; await sleep(150); return rowOf(t); };
          const kob = await see("Kind of Blue");
          out.kob = kob && read(kob);
          out.rightEdge = Math.round(box("#rows").right - box(kob.querySelector(".row-facts")).right);
          const one = await see("Album One");
          out.one = one && read(one);
          return out; })()`), true);
        assert.deepEqual([r.rows, r.stage, r.list], [true, false, true], "the rows, not the stage");
        assert.deepEqual(r.kob, { artist: "Miles Davis", album: "Kind of Blue", genre: "Jazz", facts: "FLAC 16/44.1 • 1959", cover: true, label: "Kind of Blue by Miles Davis" });
        assert.deepEqual([r.one.artist, r.one.genre, r.one.facts, r.one.cover], ["Artist A", "Rock", "FLAC 16/44.1 • 1997", true], "its cover where it has one");
        assert.equal(r.oneFront, 1, "one row marked");
        assert.equal(r.front, r.title, "the album in front is the row marked");
        assert.equal(r.frontAtTop, true, "and at the top of the list on entering (or as near as the list's end lets it)");
        assert.equal(r.height, 60, "60px rows");
        assert.ok(r.rightEdge >= 12 && r.rightEdge <= 30, "the facts at the right edge: " + r.rightEdge);
        assert.deepEqual(r.help, { said: true, shown: false }, "the gestures' help waits while it is rows");
        if (name === "a phone") {
          assert.equal(r.pick, false, "a phone opens on the shelf");
          assert.ok(r.under >= 0 && r.under <= 12, "the rows start just under the Remote pill: " + r.under);
        } else {
          assert.equal(r.pick, true, "an upright tablet keeps its choices above the rows");
          assert.ok(r.lane >= 0 && r.lane < 40, "the rows under the choices: " + r.lane);
        }
        assert.deepEqual(r.errors, []);
      });
    }

    for (const [name, size] of [["a phone on its side", { width: 844, height: 390 }], ["a tablet on its side", { width: 1180, height: 820 }],
      ["a desktop", { width: 1440, height: 900 }]]) {
      await t.test(`${name}: the 3D shelf, no rows`, async () => {
        const r = await at(size, (page) => page.eval(`(async () => { ${READY}
          return { rows: rowsOn(), stage: visible(".scene"), list: visible("#rows"), cases: document.querySelectorAll(".it[data-v]").length > 3 }; })()`));
        assert.deepEqual([r.rows, r.stage, r.list, r.cases], [false, true, false, true]);
        assert.deepEqual(r.errors, []);
      });
    }

    await t.test("a phone turned: the shelf on its side, the rows again upright; the help said once on its side", async () => {
      const r = await at({ width: 390, height: 844 }, async (page) => {
        const size = (w, h) => page.send("Emulation.setDeviceMetricsOverride", { width: w, height: h, deviceScaleFactor: 1, mobile: true });
        const look = () => page.eval(`(() => ({ rows: document.documentElement.classList.contains("shelf-rows"), help: getComputedStyle(document.getElementById("help")).display !== "none",
          stage: getComputedStyle(document.getElementById("scene")).display !== "none" }))()`);
        await page.eval(`(async () => { ${READY} })()`);
        const upright = await look();
        await size(844, 390); await sleep(500);
        const side = await look();
        await size(390, 844); await sleep(500);
        return { upright, side, again: await look() };
      }, true);
      assert.deepEqual(r.upright, { rows: true, help: false, stage: false });
      assert.deepEqual(r.side, { rows: false, help: true, stage: true }, "on its side: the shelf, and the help it had waiting");
      assert.deepEqual(r.again, { rows: true, help: false, stage: false });
      assert.deepEqual(r.errors, []);
    });

    await t.test("a tap on a row opens its album view, as a tap on the case in front does; it closes back to the rows", async () => {
      const r = await at({ width: 390, height: 844 }, (page) => page.eval(`(async () => { ${READY}
        const ov = $("#open");
        const fd = () => { const f = ov.querySelector("iframe"); return f && f.contentDocument; };
        // a row not in front, a few down
        const row = drawn().find(e => !e.classList.contains("is-front") && box(e).top > box("#rows").top + 140 && box(e).bottom < box("#rows").bottom);
        const t = row.querySelector(".row-album").textContent;
        row.click();
        await until(() => !ov.classList.contains("hidden") && ov.classList.contains("on") && fd() && fd().querySelector("#album-modal:not(.hidden) #modal-tracks li.t-row")
          && (fd().querySelector("#modal-title") || {}).textContent === t, 20000);
        const opened = { title: S().title, flipped: S().flipped !== null, view: (fd().querySelector("#modal-title") || {}).textContent };
        // its Back: the case turned back, the rows there again, the album tapped now the one in front
        fd().querySelector("#modal-close-btn").click();
        await until(() => S().flipped === null, 8000);
        await sleep(500);
        return { t, opened, closed: { rows: rowsOn(), front: front() && front().querySelector(".row-album").textContent, hidden: ov.classList.contains("hidden") } };
      })()`));
      assert.deepEqual(r.opened, { title: r.t, flipped: true, view: r.t }, "the album tapped, open in the album view");
      assert.deepEqual(r.closed, { rows: true, front: r.t, hidden: true }, "closed: the rows, the album tapped in front");
      assert.deepEqual(r.errors, []);
    });

    await t.test("Spin: the list follows the shelf, and the album it lands on is marked, in the middle of the screen", async () => {
      const r = await at({ width: 390, height: 844 }, (page) => page.eval(`(async () => { ${READY}
        const list = $("#rows");
        list.scrollTop = 0; await sleep(400);
        const before = { top: list.scrollTop, title: S().title };
        const tops = new Set();
        $("#spin-btn").click();
        await until(() => S().mode === "spin", 3000);
        while (S().mode === "spin") { tops.add(Math.round(list.scrollTop)); await new Promise(r => requestAnimationFrame(r)); }
        await sleep(700);
        const f = front(), mid = (box(list).top + box(list).bottom) / 2;
        return { moved: tops.size, title: S().title, front: f && f.querySelector(".row-album").textContent, before,
          shown: f && box(f).top >= box(list).top && box(f).bottom <= box(list).bottom,
          middle: f && Math.abs((box(f).top + box(f).bottom) / 2 - mid), top: list.scrollTop, end: Math.round(list.scrollHeight - list.clientHeight - list.scrollTop) };
      })()`));
      assert.ok(r.moved > 5, "the list moved frame by frame with the spin: " + r.moved + " places");
      assert.notEqual(r.title, r.before.title, "it landed elsewhere");
      assert.equal(r.front, r.title, "the album it landed on is the row marked");
      assert.equal(r.shown, true, "on screen");
      // in the middle, unless it is near either end of the list
      assert.ok(r.middle < 40 || r.top === 0 || r.end < 2, "in the middle: " + r.middle);
      assert.deepEqual(r.errors, []);
    });
  } finally { await srv.stop(); }
});
