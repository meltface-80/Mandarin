"use strict";
/*
 * A release's own backups, kept for test/backup-releases.test.js (item 549): a backup made by an older Mandarin must
 * restore on every later one. Run with that release's server (built from its tag):
 *   git worktree add /tmp/r v1.3.8 && (cd /tmp/r && ./server/build.sh)
 *   node test/backup-releases-make.js /tmp/r/server/bin/mandarin-server
 * It starts that server on the test library, gives it an account, a collection, settings, a player, a play, a device's
 * page settings and a Tailscale identity, and writes two of its backups to test/golden/backups/:
 *   mandarin-backup-<version>-parts.tar.gz      settings, devices, collection, keys (and the page's, the Tailscale identity)
 *   mandarin-backup-<version>-database.tar.gz   the whole database too, sealed with PASSPHRASE
 * and beside them mandarin-backup-<version>.json: what each holds, for the test to find again after the restore.
 * Each release adds its own; none is ever changed or taken out.
 */
const fs = require("fs");
const path = require("path");
const { makeLibrary } = require("./fixtures");
const { signIn, reauth } = require("./auth-helper");
const { start } = require("./server");
const ports = require("./ports");

const DIR = path.join(__dirname, "golden", "backups");
const PASSPHRASE = "a passphrase for the kept backups";
// What every kept backup holds, set the same way by each release (the test checks these after restoring).
const SETTINGS = { smartPicksHour: 7, waveformEnabled: true, homeRows: ["random", "recent"] };
const KEYS = { fanartKey: "kept-fanart-key" };
const DEVICE = { id: "uuid:kept-wiim", name: "Lounge", settings: '{"mode":"x2"}' };
const PAGE = { "rra-ui-text": "1.25" };
const TAILSCALE = "node-key-of-the-kept-backup";

async function scanned(base, token) {
  for (let i = 0; i < 600; i++) {
    try {
      const s = (await (await fetch(base + "/api/status", { headers: { Authorization: "Bearer " + token } })).json()).scan;
      if (s && s.last && !s.running) return;
    } catch (e) { /* not answering yet */ }
    await new Promise(r => setTimeout(r, 100));
  }
  throw new Error("the first scan didn't end");
}

async function make(bin) {
  const port = ports.port(), base = "http://127.0.0.1:" + port;
  const lib = makeLibrary();
  const srv = await start({ port, musicDir: lib.music, dataDir: lib.data, env: { TRUSTED_PROXIES: "127.0.0.1,::1" }, bin });
  try {
    const version = (await (await fetch(base + "/server-info")).json()).version;
    const token = await signIn(base);
    await scanned(base, token);
    const H = { Authorization: "Bearer " + token, "Content-Type": "application/json" };
    await reauth(base, token);
    const db = new (require("better-sqlite3"))(path.join(lib.data, "musicd.db"));
    const albums = db.prepare("SELECT id, title FROM albums ORDER BY id").all();
    // A favourite and an album to listen to later, as the page marks them (each kept by the album's own identity).
    for (const [p, id] of [["/api/favourites", albums[0].id], ["/api/listen-later", albums[1].id]]) {
      const r = await fetch(base + p, { method: "POST", headers: H, body: JSON.stringify({ offset: id, on: true }) });
      if (r.status !== 200) throw new Error(p + " refused: " + r.status);
    }
    const favourites = db.prepare("SELECT key FROM favourites ORDER BY key").all().map(r => r.key);
    const listenLater = db.prepare("SELECT key FROM listen_later ORDER BY key").all().map(r => r.key);
    const set = (k, v) => db.prepare("INSERT INTO settings(key, value) VALUES(?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value").run(k, JSON.stringify(v));
    for (const [k, v] of Object.entries(Object.assign({}, SETTINGS, KEYS))) set(k, v);
    db.prepare(`INSERT INTO audio_devices(id, kind, network_name, name, settings, first_seen, last_seen) VALUES(?, 'upnp', 'WiiM Pro', ?, ?, 1, 1)`)
      .run(DEVICE.id, DEVICE.name, DEVICE.settings);
    db.prepare("INSERT INTO plays(album_id, track_id, title, artist, album, zone, ts) VALUES(?,?,?,?,?,?,?)").run(albums[0].id, 1, "Song 1", "Artist A", albums[0].title, DEVICE.name, 1700000000000);
    db.close();
    fs.mkdirSync(path.join(lib.data, "tailscale"), { recursive: true });
    fs.writeFileSync(path.join(lib.data, "tailscale", "tailscaled.state"), TAILSCALE);

    const backup = async (body) => {
      const r = await fetch(base + "/api/backup/file", { method: "POST", headers: H, body: JSON.stringify(body) });
      if (r.status !== 200) throw new Error("backup refused: " + r.status + " " + await r.text());
      return Buffer.from(await r.arrayBuffer());
    };
    fs.mkdirSync(DIR, { recursive: true });
    const name = "mandarin-backup-" + version;
    fs.writeFileSync(path.join(DIR, name + "-parts.tar.gz"), await backup({ include: ["settings", "devices", "collection", "keys"], page: PAGE }));
    fs.writeFileSync(path.join(DIR, name + "-database.tar.gz"),
      await backup({ include: ["settings", "devices", "collection", "keys", "database"], passphrase: PASSPHRASE }));
    const held = { version, favourites, listenLater, plays: 1, albums: albums.length };
    fs.writeFileSync(path.join(DIR, name + ".json"), JSON.stringify(held, null, 2) + "\n");
    console.log("written: " + name + " (-parts, -database, .json) in " + path.relative(process.cwd(), DIR));
  } finally { await srv.stop(); }
}

module.exports = { DIR, PASSPHRASE, SETTINGS, KEYS, DEVICE, PAGE, TAILSCALE };

if (require.main === module) {
  const bin = process.argv[2];
  if (!bin) { console.error("usage: node test/backup-releases-make.js <a release's mandarin-server>"); process.exit(2); }
  make(bin).catch(e => { console.error(e); process.exit(1); });
}
