"use strict";
/*
 * Toasts (bug list item 162): they follow the page's text size (UI Settings,
 * --ui-menu). On a screen 1600px wide or more they grew with the width, for
 * a 65" TV's browser; a big screen shows the Wall Display now (item 616) and
 * the page is the app's (item 617), whose toast is one size: 14 at any width.
 * Skipped where no Chromium or Chrome is found (test/browser-harness.js).
 */
const ports = require("./ports");
const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { signIn } = require("./auth-helper");
const { Browser, findBrowser } = require("./browser-harness");

const skip = !findBrowser() && !process.env.CI && "no Chromium or Chrome (set CHROME_PATH)";
const PORT = ports.port();
const B = "http://127.0.0.1:" + PORT;

const MEASURE = `(async () => {
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  for (let i = 0; i < 400 && !window.__showToast; i++) await sleep(50);
  window.__showToast("Added to Listen later");
  const t = document.querySelector(".toast");
  const px = () => parseFloat(getComputedStyle(t).fontSize);
  const info = document.querySelector(".settings-info-toast");
  const out = { toast: px(), info: info ? parseFloat(getComputedStyle(info).fontSize) : null };
  document.documentElement.style.setProperty("--ui-menu", "1.5");
  out.larger = px();
  return out;
})()`;

test("toasts follow the page's text size, one size at any width (items 162, 617)", { skip, timeout: 120000 }, async () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "musicd-toast-"));
  fs.mkdirSync(path.join(tmp, "music"));
  const { createServer } = require("./server");
  const srv = createServer({ port: PORT, musicDir: path.join(tmp, "music"), dataDir: path.join(tmp, "data"), serverIp: "127.0.0.1", sonosHosts: [], upnpMulticast: false, identify: false });
  await srv.start();
  try {
    const token = await signIn(B);
    const at = async (width, height) => {
      const b = await Browser.launch({ width, height });
      try {
        const page = await b.page(B + "/", { cookies: [{ name: "musicd_session", value: token, url: B }] });
        return await page.eval(MEASURE);
      } finally { await b.close(); }
    };
    const tablet = await at(1180, 820);
    assert.equal(tablet.toast, 14, "a tablet's toast 14");
    assert.equal(tablet.larger, 21, "the page's text size +50%");
    const big = await at(1920, 1080);
    assert.equal(big.toast, 14, "14 at 1920px too, as the app's");
    assert.equal(big.larger, 21, "and the text size on top");
    if (big.info != null) assert.equal(big.info, 14, "the settings' info toast too");
  } finally {
    await srv.stop();
  }
});
