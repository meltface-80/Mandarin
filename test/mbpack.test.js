"use strict";
/*
 * The MusicBrainz pack (v0.6.4): tools/mbpack/build.js turns a MusicBrainz
 * data dump into one SQLite file of the releases with a barcode, and the
 * server (Identify/Pack.cs; lib/identify/mbpack.js until v0.8.50) answers the
 * scan's barcode and release questions from it, as musicbrainz.org would —
 * read here through `mandarin-server score` { fn: "mbpack" }, kept up to date
 * through the server's Settings routes. A dump of a few rows, written in the
 * dump's own COPY text, escapes and \N included.
 */
const ports = require("./ports");
const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { build, columnsFrom, field, codeOf } = require("../tools/mbpack/build");
const { FakeMusicBrainz } = require("./fake-musicbrainz");
const { createServer, built: notBuilt } = require("./server");
const { score, scoreAsync } = require("./score");

const rules = notBuilt();
/* The pack format this server reads. */
const FORMAT = rules ? 0 : score({ fn: "mbpack" }).format;

const { writeDump, G } = require("./mbpack-dump");

test("COPY text fields and barcodes", () => {
  assert.equal(field("\\N"), null);
  assert.equal(field("a\\tb\\\\c\\nd"), "a\tb\\c\nd");
  assert.equal(field("\\x41\\101"), "AA");
  assert.equal(codeOf("0081227934019"), codeOf("081227934019"));
  assert.equal(codeOf("none"), null);
  const cols = columnsFrom("CREATE TABLE release_country ( -- replicate (verbose)\n  release INTEGER NOT NULL, -- PK\n  country INTEGER,\n  CHECK (x > 0)\n);\n");
  assert.deepEqual(cols.release_country, ["release", "country"]);
});

test("the pack's artists: each one a release credits, by its names and aliases, and each packed release's credited artists (item 560)", async () => {
  const Database = require("better-sqlite3");
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "mbpack-"));
  writeDump(dir);
  const out = path.join(dir, "mbpack.sqlite");
  const r = await build({ dump: dir, out });
  assert.equal(r.artists, 3, "Yes, Paul Simon, Art Garfunkel: Steven Wilson (a track's alone) and Nobody left out");
  const db = new Database(out, { readonly: true });
  const hex = b => Buffer.from(b).toString("hex");
  const artists = db.prepare("SELECT id, gid, name, note, releases FROM artists ORDER BY id").all();
  assert.deepEqual(artists.map(a => [a.id, a.name, a.note, a.releases]),
    [[31, "Yes", "UK progressive rock band", 3], [33, "Paul Simon", null, 1], [34, "Art Garfunkel", null, 1]], "how many releases credit each");
  assert.equal(hex(artists[0].gid), G(31).replace(/-/g, ""));
  const named = n => db.prepare("SELECT artist FROM artist_names WHERE name = ?").pluck().all(n);
  assert.deepEqual(named("yes"), [31], "found by its name whatever the case, its alias \"YES\" not listed twice");
  assert.deepEqual(named("Paul Frederic Simon"), [33], "by an alias");
  assert.deepEqual(named("No One"), [], "an artist not kept has no names");
  assert.deepEqual(db.prepare("SELECT rel, pos, artist FROM release_artists ORDER BY rel, pos").raw().all(), [[100, 0, 31], [101, 0, 31]],
    "the packed releases' artists (Simon & Garfunkel's has no barcode: not packed)");
  assert.equal(db.prepare("SELECT value FROM meta WHERE key = 'artists'").pluck().get(), "3");
  db.close();
});

test("the pack: built from a dump, read by the scan", { skip: rules }, async (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "mbpack-"));
  writeDump(dir);
  const out = path.join(dir, "mbpack.sqlite");
  const r = await build({ dump: dir, out });
  assert.equal(r.releases, 2, "the two releases with a barcode (an empty one is none)");
  // musicbrainz.org, for what the pack hasn't.
  const mb = await new FakeMusicBrainz([{ id: "x", title: "Something Else", artist: "Someone", barcode: "999", tracks: [["One", 100]] },
    { id: G(102), title: "Tales From Topographic Oceans", artist: "Yes", tracks: [["Not packed", 1]] }]).start();
  t.after(() => mb.stop());
  const p = await scoreAsync({ fn: "mbpack", file: out, barcodes: ["0081227934019", "081227934019", "81227934019", "0075679082424", "123"],
    releases: [G(100), G(101), G(102)], mb: mb.baseUrl,
    artists: ["Yes", "yes", "Paul Frederic Simon", "Steven Wilson", ""], leads: ["0081227934019", "075679082424", "123"],
    // The scan's MusicBrainz, the pack first.
    first: [{ barcode: "081227934019" }, { release: G(100) }, { barcode: "999" }, { release: G(102) }, { search: ["Tales From Topographic Oceans", "Yes"] }] });
  assert.equal(p.opened, true);
  assert.equal(p.info.releases, 2);
  // Both forms of the barcode find it.
  for (let i = 0; i < 3; i++) assert.deepEqual(p.barcodes[i].map(f => f.mbid), [G(100)], String(i));
  assert.deepEqual(p.barcodes[3].map(f => f.mbid), [G(101)]);
  assert.deepEqual(p.barcodes[4], []);

  const [rel, old, none] = p.releases;
  assert.equal(rel.title, "Tales From Topographic Oceans");
  // Its act's id from the pack (item 560): identify files the album under it without asking musicbrainz.org.
  assert.equal(rel.artist_mbid, G(31));
  assert.equal(rel.artist_note, "UK progressive rock band");
  assert.deepEqual(p.artists, [{ mbid: G(31), note: "UK progressive rock band" }, { mbid: G(31), note: "UK progressive rock band" },
    { mbid: G(33), note: null }, null, null], "by name, case aside, or alias; Steven Wilson isn't on a release");
  assert.deepEqual(p.leads, [G(31), G(31), null], "a barcode's lead act, either form of it");
  assert.equal(rel.group_mbid, G(10));
  assert.equal(rel.group_note, "Steven Wilson remix");
  assert.equal(rel.edition, "2016\tremix");
  assert.equal(rel.type, "Album + Remix");
  assert.equal(rel.release_date, "2016-10-21");
  assert.equal(rel.country, "GB", "the earliest release event's");
  assert.equal(rel.discs, 2);
  assert.deepEqual(rel.tracks, [
    { disc: 1, no: 1, title: "Dance of the Dawn", artist: "Steven Wilson", length: 60 },
    { disc: 1, no: 2, title: "The Revealing Science of God", artist: "", length: 1221 },
    { disc: 2, no: 1, title: "The Ancient", artist: "", length: 1100 },
    { disc: 2, no: 2, title: "Ritual", artist: "", length: null }]);
  // The group's first date is its earliest release's, packed or not.
  assert.equal(old.year, 1973);
  assert.equal(old.date, "1973-12-07");
  assert.equal(old.release_year, 1989);
  assert.equal(none, null, "no barcode, not packed");
  // Scored as a release from musicbrainz.org would be.
  const input = { title: "Tales From Topographic Oceans", artist: "Yes", year: 2016, tracks: rel.tracks.map(t => ({ title: t.title, length: t.length || 600, disc: t.disc, no: t.no })) };
  assert.ok(score({ fn: "scorecall", calls: [["distance", input, rel]] }).results[0].distance < 0.2);

  // What the pack has, from it; the rest from musicbrainz.org.
  const [byPack, fromPack, byMb, fromMb, searched] = p.first;
  assert.deepEqual(byPack.map(f => f.mbid), [G(100)]);
  assert.equal(fromPack.from_pack, true);
  assert.deepEqual(byMb.map(f => f.mbid), ["x"], "not in the pack: musicbrainz.org");
  assert.equal(fromMb.mbid, G(102));
  assert.equal(fromMb.from_pack, undefined);
  // Searched by its title and artist in the pack's index (item 560b), not on musicbrainz.org.
  assert.deepEqual(searched.map(f => [f.mbid, f.track_count, f.score]).sort(), [[G(100), 4, 100], [G(101), 1, 100]]);
  const asked = mb.requests.map(u => decodeURIComponent(u));
  assert.equal(asked.length, 2, JSON.stringify(asked));
  assert.ok(/barcode:999/.test(asked[0]) && asked[1].startsWith("/ws/2/release/" + G(102)), JSON.stringify(asked));
  assert.equal(score({ fn: "mbpack", file: path.join(dir, "none.sqlite") }).opened, false);
  fs.rmSync(dir, { recursive: true, force: true });
});

test("the pack from Settings: what's published (and a newer one), downloaded, kept in another folder (or the one MBPACK_DIR sets), removed — a bad download, or a folder that has gone, said", { skip: rules, timeout: 120000 }, async () => {
  const http = require("http");
  const zlib = require("zlib");
  const crypto = require("crypto");
  const { signIn } = require("./auth-helper");
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "mbpack-api-"));
  const dumpDir = path.join(dir, "dump"); fs.mkdirSync(dumpDir);
  writeDump(dumpDir);
  const built = path.join(dir, "built.sqlite");
  await build({ dump: dumpDir, out: built });
  const gz = zlib.gzipSync(fs.readFileSync(built));
  const desc = { format: FORMAT, built: "2026-10-01T00:00:00Z", releases: "2", file: `mbpack-${FORMAT}.sqlite.gz`, gz_size: gz.length, size: fs.statSync(built).size, sha256: crypto.createHash("sha256").update(gz).digest("hex") };
  let served = gz;
  const pub = http.createServer((req, res) => {
    if (req.url.endsWith(".json")) return res.end(JSON.stringify(desc));
    if (req.url.endsWith(".gz")) return res.end(served);
    res.statusCode = 404; res.end();
  });
  await new Promise(r => pub.listen(0, "127.0.0.1", r));
  const music = path.join(dir, "music"), data = path.join(dir, "data");
  fs.mkdirSync(music); fs.mkdirSync(data);
  const port = ports.port(), base = "http://127.0.0.1:" + port;
  const options = { port, musicDir: music, dataDir: data, serverIp: "127.0.0.1", sonosHosts: [], upnpMulticast: false, mbpackUrl: `http://127.0.0.1:${pub.address().port}` };
  let srv = createServer(options);
  const ctx = await srv.start();
  let token = await signIn(base);
  const api = async (p, body) => {
    const r = await fetch(base + "/api/" + p, body ? { method: "POST", headers: { "Content-Type": "application/json", Authorization: "Bearer " + token }, body: JSON.stringify(body) } : { headers: { Authorization: "Bearer " + token } });
    return Object.assign({ status: r.status }, await r.json());
  };
  const until = async (fn, ms = 20000) => {
    const t0 = Date.now();
    for (;;) { const v = await fn(); if (v || Date.now() - t0 > ms) return v; await new Promise(r => setTimeout(r, 100)); }
  };
  try {
    // The pack is kept by the C# server (v0.8.19).
    const h = await fetch(base + "/api/identify/pack", { headers: { Authorization: "Bearer " + token } });
    assert.equal(h.headers.get("x-mandarin-answered"), "C#", "the pack is the C# server's");
    let s = await api("identify/pack");
    assert.equal(s.installed, null);
    assert.equal(s.dir, path.resolve(data));
    assert.equal(s.dir_fixed, false);
    assert.equal(s.dir_problem, null);
    assert.ok(s.free > 0);
    // What's published, asked in the background.
    await api("identify/pack?check=1");
    s = await until(async () => { const j = await api("identify/pack"); return j.latest && !j.checking && j; });
    assert.ok(s, "what's published, read");
    assert.deepEqual([s.latest.built, s.latest.releases, s.latest.gz_size], [desc.built, 2, gz.length]);
    assert.equal(s.check_error, null);

    // Downloaded, checked, put in place.
    s = await api("identify/pack/download", {});
    assert.ok(s.job && ["checking", "downloading", "done"].includes(s.job.phase), JSON.stringify(s.job));
    s = await until(async () => { const j = await api("identify/pack"); return j.job && (j.job.phase === "done" || j.job.error) && j; });
    assert.deepEqual([s.job.phase, s.job.error, s.job.done], ["done", null, gz.length]);
    assert.equal(s.installed.releases, 2);
    assert.equal(s.newer, false, "built after the one published");
    assert.ok(fs.existsSync(path.join(data, "mbpack.sqlite")));

    // Kept in another folder: moved there, read there; one that isn't there is refused.
    const other = path.join(dir, "elsewhere"); fs.mkdirSync(other);
    const bad = await api("identify/pack/folder", { dir: path.join(dir, "missing") });
    assert.equal(bad.status, 400);
    assert.match(bad.error, /Can't write/);
    s = await api("identify/pack/folder", { dir: other });
    assert.equal(s.status, 200, JSON.stringify(s));
    assert.equal(s.dir, other);
    assert.ok(fs.existsSync(path.join(other, "mbpack.sqlite")));
    assert.ok(!fs.existsSync(path.join(data, "mbpack.sqlite")));
    assert.equal(s.installed.releases, 2);
    s = await api("identify/pack/folder", { dir: null });
    assert.equal(s.dir, path.resolve(data));
    assert.ok(fs.existsSync(path.join(data, "mbpack.sqlite")));

    // A newer one published is seen: asked again before each download (the background check
    // keeps to once in ten minutes), and newer than the one here, which was built from its dump.
    desc.built = "2099-01-01T00:00:00Z";
    await api("identify/pack/download", {});
    s = await until(async () => { const j = await api("identify/pack"); return j.job && (j.job.phase === "done" || j.job.error) && j; });
    assert.deepEqual([s.job.error, s.latest.built, s.newer], [null, desc.built, true]);

    // Removed.
    s = await api("identify/pack/remove", {});
    assert.equal(s.installed, null);
    assert.ok(!fs.existsSync(path.join(data, "mbpack.sqlite")));

    // A download that doesn't match its checksum is thrown away.
    served = Buffer.from(gz); served[served.length - 1] ^= 1;
    await api("identify/pack/download", {});
    s = await until(async () => { const j = await api("identify/pack"); return j.job && (j.job.phase === "done" || j.job.error) && j; });
    assert.match(String(s.job.error), /checksum|unexpected end|incorrect|invalid/i);
    assert.equal(s.installed, null);
    assert.ok(!fs.existsSync(path.join(data, "mbpack.sqlite.download")));

    // A chosen folder that has gone (a container started without its mount):
    // said in words, before any download, not an ENOENT from it.
    served = gz;
    ctx.db.setSetting("mbpack_dir", path.join(dir, "gone"));
    assert.match((await api("identify/pack")).dir_problem, /gone isn't there/);
    await api("identify/pack/download", {});
    s = await until(async () => { const j = await api("identify/pack"); return j.job && j.job.error && j; });
    assert.match(String(s.job.error), /isn't there/);
    ctx.db.setSetting("mbpack_dir", null);
    assert.equal((await api("identify/pack")).dir_problem, null);

    // MBPACK_DIR on the server decides, and can't be changed from Settings.
    await srv.stop();
    srv = createServer(Object.assign({ mbpackDir: other }, options));
    await srv.start();
    token = await signIn(base);
    s = await api("identify/pack");
    assert.deepEqual([s.dir, s.dir_fixed], [other, true]);
    const refused = await api("identify/pack/folder", { dir: data });
    assert.equal(refused.status, 409);
    assert.match(refused.error, /MBPACK_DIR/);
  } finally {
    await srv.stop();
    pub.close();
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
