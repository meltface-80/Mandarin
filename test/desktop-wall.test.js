"use strict";
/*
 * A desktop shows the Wall Display alone (item 616). Mandarin's page is for
 * phones and tablets, laid out as the Android app's; a browser with a mouse
 * that hovers is sent from the page and from Shelf to /display before either
 * draws anything (public/desktop.js), and its Shelf button is gone. With the
 * wall display switched off it is the page saying so, which says where to turn
 * it on. A tablet (touch, no hover) keeps the page, however wide.
 */
const test = require("node:test");
const assert = require("node:assert");
const { started, until } = require("./helpers");
const { Browser, findBrowser } = require("./browser-harness");
const { built } = require("./server");

const skip = built() || (!findBrowser() && !process.env.CI && "no Chromium or Chrome (set CHROME_PATH)");

test("a desktop sees the wall display alone; a tablet keeps the page", { skip, timeout: 180000 }, async (t) => {
  const { base, token, api } = await started(t);
  await api("settings/shelf", { enabled: true });
  const cookies = [{ name: "musicd_session", value: token, url: base }];
  const where = (page) => page.eval(`location.pathname`);

  const desk = await Browser.launch({ width: 1440, height: 900, mouse: true });
  t.after(() => desk.close());
  for (const p of ["/", "/shelf"]) {
    const page = await desk.page(base + p, { cookies });
    await until(async () => (await where(page)) === "/display", 15000, p + " on a desktop: the wall display");
  }
  const wall = await desk.page(base + "/display", { cookies });
  await until(() => wall.eval(`!!document.getElementById("to-shelf")`), 15000, "the wall display");
  assert.equal(await wall.eval(`(() => { document.body.classList.add("show-ui"); return getComputedStyle(document.getElementById("to-shelf")).display; })()`), "none",
    "no way to Shelf, which would only send it back");

  await api("settings/display", { enabled: false });
  const off = await desk.page(base + "/", { cookies });
  await until(async () => (await off.eval(`location.pathname + "|" + document.body.textContent.includes("The wall display is turned off")`)) === "/display|true", 15000, "the page saying it is off");
  assert.match(await off.eval(`document.body.textContent`), /on your phone or tablet, or in the Mandarin app: Settings → Setup → Wall Display/);
  await api("settings/display", { enabled: true });

  const tablet = await Browser.launch({ width: 1366, height: 1024 });
  t.after(() => tablet.close());
  for (const p of ["/", "/shelf"]) {
    const page = await tablet.page(base + p, { cookies });
    await new Promise(r => setTimeout(r, 1500));
    assert.equal(await where(page), p, p + " on a tablet: the page itself");
  }
});
