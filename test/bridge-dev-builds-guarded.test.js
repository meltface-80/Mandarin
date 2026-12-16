"use strict";
/*
 * A Bridge moved onto dev's builds (POST /update {"tag": "test-bridge"}) only by the Mandarin it is played by, or by
 * the computer it runs on (item 637). Its port has no sign-in, so before, any device on the home network could put a
 * Bridge on a release onto dev's builds. A test build of Mandarin's server still moves its Bridges onto them, as
 * before (BridgeUpdates.cs); a numbered release is asked for by anyone, as before (never an older one: item 352).
 *
 * Asked here from this computer's own network address (not its loopback), as another device on the network would ask:
 * refused while the Bridge plays for no Mandarin at all, and taken when that address is the Mandarin it plays for (a
 * stand-in SlimProto server listening there).
 */
const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const http = require("http");
const net = require("net");
const os = require("os");
const path = require("path");
const { spawn } = require("child_process");
const ports = require("./ports");
const { haveFfmpeg, FFMPEG } = require("./fixtures");

const ROOT = path.join(__dirname, "..");
const BRIDGE = path.join(ROOT, "bridge", "linux", "bin", "mandarin-bridge");
const ENGINE = path.join(ROOT, "engine", "bin", "mandarin-audio");
// This computer's address on a network: a request to it from here comes from it, not from the loopback.
const LAN = Object.values(os.networkInterfaces()).flat().find(a => a && a.family === "IPv4" && !a.internal)?.address;
const skip = !LAN ? "no network address here but the loopback" : !haveFfmpeg() ? "ffmpeg is not installed"
  : !fs.existsSync(BRIDGE) && !process.env.CI && "bridge/linux/build.sh not run";

const until = async (fn, ms) => { const t0 = Date.now(); for (;;) { try { const v = await fn(); if (v) return v; } catch (e) { /* not yet */ } if (Date.now() - t0 > ms) return null; await new Promise(r => setTimeout(r, 100)); } };

// GitHub, as it answers a release with no builds: an update taken goes no further.
async function github(t) {
  const gh = http.createServer((req, res) => { res.writeHead(200, { "Content-Type": "application/json" }); res.end(JSON.stringify({ tag_name: "test-bridge", assets: [] })); });
  await new Promise(r => gh.listen(0, "127.0.0.1", r));
  t.after(() => gh.close());
  return `http://127.0.0.1:${gh.address().port}`;
}

/** The Bridge, played by the Mandarin at [server] ("ip:port"); what it logs kept in [said]. */
function bridge(t, api, server) {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "mandarin-bridge-dev-"));
  fs.mkdirSync(path.join(tmp, "asound"));
  const port = ports.port();
  const out = { said: "", base: `http://${LAN}:${port}` };
  const p = spawn(BRIDGE, ["--port", String(port), "--data", path.join(tmp, "data"), "--asound", path.join(tmp, "asound"), "--device", "file:" + path.join(tmp, "dac.raw"),
    "--address", "127.0.0.1", "--engine", ENGINE, "--ffmpeg", FFMPEG, "--update-api", api, "--server", server],
  { stdio: ["ignore", "ignore", "pipe"] });
  p.stderr.on("data", d => { out.said += d; });
  t.after(() => { p.kill(); fs.rmSync(tmp, { recursive: true, force: true }); });
  return out;
}

// To this computer's own address with http itself: fetch is kept to the loopback in the tests (test/setup.js), and
// this is no host on the internet but this computer as another device on the network reaches it.
function req(url, method = "GET", body) {
  return new Promise((resolve, reject) => {
    const r = http.request(url, { method, headers: body ? { "Content-Type": "application/json" } : {} }, res => {
      let text = "";
      res.on("data", d => { text += d; });
      res.on("end", () => resolve({ status: res.statusCode, ok: res.statusCode < 300, json: () => JSON.parse(text) }));
    });
    r.on("error", reject);
    r.end(body);
  });
}
const ask = (br, tag) => req(br.base + "/update", "POST", JSON.stringify({ tag }));
const dac = async (br) => (await req(br.base + "/dac.json")).json();

test("dev's builds asked for by another device on the network: refused; a release still taken (item 637)", { skip, timeout: 60000 }, async (t) => {
  const br = bridge(t, await github(t), "127.0.0.1:" + ports.port());   // a Mandarin that isn't there
  assert.ok(await until(async () => (await req(br.base + "/dac.json")).ok, 15000), "the Bridge answers: " + br.said);
  const r = await ask(br, "test-bridge");
  assert.equal(r.status, 409, "refused");
  assert.match(r.json().error, /only from the Mandarin it plays for/);
  assert.equal((await dac(br)).update.state, "idle", "nothing begun");
  assert.equal((await ask(br, "mandarin-bridge-v99.0.0")).status, 202, "a newer release: taken from anyone, as before");
});

test("dev's builds asked for by the Mandarin the Bridge plays for: taken, as before (item 637)", { skip, timeout: 60000 }, async (t) => {
  const held = [];
  const slim = net.createServer(s => { held.push(s); s.on("error", () => {}); s.resume(); });
  await new Promise(r => slim.listen(0, LAN, r));
  t.after(() => { for (const s of held) s.destroy(); slim.close(); });
  const br = bridge(t, await github(t), `${LAN}:${slim.address().port}`);
  assert.ok(await until(async () => (await req(br.base + "/dac.json")).ok && held.length > 0 && /connected to Mandarin/.test(br.said), 15000), "played by the stand-in Mandarin: " + br.said);
  assert.equal((await ask(br, "test-bridge")).status, 202);
});
