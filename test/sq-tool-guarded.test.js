"use strict";
/*
 * SQ-tool's page guarded as Mandarin's own, its requests kept small (item 642; SqTool.cs). Its page was served without
 * the guards every page of Mandarin's has (Pages.cs: no frame-ancestors, X-Frame-Options or nosniff), so another site
 * could frame it and steer clicks on it; and anything sent to it through Mandarin could be up to 4 GB, though a
 * browser only ever sends it a little JSON (a recording reaches it from Mandarin itself, SqToolRecord.cs).
 *   - its page and its files: nosniff, same-origin referrers, the page framed only by Mandarin and running only its own
 *     files' scripts; so too the page that says it can't start;
 *   - a body over a megabyte refused before it is read (413), what it sends as before.
 */
const ports = require("./ports");
const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const os = require("os");
const path = require("path");
const http = require("http");
const { spawnSync } = require("child_process");
const { signIn } = require("./auth-helper");

const python = spawnSync("python3", ["-c", "import numpy"]).status === 0;
const skip = !python && !process.env.CI && "python3 with numpy is not installed";

async function mandarin(t, extra = {}) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "musicd-test-sqtool-guard-"));
  const music = path.join(root, "music"), data = path.join(root, "data");
  fs.mkdirSync(music, { recursive: true });
  const PORT = ports.port(), B = "http://127.0.0.1:" + PORT;
  const { createServer } = require("./server");
  const srv = createServer(Object.assign({ port: PORT, musicDir: music, dataDir: data, serverIp: "127.0.0.1", sonosHosts: [ports.host(0)] }, extra(root)));
  await srv.start();
  t.after(async () => { await srv.stop(); fs.rmSync(root, { recursive: true, force: true }); });
  return { B, PORT, auth: { Authorization: "Bearer " + await signIn(B) } };
}

function guardedPage(r) {
  assert.equal(r.headers.get("x-content-type-options"), "nosniff");
  assert.equal(r.headers.get("referrer-policy"), "same-origin");
  assert.equal(r.headers.get("x-frame-options"), "SAMEORIGIN");
  assert.match(r.headers.get("content-security-policy") || "", /frame-ancestors 'self'.*script-src 'self'/);
}

// [length] bytes sent as the body, the server's status back: refused before all is sent, or after.
function post(PORT, p, headers, length) {
  return new Promise((resolve, reject) => {
    const req = http.request({ host: "127.0.0.1", port: PORT, path: p, method: "POST", headers: Object.assign({ "Content-Length": length, "Content-Type": "audio/wav" }, headers) }, res => { res.resume(); resolve(res.statusCode); });
    req.on("error", reject);
    req.end(Buffer.alloc(length));
  });
}

test("SQ-tool's page and files guarded as Mandarin's own; a body over a megabyte refused", { skip, timeout: 90000 }, async (t) => {
  const { B, PORT, auth } = await mandarin(t, () => ({}));
  const page = await fetch(B + "/sq-tool/", { headers: auth });
  assert.equal(page.status, 200);
  guardedPage(page);
  const js = await fetch(B + "/sq-tool/app.js", { headers: auth });
  assert.equal(js.status, 200);
  assert.equal(js.headers.get("x-content-type-options"), "nosniff");
  // A little JSON, as its page sends: handed on as before.
  const made = await fetch(B + "/sq-tool/api/tests", { method: "POST", headers: Object.assign({ "Content-Type": "application/json" }, auth), body: JSON.stringify({ path: "none.wav" }) });
  assert.notEqual(made.status, 413);
  // A body over a megabyte: refused.
  assert.equal(await post(PORT, "/sq-tool/api/tests/x/recording?zone=a", auth, (1 << 20) + 1), 413);
});

test("the page that says SQ-tool can't start is guarded too", { timeout: 60000 }, async (t) => {
  const { B, auth } = await mandarin(t, root => ({ sqtoolPython: path.join(root, "no-python") }));
  const r = await fetch(B + "/sq-tool/", { headers: auth });
  assert.equal(r.status, 503);
  guardedPage(r);
});
