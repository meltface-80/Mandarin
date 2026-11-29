"use strict";
/*
 * Backup & restore made simple (item 553): one backup, the whole of it, on a schedule. Off until switched on; then made
 * each day once its time has come, into the folder chosen, the last seven kept; Back up now makes the same. A restore
 * puts back all a backup holds, the Qobuz and Tidal sign-ins and whether each one's library is shown among it (a restore
 * of some parts left the Qobuz library hidden after a reinstall: its switch travelled with the keys alone).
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
const boot = async () => { try { return (await (await fetch(BASE + "/server-info")).json()).boot; } catch (e) { return null; } };
const restarted = async (before) => {
  for (let i = 0; i < 300; i++) { const b = await boot(); if (b && b !== before) return b; await sleep(100); }
  throw new Error("the server didn't start again after the restore");
};
async function until(fn, ms = 20000, what = "") {
  const t0 = Date.now();
  for (;;) {
    const v = await Promise.resolve().then(fn).catch(() => null);
    if (v) return v;
    if (Date.now() - t0 > ms) throw new Error("timed out waiting" + (what ? " for " + what : ""));
    await sleep(150);
  }
}
const ALL = ["collection", "database", "devices", "keys", "settings"];

test("one whole backup on a schedule, into the folder chosen; restored whole, the Qobuz library's switch with it (item 553)", { skip, timeout: 90000 }, async () => {
  const lib = makeLibrary();
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), "mandarin-backups-"));
  const srv = createServer({ port: PORT, musicDir: lib.music, dataDir: lib.data, serverIp: "127.0.0.1", sonosHosts: [], upnpMulticast: false, identify: false, backupTickMs: 300 });
  const ctx = await srv.start();
  try {
    const H = { Authorization: "Bearer " + await signIn(BASE), "Content-Type": "application/json" };
    const api = async (p, body) => {
      const r = await fetch(BASE + "/api/" + p, body === undefined ? { headers: H } : { method: "POST", headers: H, body: JSON.stringify(body) });
      return Object.assign({ status: r.status }, await r.json());
    };
    // Signed in to Qobuz, its library shown, an album hearted.
    ctx.db.setSetting("qobuz", { token: "qobuz-token", user: { id: 1, login: "someone" } });
    ctx.db.setSetting("qobuzSettings", { quality: 27, import: true });
    ctx.db.raw.prepare("INSERT INTO favourites(key, added_at) VALUES('album-a', 1)").run();

    // Off until switched on, into the data folder's own.
    let b = await api("backup");
    assert.deepEqual([b.schedule.on, b.schedule.at, b.schedule.dir, b.schedule.keep], [false, "03:00", null, 7]);
    assert.equal(b.schedule.folder, path.join(lib.data, "backups"));
    await sleep(1000);
    assert.equal((await api("backup")).backups.length, 0, "none made while it is off");
    // A time that isn't one, a folder that isn't a whole path or isn't there: said, nothing kept.
    assert.match((await api("backup/schedule", { at: "25:00" })).error, /time of day/);
    assert.match((await api("backup/schedule", { dir: "Backups" })).error, /whole path/);
    assert.match((await api("backup/schedule", { dir: path.join(folder, "missing") })).error, /no folder/);
    // On, at a time already past today, into the folder chosen: made once, the whole of it, there.
    const set = await api("backup/schedule", { on: true, at: "00:00", dir: folder });
    assert.equal(set.status, 200, JSON.stringify(set));
    assert.deepEqual([set.schedule.on, set.schedule.at, set.schedule.folder], [true, "00:00", folder]);
    const made = await until(async () => (await api("backup")).backups.find(x => x.kind === "scheduled"), 20000, "the scheduled backup");
    assert.deepEqual(made.parts.slice().sort(), ALL, "everything, the database too");
    assert.ok(!made.sealed, "never sealed");
    assert.ok(fs.existsSync(path.join(folder, made.id + ".tar.gz")), "in the folder chosen");
    await sleep(1500);
    assert.equal((await api("backup")).backups.filter(x => x.kind === "scheduled").length, 1, "once a day");
    // Back up now: the same, whole.
    const now = await api("backup/save", {});
    assert.deepEqual(now.backup.parts.slice().sort(), ALL);

    // Then the Qobuz library hidden (as on a fresh install), the heart gone: the scheduled backup restored whole.
    ctx.db.setSetting("qobuzSettings", { quality: 27, import: false });
    ctx.db.raw.prepare("DELETE FROM favourites").run();
    const boot0 = await boot();
    const r = await api("backup/restore/" + made.id, {});
    assert.equal(r.status, 200, JSON.stringify(r));
    assert.ok(r.restored.includes("database"), JSON.stringify(r.restored));
    await restarted(boot0);
    ctx.db.close();
    assert.deepEqual(ctx.db.setting("qobuzSettings"), { quality: 27, import: true }, "the Qobuz library shown again");
    assert.equal(ctx.db.setting("qobuz").token, "qobuz-token", "still signed in to Qobuz");
    assert.equal(ctx.db.raw.prepare("SELECT COUNT(*) AS n FROM favourites").get().n, 1, "the heart back");
    // The schedule itself came back with the settings, still on.
    b = await api("backup");
    assert.equal(b.schedule.on, true);
  } finally { await srv.stop(); fs.rmSync(folder, { recursive: true, force: true }); }
});
