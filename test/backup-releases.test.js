"use strict";
/*
 * A backup made by an older Mandarin restores on this one (item 549), whatever it holds: each release's own backups,
 * kept in test/golden/backups (test/backup-releases-make.js made them with that release's server), restored here on a
 * server installed afresh, as on a new box, and everything they held found again:
 *   - the server's parts (settings, players, the collection, the keys, a device's page settings, the Tailscale identity),
 *     applied at once and kept over the restart;
 *   - the whole database, sealed with a passphrase, swapped in at the restart: the collection, the play history and the
 *     settings it held, this box's own account still signed in, the library scanned again from this box's music.
 * Downgrades aren't supported, so only older backups are kept; a newer one stays refused (test/backup.test.js).
 */
const ports = require("./ports");
const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const path = require("path");
const { makeLibrary } = require("./fixtures");
const { signIn } = require("./auth-helper");
const { createServer, built } = require("./server");
const kept = require("./backup-releases-make");

const skip = built();
const PORT = ports.port(), BASE = "http://127.0.0.1:" + PORT;
const sleep = ms => new Promise(r => setTimeout(r, ms));
const boot = async () => { try { return (await (await fetch(BASE + "/server-info")).json()).boot; } catch (e) { return null; } };
const restarted = async (before) => {
  for (let i = 0; i < 300; i++) { const b = await boot(); if (b && b !== before) return b; await sleep(100); }
  throw new Error("the server didn't start again after the restore");
};
const scanned = async (token) => {
  for (let i = 0; i < 600; i++) {
    try { const s = (await (await fetch(BASE + "/api/status", { headers: { Authorization: "Bearer " + token } })).json()).scan; if (s && s.last && !s.running) return; } catch (e) { /* starting */ }
    await sleep(100);
  }
  throw new Error("the scan didn't end");
};

// Every release whose backups are kept, oldest first.
const releases = fs.readdirSync(kept.DIR).filter(n => /^mandarin-backup-.*\.json$/.test(n)).sort()
  .map(n => JSON.parse(fs.readFileSync(path.join(kept.DIR, n), "utf8")));

async function restoreOn(file, parts, passphrase) {
  const lib = makeLibrary();
  const srv = createServer({ port: PORT, musicDir: lib.music, dataDir: lib.data, serverIp: "127.0.0.1", sonosHosts: [], upnpMulticast: false, identify: false });
  const ctx = await srv.start();
  const token = await signIn(BASE, { username: "newbox", password: "the new box's own password" });
  await scanned(token);
  const boot0 = await boot();
  const headers = { Authorization: "Bearer " + token, "Content-Type": "application/gzip" };
  if (passphrase) headers["X-Mandarin-Passphrase"] = Buffer.from(passphrase, "utf8").toString("base64");
  const r = await fetch(BASE + "/api/backup/restore?parts=" + parts.join(","), { method: "POST", headers, body: fs.readFileSync(path.join(kept.DIR, file)) });
  const answer = await r.json();
  return { srv, ctx, lib, token, boot0, status: r.status, answer };
}

const keys = (ctx, table) => ctx.db.raw.prepare(`SELECT key FROM ${table} ORDER BY key`).all().map(x => x.key);

test("kept backups: 1.3.8's, and this release's own (made on its release branch with test/backup-releases-make.js)", () => {
  assert.ok(releases.some(r => r.version === "1.3.8"), "test/golden/backups holds 1.3.8's");
  const version = require("../package.json").version;
  assert.ok(releases.some(r => r.version === version),
    `test/golden/backups holds none from ${version}: build the server and run node test/backup-releases-make.js server/bin/mandarin-server`);
});

for (const held of releases) {
  test(`a backup of the server's parts made by ${held.version} restores here`, { skip, timeout: 60000 }, async () => {
    const { srv, ctx, lib, boot0, status, answer } = await restoreOn(`mandarin-backup-${held.version}-parts.tar.gz`, ["settings", "devices", "collection", "keys", "page"]);
    try {
      assert.equal(status, 200, JSON.stringify(answer));
      assert.equal(answer.version, held.version, "the backup says who made it");
      assert.deepEqual(answer.restored.sort(), ["collection", "devices", "keys", "page", "settings", "tailscale"]);
      assert.deepEqual(answer.page, kept.PAGE);
      for (const [k, v] of Object.entries(Object.assign({}, kept.SETTINGS, kept.KEYS))) assert.deepEqual(ctx.db.setting(k), v, k);
      assert.deepEqual(keys(ctx, "favourites"), held.favourites);
      assert.deepEqual(keys(ctx, "listen_later"), held.listenLater);
      assert.deepEqual(ctx.db.raw.prepare("SELECT name, settings FROM audio_devices WHERE id = ?").get(kept.DEVICE.id), { name: kept.DEVICE.name, settings: kept.DEVICE.settings });
      assert.equal(fs.readFileSync(path.join(lib.data, "tailscale", "tailscaled.state"), "utf8"), kept.TAILSCALE);
      await restarted(boot0);
      assert.deepEqual(keys(ctx, "favourites"), held.favourites, "kept over the restart");
    } finally { await srv.stop(); }
  });

  test(`the whole database, sealed, made by ${held.version} restores here`, { skip, timeout: 90000 }, async () => {
    const { srv, ctx, lib, boot0, status, answer } = await restoreOn(`mandarin-backup-${held.version}-database.tar.gz`, ["database"], kept.PASSPHRASE);
    try {
      assert.equal(status, 200, JSON.stringify(answer));
      assert.deepEqual(answer.restored.sort(), ["database", "tailscale"], "the sealed keys bring the Tailscale identity");
      assert.equal(fs.readFileSync(path.join(lib.data, "tailscale", "tailscaled.state"), "utf8"), kept.TAILSCALE);
      await restarted(boot0);
      ctx.db.close();
      // This box's own account, still signed in with its own password.
      const token = await signIn(BASE, { username: "newbox", password: "the new box's own password", create: false });
      await scanned(token);
      assert.deepEqual(keys(ctx, "favourites"), held.favourites);
      assert.deepEqual(keys(ctx, "listen_later"), held.listenLater);
      assert.equal(ctx.db.raw.prepare("SELECT COUNT(*) AS n FROM plays").get().n, held.plays, "the play history");
      for (const [k, v] of Object.entries(Object.assign({}, kept.SETTINGS, kept.KEYS))) assert.deepEqual(ctx.db.setting(k), v, k);
      assert.equal(ctx.db.raw.prepare("SELECT name FROM audio_devices WHERE id = ?").get(kept.DEVICE.id).name, kept.DEVICE.name);
      const albums = await fetch(BASE + "/api/library/albums", { headers: { Authorization: "Bearer " + token } });
      assert.equal(albums.status, 200);
      assert.equal(ctx.db.raw.prepare("SELECT COUNT(*) AS n FROM albums").get().n, held.albums, "the library, scanned from this box's music");
    } finally { await srv.stop(); }
  });
}
