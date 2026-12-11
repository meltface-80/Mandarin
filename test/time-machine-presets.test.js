"use strict";
/*
 * Settings → Audio Time Machine's presets (bug list item 614): six boxes
 * across the top of the pane. An empty one asks a name on a tap and keeps the
 * pane's settings in it; one holding settings loads them on a tap and is lit
 * while they are the settings; a long press asks again, Cancel keeping it as
 * it was. Skipped where no Chromium or Chrome is found.
 */
const ports = require("./ports");
const test = require("node:test");
const assert = require("node:assert");
const { haveFfmpeg, makeLibrary } = require("./fixtures");
const { signIn } = require("./auth-helper");
const { scanned } = require("./scanned");
const { Browser, findBrowser } = require("./browser-harness");

const skip = (!haveFfmpeg() && "ffmpeg is not installed") || (!findBrowser() && !process.env.CI && "no Chromium or Chrome (set CHROME_PATH)");
const PORT = ports.port();
const B = "http://127.0.0.1:" + PORT;

const DRIVER = `(async () => {
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const until = async (fn, ms = 15000) => { const t0 = Date.now(); while (!fn()) { if (Date.now() - t0 > ms) return false; await sleep(50); } return true; };
  const $ = s => document.querySelector(s);
  const shown = e => !!e && e.getClientRects().length > 0;
  const state = async () => (await fetch("/api/settings/time-machine", { cache: "no-store" })).json();
  const boxes = () => [...document.querySelectorAll("#tm-presets .tm-preset")];
  const box = i => boxes()[i];
  const lit = () => boxes().map((b, i) => b.classList.contains("is-on") ? i + 1 : 0).filter(Boolean);
  await until(() => $("#home-library .album"));
  $("#settings-toggle").click();
  await until(() => shown($('#settings-overlay .settings-nav-item[data-pane="timemachine"]')));
  $('#settings-overlay .settings-nav-item[data-pane="timemachine"]').click();
  if (!(await until(() => boxes().length === 6))) return { error: "no presets" };
  const out = { words: boxes().map(b => b.textContent.trim()), labels: boxes().map(b => b.getAttribute("aria-label")), shut: !shown($("#tm-preset-overlay")) };
  // An empty box: a tap asks its name; Save keeps the settings in it.
  box(1).click(); await sleep(100);
  out.asked = shown($("#tm-preset-overlay")) && $("#tm-preset-title").textContent;
  $("#tm-preset-name").value = "Nineties";
  $("#tm-preset-save").click();
  out.save_shut = !shown($("#tm-preset-overlay"));
  await until(() => box(1).textContent.includes("Nineties"));
  out.saved = (await state()).presets[1];
  out.saved_label = box(1).getAttribute("aria-label");
  out.lit_saved = lit();
  // Another year: none lit. A tap on it loads it again: lit, the year as it was.
  const from = $("#tm-from"); from.value = "1990"; from.dispatchEvent(new Event("change"));
  await until(() => lit().length === 0);
  out.lit_changed = lit();
  out.from_changed = (await state()).settings.from;
  box(1).click();
  await until(() => lit().length === 1);
  out.lit_loaded = lit();
  out.from_loaded = (await state()).settings.from;
  out.from_shown = $("#tm-from").value;
  // A long press asks again, the name offered; Cancel keeps it as it was.
  const b = box(1);
  b.dispatchEvent(new MouseEvent("mousedown", { bubbles: true }));
  await sleep(650);
  b.dispatchEvent(new MouseEvent("mouseup", { bubbles: true }));
  b.click();
  await sleep(100);
  out.pressed = shown($("#tm-preset-overlay")) && $("#tm-preset-title").textContent;
  out.offered = $("#tm-preset-name").value;
  out.lit_pressed = lit();
  $("#tm-preset-cancel").click();
  out.cancel_shut = !shown($("#tm-preset-overlay"));
  await sleep(300);
  out.after_cancel = (await state()).presets[1];
  return out;
})()`;

test("Time Machine's presets: a tap saves an empty one under a name and loads a kept one, lit while in use; a long press asks again", { skip, timeout: 120000 }, async () => {
  const lib = makeLibrary();
  const { createServer } = require("./server");
  const srv = createServer({ port: PORT, musicDir: lib.music, dataDir: lib.data, serverIp: "127.0.0.1", sonosHosts: [], upnpMulticast: false, identify: false });
  await srv.start();
  try {
    const token = await signIn(B);
    const H = { Authorization: "Bearer " + token };
    await scanned(B, H, st => st.index_count >= 3 && !st.library_importing, "3 albums in, no import under way");
    const b = await Browser.launch({ width: 390, height: 844 });
    try {
      const page = await b.page(B + "/", { cookies: [{ name: "musicd_session", value: token, url: B }] });
      const r = await page.eval(DRIVER);
      assert.deepEqual(page.errors, []);
      assert.equal(r.error, undefined, r.error);
      assert.deepEqual(r.words, ["1", "2", "3", "4", "5", "6"], "six boxes, numbered");
      assert.equal(r.labels[0], "Save to preset 1", "an empty box saves");
      assert.equal(r.shut, true, "no name asked as the page opens");
      assert.equal(r.asked, "Save to preset 2", "a tap on an empty box asks its name");
      assert.equal(r.save_shut, true, "Save shuts the dialog");
      assert.equal(r.saved && r.saved.name, "Nineties", "kept on the server under its name");
      assert.equal(r.saved_label, "Load preset Nineties", "a box holding settings loads them");
      assert.deepEqual(r.lit_saved, [2], "the box just saved is lit: its settings are the settings");
      assert.equal(r.from_changed, 1990);
      assert.deepEqual(r.lit_changed, [], "another year: no box lit");
      assert.deepEqual(r.lit_loaded, [2], "loaded, it is lit again");
      assert.equal(r.from_loaded, null, "the year as the preset keeps it");
      assert.equal(r.from_shown, "", "and drawn so");
      assert.equal(r.pressed, "Save to preset 2?", "a long press asks again");
      assert.equal(r.offered, "Nineties", "with its name offered");
      assert.deepEqual(r.lit_pressed, [2], "a long press loads nothing");
      assert.equal(r.cancel_shut, true, "Cancel shuts the dialog");
      assert.equal(r.after_cancel && r.after_cancel.name, "Nineties", "Cancel keeps it as it was");
    } finally { await b.close(); }
  } finally {
    await srv.stop();
  }
});
