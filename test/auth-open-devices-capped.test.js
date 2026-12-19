"use strict";
/*
 * With the sign-in off, the devices made without a password kept to a hundred (item 642; Auth.Open.cs). Each app at
 * home that joins is made a device, and nothing limited how many: anything on the home network could fill the table
 * by joining again and again. Now past a hundred the one used longest ago is let go (it is let in again as it comes,
 * the sign-in being off).
 */
const ports = require("./ports");
const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const os = require("os");
const path = require("path");

const PORT = ports.port();
const B = "http://127.0.0.1:" + PORT;
const HOME = "192.168.1.20";
const app = n => ({ "X-Forwarded-For": HOME, "Content-Type": "application/json", "User-Agent": "okhttp/4.12.0 Visitor/" + n });

test("with the sign-in off, no more than a hundred devices made without a password", { timeout: 120000 }, async (t) => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "musicd-open-cap-"));
  const music = path.join(tmp, "music");
  fs.mkdirSync(music, { recursive: true });
  const { createServer } = require("./server");
  const srv = createServer({ port: PORT, musicDir: music, dataDir: path.join(tmp, "data"), serverIp: "127.0.0.1", sonosHosts: [] });
  await srv.start();
  t.after(async () => { await srv.stop(); fs.rmSync(tmp, { recursive: true, force: true }); });
  const open = await fetch(B + "/api/auth/open", { method: "POST", headers: app(0), body: JSON.stringify({ open: true }) });
  assert.equal(open.status, 200);

  let last;
  for (let n = 1; n <= 130; n++) {
    const join = await fetch(B + "/api/auth/join", { method: "POST", headers: app(n), body: JSON.stringify({ want_token: true, kind: "android" }) });
    assert.equal(join.status, 200);
    last = (await join.json()).token;
    assert.ok(last);
  }
  const list = await (await fetch(B + "/api/auth/devices", { headers: { "X-Forwarded-For": HOME, Authorization: "Bearer " + last } })).json();
  assert.equal(list.devices.length, 100);
  assert.equal(list.devices.filter(d => d.current).length, 1, "the newest kept");
});
