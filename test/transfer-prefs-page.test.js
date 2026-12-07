"use strict";
/*
 * Settings → Audio Devices' queue handover in a real browser, phone-sized (bug list item 570, after Mallard's
 * transfer-prefs.js): under the devices, after a divider and with no title of its own, Transfer Queue (last playing
 * zone) with its ⓘ, Stop Transfer Zone Playing, Away from Home Transfer Queue with its ⓘ and the Default Home Zone
 * (the last playing zone, then every zone), each with its note; the second and the fourth dimmed and disabled while
 * the switch above is off; each change saved on the server at once, and put back, said, when the server refuses it.
 * Skipped where no Chromium or Chrome is found (test/browser-harness.js).
 */
const ports = require("./ports");
const test = require("node:test");
const assert = require("node:assert");
const { haveFfmpeg, makeLibrary } = require("./fixtures");
const { FakeHousehold } = require("./fake-sonos");
const { signIn } = require("./auth-helper");
const { Browser, findBrowser } = require("./browser-harness");
const { built, createServer } = require("./server");

const skip = built() || (!haveFfmpeg() && "ffmpeg is not installed") || (!findBrowser() && !process.env.CI && "no Chromium or Chrome (set CHROME_PATH)");
const PORT = ports.port();
const B = "http://127.0.0.1:" + PORT;
const KITCHEN = "RINCON_KITCHEN01400";

const DRIVER = `(async () => {
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const until = async (fn, ms = 15000) => { const t0 = Date.now(); while (!fn()) { if (Date.now() - t0 > ms) return false; await sleep(50); } return true; };
  const $ = s => document.querySelector(s);
  const out = { toasts: [] };
  window.__showToast = m => out.toasts.push(m);
  await until(() => document.querySelectorAll("#home-library .album").length > 0);
  $("#settings-toggle").click();
  await until(() => ($('.settings-nav-item[data-pane="playback"]') || {}).offsetParent);
  $('.settings-nav-item[data-pane="playback"]').click();
  const pane = $('.settings-view[data-pane="playback"]');
  const sel = () => pane.querySelector('[data-transfer="homeRoom"]');
  if (!(await until(() => sel() && sel().options.length >= 3))) return { error: "no zones in the Default Home Zone" };
  const box = pane.querySelector(".transfer-prefs");
  const label = l => [...l.childNodes].filter(n => n.nodeType === 3).map(n => n.textContent).join("").trim();
  const state = () => ({
    switches: ["out", "stopHome", "in"].map(k => pane.querySelector('[data-transfer="' + k + '"]').checked),
    notes: [...box.querySelectorAll(".settings-note")].map(n => n.textContent),
    dim: [...box.querySelectorAll("[data-transfer-dim]")].map(d => d.style.opacity || "1"),
    disabled: [...box.querySelectorAll("[data-transfer-dim] input, [data-transfer-dim] select")].map(c => c.disabled),
    home: sel().value,
  });
  out.labels = [...pane.querySelectorAll(".settings-label")].map(label);
  out.before = box.previousElementSibling && box.previousElementSibling.className;
  out.beforeThat = !!(box.previousElementSibling && box.previousElementSibling.previousElementSibling && box.previousElementSibling.previousElementSibling.querySelector("#devices-list"));
  out.titles = box.querySelectorAll("h2, h3, .settings-block-title").length;
  out.infos = [...box.querySelectorAll(".settings-info-btn")].map(b => [b.getAttribute("aria-label"), b.dataset.info]);
  out.options = [...sel().options].map(o => [o.value, o.textContent]);
  out.first = state();
  // The Default Home Zone chosen, then each switch flipped in turn.
  sel().value = ${JSON.stringify(KITCHEN)}; sel().dispatchEvent(new Event("change", { bubbles: true }));
  await sleep(600);
  pane.querySelector('[data-transfer="stopHome"]').click(); await sleep(600);
  pane.querySelector('[data-transfer="out"]').click(); await sleep(600);
  pane.querySelector('[data-transfer="in"]').click(); await sleep(600);
  out.flipped = state();
  out.server = await (await fetch("/api/settings/transfer")).json();
  // The server refusing: the switch goes back, and says why.
  const real = window.fetch;
  window.fetch = (u, o) => (o && o.method === "POST" && String(u).includes("/api/settings/transfer"))
    ? Promise.resolve(new Response(JSON.stringify({ error: "Not now" }), { status: 500, headers: { "Content-Type": "application/json" } }))
    : real(u, o);
  pane.querySelector('[data-transfer="out"]').click(); await sleep(600);
  window.fetch = real;
  out.refused = state();
  return out;
})()`;

test("Audio Devices: the queue's handover, under the devices, as Mallard lays it out (item 570)", { skip, timeout: 120000 }, async () => {
  const lib = makeLibrary();
  const house = new FakeHousehold();
  await house.start();
  const srv = createServer({ port: PORT, musicDir: lib.music, dataDir: lib.data, serverIp: "127.0.0.1", sonosHosts: [ports.host(0)], upnpMulticast: false });
  await srv.start();
  try {
    const token = await signIn(B);
    const H = { Authorization: "Bearer " + token };
    for (let i = 0; i < 150; i++) {
      const s = await (await fetch(B + "/api/status", { headers: H })).json();
      const z = await (await fetch(B + "/api/zones", { headers: H })).json();
      if (s.index_count >= 3 && !s.library_importing && z.zones.filter(r => !r.is_phone).length === 2) break;
      await new Promise(r => setTimeout(r, 100));
    }
    const b = await Browser.launch({ width: 390, height: 844 });
    let r;
    try {
      const page = await b.page(B + "/", { cookies: [{ name: "musicd_session", value: token, url: B }] });
      r = await page.eval(DRIVER);
      assert.deepEqual(page.errors, []);
    } finally { await b.close(); }
    assert.equal(r.error, undefined, r.error);
    const at = r.labels.indexOf("Devices");
    assert.deepEqual(r.labels.slice(at, at + 6), ["Devices", "Transfer Queue (last playing zone)", "Stop Transfer Zone Playing",
      "Away from Home Transfer Queue", "Default Home Zone", "Waveform"], "under the devices, before Waveform");
    assert.equal(r.before, "settings-divider", "after a divider");
    assert.ok(r.beforeThat, "the devices above the divider");
    assert.equal(r.titles, 0, "no title of its own");
    assert.equal(r.infos.length, 2, "an ⓘ by Transfer Queue and by Away from Home Transfer Queue");
    assert.deepEqual(r.infos.map(i => i[0]), ["About Transfer Queue (last playing zone)", "About Away from Home Transfer Queue"]);
    assert.match(r.infos[0][1], /^How a queue follows you\. Leaving home's Wi-Fi, Mandarin takes the queue of the zone that played last/);
    assert.deepEqual(r.options, [["", "Last playing zone"], [KITCHEN, "Kitchen"], ["RINCON_STUDY001400", "Study"]]);
    assert.deepEqual(r.first, {
      switches: [true, false, true],
      notes: ["Leaving home, its queue waits on this phone for Play.", "No: that zone plays on and keeps its queue.",
        "Home again, the queue waits in the home zone for Play.", "If that zone is playing, the queue stays on This phone."],
      dim: ["1", "1"], disabled: [false, false], home: "",
    });
    assert.deepEqual(r.flipped, {
      switches: [false, true, false],
      notes: ["Off: leaving home takes no zone's queue.", "Yes: that zone then stops and its queue is cleared.",
        "Off: home again, this phone stops and keeps its queue.", "If that zone is playing, the queue stays on This phone."],
      dim: ["0.45", "0.45"], disabled: [true, true], home: KITCHEN,
    }, "each change shown, the second and the fourth dimmed and disabled");
    assert.deepEqual([r.server.out, r.server.stopHome, r.server.in, r.server.homeRoom], [false, true, false, KITCHEN], "each kept by the server");
    assert.deepEqual(r.refused.switches, [false, true, false], "a change the server refused put back");
    assert.deepEqual(r.toasts, ["Not now"], "and said");
  } finally {
    await srv.stop();
    await house.stop();
  }
});
