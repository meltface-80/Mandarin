"use strict";
/*
 * Mandarin Bridge headless (item 706), as the Raspberry Pi image starts it: no Now Playing page, and its own page the
 * short one (item 711), its volume as Mandarin set it, with nothing on it to set; what Mandarin reads and sets (/dac.json,
 * its state and settings, /log) answers as ever. Started without --headless, its full page is there as ever.
 */
const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { spawn } = require("child_process");
const ports = require("./ports");
const { FFMPEG } = require("./fixtures");

const ROOT = path.join(__dirname, "..");
const BRIDGE = path.join(ROOT, "bridge", "linux", "bin", "mandarin-bridge");
const ENGINE = path.join(ROOT, "engine", "bin", "mandarin-audio");
const skip = !(fs.existsSync(BRIDGE) && fs.existsSync(ENGINE)) && !process.env.CI && "bridge/linux/build.sh and engine/build.sh not run";
const until = async (fn, ms) => { const t0 = Date.now(); for (;;) { try { const v = await fn(); if (v) return v; } catch (e) { /* not yet */ } if (Date.now() - t0 > ms) return null; await new Promise(r => setTimeout(r, 100)); } };

/* The Bridge started with [extra], its base address; stopped when [t] ends. */
async function started(t, extra) {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "mandarin-bridge-headless-"));
  fs.mkdirSync(path.join(tmp, "asound"));
  const port = ports.port(), base = "http://127.0.0.1:" + port;
  let said = "";
  const p = spawn(BRIDGE, ["--port", String(port), "--data", path.join(tmp, "data"), "--asound", path.join(tmp, "asound"), "--device", "file:" + path.join(tmp, "dac.raw"),
    "--address", "127.0.0.1", "--engine", ENGINE, "--ffmpeg", FFMPEG, "--server", "127.0.0.1:" + ports.port(), ...extra], { stdio: ["ignore", "ignore", "pipe"] });
  p.stderr.on("data", d => { said += d; });
  t.after(() => { p.kill(); fs.rmSync(tmp, { recursive: true, force: true }); });
  assert.ok(await until(async () => (await fetch(base + "/dac.json")).ok, 15000), "it starts: " + said);
  return base;
}

test("headless: the short page only, everything Mandarin reads and sets still answers (items 706, 711)", { skip, timeout: 60000 }, async (t) => {
  const B = await started(t, ["--headless"]);
  const page = await (await fetch(B + "/")).text();
  assert.match(page, /Start-up volume/, "the short page");
  assert.doesNotMatch(page, /<input|<select|<button/, "nothing on it to set");
  assert.equal((await fetch(B + "/now")).status, 404, "no Now Playing page");
  assert.equal((await fetch(B + "/dac.json")).headers.get("content-type"), "application/json");
  assert.ok("dac_json" in await (await fetch(B + "/api/state")).json(), "its state");
  assert.equal((await fetch(B + "/api/now")).status, 200, "what it plays");
  const set = await fetch(B + "/api/settings", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name: "Lounge Pi" }) });
  assert.equal(set.status, 200, "its settings set");
  assert.equal((await set.json()).name, "Lounge Pi");
  assert.equal((await fetch(B + "/log")).status, 200, "its log");
});

test("not headless: its page and its Now Playing page as ever", { skip, timeout: 60000 }, async (t) => {
  const B = await started(t, []);
  const page = await fetch(B + "/");
  assert.equal(page.status, 200);
  assert.match(page.headers.get("content-type"), /text\/html/);
  assert.match(await page.text(), /id="dacs"/, "the full page, its DAC to choose");
  assert.equal((await fetch(B + "/now")).status, 200);
});
