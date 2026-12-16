"use strict";
/*
 * Mandarin Bridge on a Raspberry Pi is on a cable (item 637): its Wi-Fi is no longer the Bridge's to set. Before, its
 * page set the Pi's Wi-Fi through NetworkManager and it opened a setup network of its own where it had none; any device
 * on the home network could move it to another network. Now there is no Wi-Fi on its page and no /api/wifi, and a Pi
 * flashed before, whose service still starts it with --wifi (and the tests' --nmcli, --setup-after), starts as ever,
 * never asking NetworkManager anything.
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

test("a Pi flashed before starts with its old flags; no Wi-Fi on its page, none to set (item 637)", { skip, timeout: 60000 }, async (t) => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "mandarin-bridge-wired-"));
  fs.mkdirSync(path.join(tmp, "asound"));
  // A stand-in nmcli that keeps whatever it is asked: asked nothing now.
  const nmcli = path.join(tmp, "nmcli");
  fs.writeFileSync(nmcli, `#!/bin/sh\necho "$*" >> "${path.join(tmp, "asked")}"\n`, { mode: 0o755 });
  const port = ports.port(), B = "http://127.0.0.1:" + port;
  let said = "";
  const p = spawn(BRIDGE, ["--port", String(port), "--data", path.join(tmp, "data"), "--asound", path.join(tmp, "asound"), "--device", "file:" + path.join(tmp, "dac.raw"),
    "--address", "127.0.0.1", "--engine", ENGINE, "--ffmpeg", FFMPEG, "--server", "127.0.0.1:" + ports.port(), "--wifi", "--nmcli", nmcli, "--setup-after", "1"],
  { stdio: ["ignore", "ignore", "pipe"] });
  p.stderr.on("data", d => { said += d; });
  t.after(() => { p.kill(); fs.rmSync(tmp, { recursive: true, force: true }); });
  assert.ok(await until(async () => (await fetch(B + "/dac.json")).ok, 15000), "it starts with --wifi, --nmcli and --setup-after: " + said);
  await new Promise(r => setTimeout(r, 3000));   // more than --setup-after, more than a heartbeat's look
  assert.equal((await fetch(B + "/api/wifi")).status, 404, "no Wi-Fi to read");
  const join = await fetch(B + "/api/wifi", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ssid: "Neighbours", password: "x" }) });
  assert.equal(join.status, 404, "none to set");
  assert.ok(!("wifi" in await (await fetch(B + "/api/state")).json()), "its state says nothing of Wi-Fi");
  assert.doesNotMatch(await (await fetch(B + "/")).text(), /Wi-Fi|\/api\/wifi/, "its page has none");
  assert.ok(!fs.existsSync(path.join(tmp, "asked")), "NetworkManager never asked");
  assert.doesNotMatch(said, /\[wifi\]/);
});
