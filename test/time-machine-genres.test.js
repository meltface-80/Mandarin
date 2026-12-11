"use strict";
/*
 * Settings → Audio Time Machine's genres (bug list item 612): a dropdown
 * saying how many are left out, opening a tick box for each genre, ticked let
 * in and unticked left out, with Cancel and Save at its foot. What is ticked
 * is sent only on Save; Cancel throws it away; either shuts the dropdown.
 * Skipped where no Chromium or Chrome is found.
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
  const saved = async () => (await (await fetch("/api/settings/time-machine", { cache: "no-store" })).json()).settings.leaveOut;
  const rows = () => [...document.querySelectorAll("#tm-genres .tm-genre")];
  const row = g => rows().find(r => r.textContent.trim() === g);
  const ticked = () => rows().filter(r => r.querySelector("input").checked).map(r => r.textContent.trim());
  const unticked = () => rows().filter(r => !r.querySelector("input").checked).map(r => r.textContent.trim());
  await until(() => $("#home-library .album"));
  $("#settings-toggle").click();
  await until(() => shown($('#settings-overlay .settings-nav-item[data-pane="timemachine"]')));
  $('#settings-overlay .settings-nav-item[data-pane="timemachine"]').click();
  if (!(await until(() => rows().length > 0))) return { error: "no genres" };
  const out = { words: $("#tm-genres-words").textContent, shut: !shown($("#tm-genres-drop")) };
  $("#tm-genres-btn").click(); await sleep(100);
  out.open = shown($("#tm-genres-drop")) && $("#tm-genres-btn").getAttribute("aria-expanded") === "true";
  out.unticked = unticked();
  out.first = ticked()[0];
  // Untick the library's first genre, tick Christmas: nothing sent, and Cancel throws it away.
  row(out.first).querySelector("input").click();
  row("Christmas").querySelector("input").click();
  out.label = row(out.first).querySelector("input").getAttribute("aria-label");
  await sleep(300);
  out.before_cancel = await saved();
  $("#tm-genres-cancel").click(); await sleep(100);
  out.cancel_shut = !shown($("#tm-genres-drop"));
  out.after_cancel = await saved();
  $("#tm-genres-btn").click(); await sleep(100);
  out.reopened_unticked = unticked();
  // Again, and Save: sent, and shut.
  row(out.first).querySelector("input").click();
  row("Christmas").querySelector("input").click();
  $("#tm-genres-save").click();
  out.save_shut = !shown($("#tm-genres-drop"));
  await sleep(800);   // the server's answer, drawn
  out.after_save = await saved();
  out.words_after = $("#tm-genres-words").textContent;
  return out;
})()`;

test("Time Machine's genres: a dropdown of tick boxes, unticked left out, sent on Save, thrown away on Cancel", { skip, timeout: 120000 }, async () => {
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
      const first = ["Christmas", "Holiday", "Spoken Word", "Comedy"];
      assert.equal(r.words, "All but 4", "the dropdown says how many are left out");
      assert.equal(r.shut, true, "shut as the page opens");
      assert.equal(r.open, true, "a tap opens it");
      assert.deepEqual(r.unticked, first, "those left out unticked, the library's genres ticked");
      assert.ok(r.first, "the library has a genre");
      assert.equal(r.label, "Let in " + r.first, "unticked, it says it would let the genre in");
      assert.deepEqual(r.before_cancel, first, "nothing is sent while ticking");
      assert.equal(r.cancel_shut, true, "Cancel shuts it");
      assert.deepEqual(r.after_cancel, first, "Cancel sends nothing");
      assert.deepEqual(r.reopened_unticked, first, "opened again, what Cancel threw away is gone");
      assert.equal(r.save_shut, true, "Save shuts it");
      assert.deepEqual(r.after_save, ["Holiday", "Spoken Word", "Comedy", r.first], "Save sends the genres left unticked");
      assert.equal(r.words_after, "All but 4");
    } finally { await b.close(); }
  } finally {
    await srv.stop();
  }
});
