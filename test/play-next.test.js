"use strict";
/*
 * Play next (v0.6.22) from the page, phone-sized, against a fake Sonos room:
 * a track's buttons are Play now, Play next, Queue; a selection's menu has
 * Play next under Play now; what is chosen goes straight after the track
 * playing, in the order chosen, with the rest of the queue after it.
 * Skipped where no Chromium or Chrome is found (test/browser-harness.js).
 */
const ports = require("./ports");
const test = require("node:test");
const assert = require("node:assert");
const { haveFfmpeg, makeLibrary } = require("./fixtures");
const { FakeHousehold } = require("./fake-sonos");
const { signIn } = require("./auth-helper");
const { Browser, findBrowser } = require("./browser-harness");
const { createServer, built } = require("./server");
const { scanned } = require("./scanned");

const skip = built() || (!haveFfmpeg() && "ffmpeg is not installed") || (!findBrowser() && !process.env.CI && "no Chromium or Chrome (set CHROME_PATH)");
const PORT = ports.port();
const B = "http://127.0.0.1:" + PORT;
const sleep = ms => new Promise(r => setTimeout(r, ms));
async function until(fn, ms = 10000) {
  const t0 = Date.now();
  for (;;) {
    const v = await Promise.resolve().then(fn).catch(() => null);
    if (v) return v;
    if (Date.now() - t0 > ms) throw new Error("timed out waiting");
    await sleep(100);
  }
}

const DRIVER = (album) => `(async () => {
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  // Waited for, a busy machine's while (a Mac runner's two files at once, each with Chromium and ffmpeg); not there by then, said by name.
  const until = async (fn, what, ms = 30000) => { const t0 = Date.now(); while (!(await fn())) { if (Date.now() - t0 > ms) throw new Error("not there in time: " + what); await sleep(50); } return true; };
  // The room's queue as the server has it: what each Play next has put there.
  const zone = localStorage.getItem("rra-zone");
  const queued = async () => { const j = await (await fetch("/api/queue?zone=" + encodeURIComponent(zone))).json(); return (j.items || []).length + (j.history || []).length; };
  const out = {};
  await until(() => document.querySelector("#home-random .album, #home-today .album"), "Home's albums");
  window.__openAlbum(${JSON.stringify(album)}, { source: "home", filter: null });
  await until(() => document.querySelectorAll("#modal-tracks li").length === 3, "the album's three tracks");
  const li = n => document.querySelectorAll("#modal-tracks li")[n];
  // A track's buttons, once the album's details are in (its tracks are drawn again with them).
  await until(() => document.getElementById("modal-total").textContent, "the album's details");
  await new Promise(r => requestAnimationFrame(r));
  li(2).click(); await until(() => document.querySelector("#modal-tracks .t-actions"), "a track's buttons");
  out.track_buttons = [...document.querySelectorAll("#modal-tracks .t-actions button")].map(b => b.textContent);
  const next = [...document.querySelectorAll("#modal-tracks .t-actions button")].find(b => b.textContent === "Play next");
  const before = await queued();
  next.click(); await until(async () => (await queued()) === before + 1, "the track put next");
  // A selection: held on a track (a long press: held this long), which is the first pick (v0.6.24), one more tapped, the menu's Play next.
  li(1).dispatchEvent(new MouseEvent("mousedown", { bubbles: true })); await sleep(700);
  li(1).dispatchEvent(new MouseEvent("mouseup", { bubbles: true }));
  li(1).click(); await sleep(50);         // the tap that ends a long press changes nothing
  li(2).click(); await sleep(50);
  document.getElementById("select-menu-btn").click(); await until(() => document.querySelectorAll("#select-menu .sel-menu-item").length, "the selection's menu");
  out.menu = [...document.querySelectorAll("#select-menu .sel-menu-item")].map(b => b.textContent);
  out.menu_title = document.getElementById("select-menu-title").textContent;
  document.querySelector('#select-menu [data-sel-act="play_next"]').click();
  await until(async () => (await queued()) === before + 3, "the two picks put next");
  return out;
})()`;

test("Play next: a track's button, a selection's menu item, and the order they land in", { skip, timeout: 120000 }, async () => {
  const lib = makeLibrary();
  const house = new FakeHousehold();
  await house.start();
  const srv = createServer({ port: PORT, musicDir: lib.music, dataDir: lib.data, serverIp: "127.0.0.1", sonosHosts: [ports.host(0)], upnpMulticast: false, identify: false });
  await srv.start();
  try {
    const token = await signIn(B);
    const H = { Authorization: "Bearer " + token };
    const api = async (p, body) => (await fetch(B + "/api/" + p, body ? { method: "POST", headers: Object.assign({ "Content-Type": "application/json" }, H), body: JSON.stringify(body) } : { headers: H })).json();
    await scanned(B, H, st => st.index_count === 3, "3 albums in");
    const kitchen = await until(async () => (await api("zones")).zones.find(z => z.display_name === "Kitchen"));
    const cd = (await api("library/albums?sort=album")).albums.find(a => a.title === "Album One");
    await api("play", { offset: cd.offset, zone_or_output_id: kitchen.zone_id, kind: "play_now" });
    const room = house.room("Kitchen");
    await until(() => room.queue.length === 3);
    const titles = () => room.queue.map(q => /<dc:title>([^<]*)/.exec(q.meta)[1]);

    const b = await Browser.launch({ width: 390, height: 844 });
    let r;
    try {
      // The page on the Kitchen, as a phone that chose it before.
      const page = await b.page(B + "/", { cookies: [{ name: "musicd_session", value: token, url: B }] });
      await page.eval(`localStorage.setItem("rra-zone", ${JSON.stringify(kitchen.zone_id)}); true`);
      const page2 = await b.page(B + "/", { cookies: [{ name: "musicd_session", value: token, url: B }] });
      r = await page2.eval(DRIVER(cd));
      assert.deepEqual(page2.errors, []);
    } finally { await b.close(); }
    assert.deepEqual(r.track_buttons, ["Play now", "Play next", "Queue"]);
    assert.deepEqual(r.menu, ["Play now", "Play next", "Add to end of queue", "Listen later", "Clear selection"]);
    assert.match(r.menu_title, /2 tracks selected/i);
    // Song 1 is playing. Song 3 went next; then Songs 2 and 3, in that order, before it.
    await until(() => room.queue.length === 6);
    assert.deepEqual(titles(), ["Song 1", "Song 2", "Song 3", "Song 3", "Song 2", "Song 3"]);
  } finally { await srv.stop(); await house.stop(); }
});
