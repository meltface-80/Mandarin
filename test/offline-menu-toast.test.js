"use strict";
/*
 * Offline, the side menu says so (bug list item 571, "offline like Mallard"): a row that needs the server, or Qobuz
 * and Tidal through it — Pitchfork, Qobuz, Tidal, History, Rescan library, Export library — tapped while the page is
 * offline shows a short "Offline" toast and the menu stays open, rather than opening a screen that spins or stays
 * empty, or asking the server for what it can't give. Online, the rows open as ever. The Android app's menu does the
 * same (core Menu.offlineStops, MenuTest; test/android-offline-like-mallard.test.js).
 *
 * Offline is stood in for as test/offline-indicator.test.js does it: /api/status as the app answers it while the
 * server can't be reached. Skipped where no Chromium or Chrome is found.
 */
const ports = require("./ports");
const test = require("node:test");
const assert = require("node:assert/strict");
const { haveFfmpeg, makeLibrary } = require("./fixtures");
const { signIn } = require("./auth-helper");
const { scanned } = require("./scanned");
const { Browser, findBrowser } = require("./browser-harness");

const PORT = ports.port(), B = "http://127.0.0.1:" + PORT;

// Before the page's scripts: /api/status said offline (or not), and every request the page makes written down.
const init = (offline) => `(() => {
  const real = window.fetch.bind(window);
  window.__asked = [];
  window.__statusRead = 0;
  window.fetch = async (input, init) => {
    const url = new URL(typeof input === "string" ? input : input.url, location.href);
    window.__asked.push(((init && init.method) || "GET") + " " + url.pathname);
    let r = await real(input, init);
    if (url.pathname !== "/api/status") return r;
    if (${offline}) {
      const j = Object.assign(await r.json(), { offline: true, offline_mode: false });
      r = new Response(JSON.stringify(j), { status: 200, headers: { "Content-Type": "application/json" } });
    }
    if (init && init.signal) {
      const json = r.json.bind(r);
      r.json = () => json().then((j) => { setTimeout(() => { window.__statusRead++; }, 0); return j; });
    }
    return r;
  };
})();`;

// Each row tapped with the menu open: what the toast said, whether the menu stayed open, what opened, what was asked.
const TAP = `(async () => {
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const until = async (f, ms = 8000) => { const t0 = Date.now(); while (!f()) { if (Date.now() - t0 > ms) return false; await sleep(50); } return true; };
  const $ = id => document.getElementById(id);
  const shown = el => !!el && !el.classList.contains("hidden") && getComputedStyle(el).display !== "none";
  await until(() => document.querySelector("#home-view .album"));
  await until(() => window.__statusRead > 0);
  await sleep(100);
  const out = { sign: shown($("offline-toast")) || shown($("offline-btn")), rows: {} };
  for (const key of ["pitchfork", "history", "rescan", "export"]) {
    $("toast").textContent = ""; $("toast").classList.add("hidden"); $("toast").classList.remove("show");
    $("pitchfork-overlay").classList.add("hidden");
    $("menu-toggle").click();
    await until(() => shown($("menu-overlay")));
    const before = window.__asked.length;
    document.querySelector('[data-parity="menu.' + key + '"]').click();
    await sleep(300);
    out.rows[key] = {
      toast: shown($("toast")) ? $("toast").textContent : "",
      menuOpen: shown($("menu-overlay")),
      pitchfork: shown($("pitchfork-overlay")),
      asked: window.__asked.slice(before).filter(a => !/ \\/api\\/(status|zones|now-playing|queue|update\\/status)/.test(a)),   // the page's own polls; the update check's too, once after start (item 574)
    };
    if (shown($("menu-overlay"))) document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    await until(() => !shown($("menu-overlay")));
  }
  return out;
})()`;

test("offline, a menu row that needs the server says Offline and the menu stays open", { skip: (!haveFfmpeg() && "ffmpeg is not installed") || (!findBrowser() && !process.env.CI && "no Chromium or Chrome (set CHROME_PATH)"), timeout: 180000 }, async (t) => {
  const lib = makeLibrary();
  const { createServer } = require("./server");
  const srv = createServer({ port: PORT, musicDir: lib.music, dataDir: lib.data, serverIp: "127.0.0.1", sonosHosts: [], upnpMulticast: false, identify: false });
  await srv.start();
  const b = await Browser.launch({ width: 390, height: 844 });
  try {
    const token = await signIn(B);
    const H = { Authorization: "Bearer " + token };
    await scanned(B, H, st => st.index_count >= 3, "3 albums in");
    const tap = async (offline) => {
      const page = await b.page(B + "/", { cookies: [{ name: "musicd_session", value: token, url: B }], init: init(offline) });
      const r = await page.eval(TAP);
      r.errors = page.errors;
      return r;
    };

    await t.test("offline: Offline, the menu left open, nothing asked of the server", async () => {
      const r = await tap(true);
      assert.equal(r.sign, true, "the page is offline");
      for (const [key, row] of Object.entries(r.rows)) {
        assert.equal(row.toast, "Offline", key + ": said Offline");
        assert.equal(row.menuOpen, true, key + ": the menu stays open");
        assert.equal(row.pitchfork, false, key + ": nothing opened");
        assert.deepEqual(row.asked, [], key + ": nothing asked of the server");
      }
      assert.deepEqual(r.errors, []);
    });

    await t.test("online: the rows open as ever, never Offline", async () => {
      const r = await tap(false);
      assert.equal(r.sign, false);
      for (const [key, row] of Object.entries(r.rows)) {
        assert.notEqual(row.toast, "Offline", key);
        assert.equal(row.menuOpen, false, key + ": the menu closes as the row opens");
      }
      assert.equal(r.rows.pitchfork.pitchfork, true, "Pitchfork opens");
      assert.ok(r.rows.rescan.asked.includes("POST /api/library/rescan"), "Rescan asks the server");
      assert.deepEqual(r.errors, []);
    });
  } finally {
    await b.close();
    await srv.stop();
  }
});
