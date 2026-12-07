"use strict";
/*
 * Smart Picks' Why these picks and Tune on the page (item 550, app/smart-picks-why.js and smart-picks-tune.js): Why says
 * the starting artists by genre, each with what it scored on, the next in line and the numbers; Tune's Save keeps what
 * was moved and Reset goes back to As I listen; a pick's own Tune turns More from on and off for an artist it came from;
 * Settings' Where picks go is kept. The server's side is test/smart-picks.test.js's; the screens' items are held by
 * test/parity.test.js. Skipped where no Chromium or Chrome is found (test/browser-harness.js).
 */
const ports = require("./ports");
const test = require("node:test");
const assert = require("node:assert");
const { haveFfmpeg, makeLibrary } = require("./fixtures");
const { signIn } = require("./auth-helper");
const { Browser, findBrowser } = require("./browser-harness");
const { createServer, built } = require("./server");

const skip = built() || (!haveFfmpeg() && "ffmpeg is not installed") || (!findBrowser() && !process.env.CI && "no Chromium or Chrome (set CHROME_PATH)");
const PORT = ports.port(), B = "http://127.0.0.1:" + PORT;

const WHY = (day) => ({ day, at: Date.UTC(2026, 10, 28, 9, 30), slots: [["Rock", 1]], seeds: [
  { name: "Artist A", genre: "Rock", decade: "1960s", via: "listening", score: 1.2, albumPlays: 2, recentPlays: 1, tracks: 3, hub: true, albums: [{ title: "Album One", plays: 2 }], used: true },
  { name: "Artist B", genre: "Jazz", decade: "unknown", via: "owned", score: 0.5, albumPlays: 0, recentPlays: 0, tracks: 0, hub: false, albums: [], used: false }],
  left: [{ name: "Various", score: 0.1, hub: false }], picks: [{ artist: "Labradford", seeds: ["Artist A"] }],
  tuned: ["Adventure: Near"], numbers: { halfLifeDays: 90, track: 0.1, hub: 0.25, minShare: 0.05 } });

test("Smart Picks' Why, Tune, a pick's Tune and Where picks go, on the page", { skip, timeout: 150000 }, async () => {
  const lib = makeLibrary();
  const srv = createServer({ port: PORT, musicDir: lib.music, dataDir: lib.data, serverIp: "127.0.0.1", upnpMulticast: false, identify: false });
  const ctx = await srv.start();
  try {
    const token = await signIn(B);
    const H = { Authorization: "Bearer " + token, "Content-Type": "application/json" };
    const api = async (p, body) => (await fetch(B + "/api/" + p, body ? { method: "POST", headers: H, body: JSON.stringify(body) } : { headers: H })).json();
    const day = (await api("smart-picks")).day;
    ctx.db.raw.prepare("INSERT INTO cache(ns, key, value, ts) VALUES('smart-why', 'why', ?, ?) ON CONFLICT(ns, key) DO UPDATE SET value = excluded.value, ts = excluded.ts")
      .run(JSON.stringify(WHY(day)), Date.now());
    const b = await Browser.launch({ width: 390, height: 844 });
    let r;
    try {
      const page = await b.page(B + "/", { cookies: [{ name: "musicd_session", value: token, url: B }] });
      r = await page.eval(`(async () => {
        const sleep = ms => new Promise(r => setTimeout(r, ms));
        const until = async (fn, ms = 20000) => { const t0 = Date.now(); for (;;) { const v = fn(); if (v) return v; if (Date.now() - t0 > ms) return null; await sleep(50); } };
        await until(() => typeof openPicksWhy === "function" && typeof openLibSheet === "function");
        const all = k => [...document.querySelectorAll('.lib-sheet [data-parity~="' + k + '"]')].map(e => e.textContent.trim());
        const sheetGone = () => { for (const s of document.querySelectorAll(".lib-sheet-backdrop")) s.remove(); };
        const out = {};
        // Why these picks.
        openPicksWhy();
        await until(() => all("picks-why.seed").length);
        out.why = { genres: all("picks-why.genre"), seeds: all("picks-why.seed"), tuned: all("picks-why.tuned"), left: all("picks-why.left"),
          numbers: all("picks-why.numbers"), title: all("picks-why.title") };
        sheetGone();
        // Tune: the window moved to All time, saved.
        openPicksTune();
        const range = await until(() => document.querySelector('.lib-sheet [data-parity~="picks-tune.window"]'));
        range.value = "4"; range.dispatchEvent(new Event("input"));
        out.stop = all("picks-tune.stop")[0];
        const save = await until(() => { const s = document.querySelector('[data-parity~="picks-tune.save"]'); return s && !s.disabled && s; });
        save.click();
        out.saved = await until(() => all("picks-tune.note")[0] || null);
        sheetGone();
        // Reset goes back to As I listen (shown, then saved).
        openPicksTune();
        await until(() => document.querySelector('.lib-sheet [data-parity~="picks-tune.window"]'));
        document.querySelector('[data-parity~="picks-tune.reset"]').click();
        out.reset = { stop: all("picks-tune.stop")[0], note: all("picks-tune.note")[0] };
        sheetGone();
        // A pick's own Tune: More from Artist A on, then off.
        openPickTune("Labradford");
        const more = await until(() => document.querySelector('.lib-sheet [data-parity~="pick-tune.more"]'));
        out.intro = all("pick-tune.intro")[0];
        more.click();
        out.moreOn = (await until(() => { const m = document.querySelector('[data-parity~="pick-tune.more"]'); return m && m.getAttribute("aria-pressed") === "true" && m; })) ? true : false;
        out.afterMore = await (await fetch("/api/smart-picks/tune")).json();
        document.querySelector('[data-parity~="pick-tune.more"]').click();
        out.moreOff = (await until(() => { const m = document.querySelector('[data-parity~="pick-tune.more"]'); return m && m.getAttribute("aria-pressed") === "false" && !m.disabled && m; })) ? true : false;
        sheetGone();
        // Settings' Where picks go.
        const dest = document.getElementById("picks-dest");
        dest.value = "later"; dest.dispatchEvent(new Event("change"));
        await sleep(800);
        return out;
      })()`);
    } finally { await b.close(); }
    assert.deepEqual(r.why.title, ["Why these picks"]);
    assert.deepEqual(r.why.genres, ["Rock · 1 seed", "Not enough listening yet · 1 seed"]);
    assert.match(r.why.seeds[0], /^Artist A · 1960s · score 1\.2/);
    assert.match(r.why.seeds[0], /2 whole-album plays \(1 in the last 90 days\); 3 days of its tracks played on their own; reduced: widely played/);
    assert.match(r.why.seeds[0], /Album One/);
    assert.match(r.why.seeds[1], /^Artist B(?! · score)/, "an owned seed has no score said");
    assert.match(r.why.seeds[1], /not found on MusicBrainz, so not used/);
    assert.deepEqual(r.why.tuned, ["Tuned: Adventure: Near."]);
    assert.deepEqual(r.why.left, ["Next in line, not chosen today: Various (0.1)"]);
    assert.match(r.why.numbers[0], /half-life 90 days/);
    assert.equal(r.stop, "Listening window: All time");
    assert.match(r.saved, /^Saved\./);
    assert.equal((await api("smart-picks/tune")).tune.window, 4, "Save kept the window");
    assert.deepEqual(r.reset, { stop: "Listening window: 3 months", note: "Back to “As I listen”. Save to keep it." });
    assert.equal(r.intro, "Labradford was suggested because you play Artist A. Each change rebuilds today's picks.");
    assert.ok(r.moreOn, "More from Artist A shown on");
    assert.deepEqual(r.afterMore.tune.more, ["Artist A"]);
    assert.ok(r.moreOff, "and off again");
    assert.deepEqual((await api("smart-picks/tune")).tune.more, []);
    assert.equal((await api("settings/smart-picks")).dest, "later", "Where picks go kept");
  } finally { await srv.stop(); }
});
