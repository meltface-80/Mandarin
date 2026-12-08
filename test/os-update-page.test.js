"use strict";
/*
 * Mandarin OS's row on the page's Settings → Updates (item 589, public/app/os-update.js), at home or away: none where
 * this isn't Mandarin OS; older than 0.1.19, Update by hand once and why; Check for update asks Mandarin OS to look
 * and becomes Update available once it finds a newer version; a tap on that asks for the update, and the row says how
 * far it is (asked again every few seconds), staying as it was while the box starts again and nothing answers. The
 * app's row says the same (OsUpdatesTest.kt); the server's side is OsUpdateTests.cs.
 */
const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const path = require("path");
const vm = require("vm");

const SOURCE = fs.readFileSync(path.join(__dirname, "..", "public", "app", "os-update.js"), "utf8");
const wait = (ms = 30) => new Promise(r => setTimeout(r, ms));

function element(tag) {
  const e = {
    tag, children: [], attrs: {}, className: "", disabled: false, listeners: {}, offsetParent: {},
    classList: { set: new Set(), toggle(c, on) { if (on) this.set.add(c); else this.set.delete(c); }, contains(c) { return this.set.has(c); } },
    setAttribute(k, v) { this.attrs[k] = v; },
    appendChild(c) { this.children.push(c); return c; },
    addEventListener(k, f) { this.listeners[k] = f; },
    click() { if (!this.disabled && this.listeners.click) this.listeners.click(); }
  };
  let text = "";
  Object.defineProperty(e, "textContent", { get: () => text, set: v => { text = String(v); if (text === "") e.children = []; } });
  return e;
}

/** The page's row run with [answer] the server: (method, path) → { status, json } or a throw. */
function page(answer) {
  const box = element("div");
  const asked = [];
  const timers = [];
  const document = {
    hidden: false,
    getElementById: id => id === "update-os" ? box : null,
    createElement: element,
    querySelectorAll: () => [],
    addEventListener() {}
  };
  const fetch = async (url, o) => {
    const method = (o && o.method) || "GET";
    asked.push(method + " " + url);
    const a = answer(method, url);
    return { ok: a.status < 400, status: a.status, json: async () => a.json };
  };
  // A few seconds shortened, so the test needn't wait them.
  const fast = (f, ms) => { timers.push(ms); return setTimeout(f, Math.min(ms, 60)); };
  vm.runInNewContext(SOURCE, { document, fetch, EMBED: false, setTimeout: fast, clearTimeout, Math });
  const row = () => {
    if (box.classList.contains("hidden")) return null;
    const [r, why] = box.children;
    const [name, btn] = r.children;
    return { name: name.textContent, button: btn.textContent, enabled: !btn.disabled, why: why ? why.textContent : "", tap: () => btn.click(),
      parity: [name.attrs["data-parity"], btn.attrs["data-parity"], why && why.attrs["data-parity"]] };
  };
  return { row, asked, timers };
}

const OS = { os: true, asks: true, version: "0.1.19", available: null, state: "idle", progress: null, said: "", error: "", checked: "" };

test("not Mandarin OS: no row (item 589)", async () => {
  const p = page(() => ({ status: 200, json: { os: false } }));
  await wait();
  assert.equal(p.row(), null);
});

test("Mandarin OS older than 0.1.19: updated once from its system page (item 589)", async () => {
  const p = page(() => ({ status: 200, json: { ...OS, version: "0.1.18", asks: false } }));
  await wait();
  const r = p.row();
  assert.deepEqual([r.name, r.button, r.enabled], ["Mandarin OS v0.1.18", "Update by hand once", false]);
  assert.match(r.why, /^Mandarin OS updates from here from 0\.1\.19: update it once from its system page at home$/);
  assert.deepEqual(r.parity, ["settings-system.name", "settings-system.os-update", "settings-system.os-why"]);
});

test("Mandarin OS checked, then updated from here, the row following it as it restarts (item 589)", async () => {
  let now = { ...OS }, down = false;
  const p = page((method, url) => {
    if (method === "POST" && url === "/api/update/os/check") { now = { ...now, available: "0.1.20", checked: "today" }; return { status: 200, json: { ok: true, os: now } }; }
    if (method === "POST" && url === "/api/update/os/apply") { now = { ...now, state: "downloading", progress: 40, said: "Downloading Mandarin OS 0.1.20" }; return { status: 200, json: { ok: true, os: now } }; }
    if (down) throw new Error("the box is starting again");
    return { status: 200, json: now };
  });
  await wait();
  let r = p.row();
  assert.deepEqual([r.name, r.button, r.enabled, r.why], ["Mandarin OS v0.1.19", "Check for update", true, ""]);
  r.tap();
  await wait();
  r = p.row();
  assert.deepEqual([r.button, r.enabled], ["Update available", true], "a newer version found");
  r.tap();
  await wait(150);
  r = p.row();
  assert.deepEqual([r.button, r.enabled, r.why], ["Updating…", false, "Downloading Mandarin OS 0.1.20 (40%)"]);
  assert.deepEqual(p.asked.filter(a => a.startsWith("POST")), ["POST /api/update/os/check", "POST /api/update/os/apply"]);
  assert.ok(p.timers.includes(3000), "asked again every few seconds while it updates");

  now = { ...now, state: "restarting", progress: 100, said: "Starting again on Mandarin OS 0.1.20" };
  await wait(150);
  assert.equal(p.row().button, "Restarting…");
  down = true;
  const before = p.asked.length;
  await wait(200);
  assert.ok(p.asked.length > before, "still asked while the box starts again");
  assert.deepEqual([p.row().button, p.row().why], ["Restarting…", "Starting again on Mandarin OS 0.1.20 (100%)"], "as it was while nothing answers");
  down = false;
  now = { ...OS, version: "0.1.20" };
  await wait(200);
  r = p.row();
  assert.deepEqual([r.name, r.button], ["Mandarin OS v0.1.20", "Check for update"], "back, on the new version");
});

test("a check that finds nothing, or fails, says so for a few seconds (item 589)", async () => {
  let check = { status: 200, json: { ok: true, os: OS } };
  const p = page((method) => method === "POST" ? check : { status: 200, json: OS });
  await wait();
  p.row().tap();
  await wait(20);
  assert.deepEqual([p.row().button, p.row().enabled], ["Up to date", false]);
  await wait(150);
  assert.equal(p.row().button, "Check for update");
  check = { status: 504, json: { error: "Mandarin OS didn't answer", os: OS } };
  p.row().tap();
  await wait(20);
  assert.deepEqual([p.row().button, p.row().why], ["Check failed", "Mandarin OS didn't answer"]);
  assert.ok(p.timers.includes(4000));
});
