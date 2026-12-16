"use strict";
/*
 * A backup that fails (item 635): nothing left behind of it, and a scheduled one that fails isn't tried again at every
 * look at the schedule (each minute), only after a while. Made to fail here by a file where the data folder's backups
 * folder goes (its database copy is made there first), the backup itself going to a folder chosen.
 */
const ports = require("./ports");
const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { makeLibrary } = require("./fixtures");
const { signIn } = require("./auth-helper");
const { createServer, built } = require("./server");

const skip = built();
const PORT = ports.port(), BASE = "http://127.0.0.1:" + PORT;
const sleep = ms => new Promise(r => setTimeout(r, ms));

test("a scheduled backup that fails leaves no file and isn't tried again at each look (item 635)", { skip, timeout: 60000 }, async () => {
  const lib = makeLibrary();
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), "mandarin-backups-"));
  const srv = createServer({ port: PORT, musicDir: lib.music, dataDir: lib.data, serverIp: "127.0.0.1", sonosHosts: [], upnpMulticast: false, identify: false, backupTickMs: 200 });
  const ctx = await srv.start();
  try {
    const H = { Authorization: "Bearer " + await signIn(BASE), "Content-Type": "application/json" };
    const own = path.join(lib.data, "backups");
    fs.rmSync(own, { recursive: true, force: true });
    fs.writeFileSync(own, "not a folder");
    const r = await fetch(BASE + "/api/backup/schedule", { method: "POST", headers: H, body: JSON.stringify({ on: true, at: "00:00", dir: folder }) });
    assert.equal(r.status, 200, await r.text());
    await sleep(3000);   // some fifteen looks at the schedule
    const failed = ctx.logs.filter(l => l.includes("[backup] the scheduled backup:"));
    assert.equal(failed.length, 1, "tried once, not at each look:\n" + failed.join("\n"));
    assert.deepEqual(fs.readdirSync(folder), [], "nothing left of the backup that failed");
  } finally { await srv.stop(); fs.rmSync(folder, { recursive: true, force: true }); }
});
