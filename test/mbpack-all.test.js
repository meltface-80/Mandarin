"use strict";
/*
 * The MusicBrainz pack of every release (item 560b): not only those with a barcode, each by its title's words
 * (tools/mbpack/words.js), so an album whose files carry no barcode is found on this machine by its title and artist,
 * its other pressings too, and musicbrainz.org (one request a second for the whole server, and kept busy enough by a
 * library being identified to turn requests away all night) is asked only for what the pack hasn't. Too big for one
 * file on GitHub, it is published in parts (tools/mbpack/manifest.js) the server puts together as it downloads them;
 * the releases with a barcode alone (tools/mbpack/barcoded.js) go on being published as one file for servers before.
 */
const ports = require("./ports");
const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { build } = require("../tools/mbpack/build");
const { wordsKey } = require("../tools/mbpack/words");
const { barcoded } = require("../tools/mbpack/barcoded");
const { manifest } = require("../tools/mbpack/manifest");
const { writeDump, G } = require("./mbpack-dump");
const { FakeMusicBrainz } = require("./fake-musicbrainz");
const { createServer, built: notBuilt } = require("./server");
const { score, scoreAsync } = require("./score");

const rules = notBuilt();
const TITLES = ["The Wall", "wall, the", "THE WALL!", "Björk — Début", "Ágætis byrjun", "東京事変 / 大人", "Ⅱ", "ﬁve", "İstanbul",
  "AC/DC", "", "   ", "Greatest Hits  Vol. 2", "Tales From Topographic Oceans", "tales from topographic oceans (remaster)"];

test("a title's key: its words folded and sorted, each once; the server makes the same", { skip: rules }, () => {
  assert.equal(wordsKey("The Wall"), "the wall");
  assert.equal(wordsKey("wall, the"), wordsKey("THE WALL!"), "any order, any case, no punctuation");
  assert.equal(wordsKey("Björk — Début"), "bjork debut", "accents off");
  assert.equal(wordsKey("Ⅱ"), "ii", "compatibility forms folded");
  assert.equal(wordsKey("Yes yes YES"), "yes", "each word once");
  assert.equal(wordsKey(""), "");
  assert.deepEqual(score({ fn: "mbpack", words: TITLES }).words, TITLES.map(wordsKey), "the server's key, word for word");
});

test("every release packed, each by its title's words; the barcoded pack made from it; published in parts", async () => {
  const Database = require("better-sqlite3");
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "mbpack-all-"));
  try {
    writeDump(dir);
    const all = path.join(dir, "all.sqlite");
    const r = await build({ dump: dir, out: all, all: true });
    assert.equal(r.releases, 4, "with a barcode or without");
    let db = new Database(all, { readonly: true });
    const meta = k => db.prepare("SELECT value FROM meta WHERE key = ?").pluck().get(k);
    assert.deepEqual([meta("releases"), meta("barcodes_only"), meta("title_index")], ["4", "0", "1"]);
    assert.deepEqual(db.prepare("SELECT key, rel FROM title_words ORDER BY rel").raw().all(), [
      ["from oceans tales topographic", 100], ["from oceans tales topographic", 101], ["from oceans tales topographic", 102],
      ["bridge over troubled water", 103]]);
    assert.deepEqual(db.prepare("SELECT rel FROM release_artists ORDER BY rel, pos").pluck().all(), [100, 101, 102, 103, 103], "every release's artists");
    db.close();

    // The releases with a barcode alone, for a server before item 560b: as the pack was.
    const bar = path.join(dir, "barcoded.sqlite");
    assert.deepEqual(barcoded({ from: all, out: bar }), { releases: 2 });
    db = new Database(bar, { readonly: true });
    assert.deepEqual(db.prepare("SELECT id FROM releases ORDER BY id").pluck().all(), [100, 101]);
    assert.deepEqual(db.prepare("SELECT id FROM groups ORDER BY id").pluck().all(), [10, 11], "Simon & Garfunkel's group gone with its release");
    assert.deepEqual(db.prepare("SELECT DISTINCT rel FROM release_artists ORDER BY rel").pluck().all(), [100, 101]);
    assert.equal(db.prepare("SELECT 1 FROM sqlite_master WHERE name = 'title_words'").get(), undefined, "no index");
    assert.deepEqual([meta("releases"), meta("barcodes_only"), meta("title_index")], ["2", "1", undefined]);
    db.close();

    // In parts: named in order, the checksum the whole gzip's; parts that don't make it up are refused.
    const gz = path.join(dir, "all.sqlite.gz");
    const bytes = require("zlib").gzipSync(fs.readFileSync(all));
    fs.writeFileSync(gz, bytes);
    const half = Math.floor(bytes.length / 2);
    fs.writeFileSync(path.join(dir, "p.part1"), bytes.subarray(half));
    fs.writeFileSync(path.join(dir, "p.part0"), bytes.subarray(0, half));
    const m = manifest({ pack: all, gz, parts: path.join(dir, "p.part") });
    assert.deepEqual([m.parts, m.file, m.gz_size, m.releases, m.barcodes_only], [["p.part0", "p.part1"], undefined, bytes.length, "4", "0"]);
    assert.equal(m.sha256, require("crypto").createHash("sha256").update(bytes).digest("hex"));
    fs.writeFileSync(path.join(dir, "p.part2"), "x");
    assert.throws(() => manifest({ pack: all, gz, parts: path.join(dir, "p.part") }), /the parts come to/);
    assert.equal(manifest({ pack: bar, gz }).file, "all.sqlite.gz", "one file: named");
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test("identify searches the pack by title and artist, and finds a record's other pressings there; the rest on musicbrainz.org", { skip: rules }, async (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "mbpack-all-"));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  writeDump(dir);
  const all = path.join(dir, "all.sqlite"), bar = path.join(dir, "barcoded.sqlite");
  await build({ dump: dir, out: all, all: true });
  barcoded({ from: all, out: bar });
  const mb = await new FakeMusicBrainz([{ id: "x", title: "Bridge Over Troubled Water", artist: "Someone Else", tracks: [["One", 100]], group: { id: G(11) } }]).start();
  t.after(() => mb.stop());
  const asked = () => mb.requests.map(u => decodeURIComponent(u));

  const p = await scoreAsync({ fn: "mbpack", file: all, mb: mb.baseUrl, first: [
    { search: ["bridge over troubled water", "Simon & Garfunkel"] },   // no barcode: found in the pack all the same
    { search: ["Bridge Over Troubled Water", "Garfunkel"] },           // the credit holds the artist asked for
    { search: ["Tales From Topographic Oceans", ""] },                 // no artist trusted: every pressing by its title
    { group: G(11) },                                                  // the record's other pressings
    { release: G(103) }] });
  const [exact, part, untrusted, group, rel] = p.first;
  assert.deepEqual(exact.map(f => [f.mbid, f.title, f.artist, f.year, f.score]), [[G(103), "Bridge Over Troubled Water", "Simon & Garfunkel", 1970, 100]]);
  assert.deepEqual(part.map(f => [f.mbid, f.score]), [[G(103), 90]]);
  assert.deepEqual(untrusted.map(f => f.mbid).sort(), [G(100), G(101), G(102)]);
  assert.deepEqual(group.map(f => [f.mbid, f.track_count]).sort(), [[G(101), 1], [G(102), 1]]);
  assert.equal(rel.from_pack, true);
  assert.equal(rel.artist_mbid, G(33), "its act's id from the pack, though it has no barcode");
  assert.deepEqual(asked(), [], "musicbrainz.org asked nothing");

  // Another artist's, a loose search (its words with others besides), and a pack of the barcoded alone: musicbrainz.org.
  const q = await scoreAsync({ fn: "mbpack", file: all, mb: mb.baseUrl, first: [{ search: ["Bridge Over Troubled Water", "Someone Else"] },
    { search: ["Bridge Over Troubled Water", "", true] }] });
  assert.deepEqual(q.first[0].map(f => f.mbid), ["x"]);
  assert.equal(asked().length, 2, JSON.stringify(asked()));
  assert.match(asked()[1], /release:\(Bridge AND Over AND Troubled AND Water\)/);
  const b = await scoreAsync({ fn: "mbpack", file: bar, mb: mb.baseUrl, first: [{ group: G(11) }, { search: ["Tales From Topographic Oceans", "Yes"] }] });
  assert.ok(asked()[2].startsWith("/ws/2/release-group/" + G(11)), "a barcoded pack can't say a record's every pressing: " + JSON.stringify(asked()));
  assert.deepEqual(b.first[0].map(f => f.mbid), ["x"]);
  assert.equal(asked().length, 4, "nor search: it has no index");
  assert.deepEqual(b.first[1].map(f => f.mbid), [], "musicbrainz.org has none");
});

test("the pack of every release from Settings: downloaded in parts as one; it replaces a barcoded one built the same day", { skip: rules, timeout: 120000 }, async () => {
  const http = require("http");
  const zlib = require("zlib");
  const crypto = require("crypto");
  const { signIn } = require("./auth-helper");
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "mbpack-parts-"));
  const dumpDir = path.join(dir, "dump"); fs.mkdirSync(dumpDir);
  writeDump(dumpDir);
  const all = path.join(dir, "all.sqlite"), bar = path.join(dir, "barcoded.sqlite");
  await build({ dump: dumpDir, out: all, all: true });
  barcoded({ from: all, out: bar });
  const FORMAT = score({ fn: "mbpack" }).format;
  const built = "2026-10-01T00:00:00Z";
  const sha = b => crypto.createHash("sha256").update(b).digest("hex");
  const barGz = zlib.gzipSync(fs.readFileSync(bar)), allGz = zlib.gzipSync(fs.readFileSync(all));
  const third = Math.ceil(allGz.length / 3);
  const files = { [`mbpack-${FORMAT}.sqlite.gz`]: barGz };
  for (let i = 0; i < 3; i++) files[`mbpack-${FORMAT}-all.sqlite.gz.part${i}`] = allGz.subarray(i * third, (i + 1) * third);
  const legacy = { format: FORMAT, built, releases: "2", barcodes_only: "1", file: `mbpack-${FORMAT}.sqlite.gz`, gz_size: barGz.length, size: fs.statSync(bar).size, sha256: sha(barGz) };
  const every = { format: FORMAT, built, releases: "4", barcodes_only: "0", parts: [0, 1, 2].map(i => `mbpack-${FORMAT}-all.sqlite.gz.part${i}`),
    gz_size: allGz.length, size: fs.statSync(all).size, sha256: sha(allGz) };
  let published = false;
  const got = [];
  const pub = http.createServer((req, res) => {
    const name = req.url.slice(1);
    got.push(name);
    if (name === `mbpack-${FORMAT}-all.json` && published) return res.end(JSON.stringify(every));
    if (name === `mbpack-${FORMAT}.json`) return res.end(JSON.stringify(legacy));
    if (files[name]) return res.end(files[name]);
    res.statusCode = 404; res.end();
  });
  await new Promise(r => pub.listen(0, "127.0.0.1", r));
  const music = path.join(dir, "music"), data = path.join(dir, "data");
  fs.mkdirSync(music); fs.mkdirSync(data);
  const port = ports.port(), base = "http://127.0.0.1:" + port;
  const srv = createServer({ port, musicDir: music, dataDir: data, serverIp: "127.0.0.1", sonosHosts: [], upnpMulticast: false, mbpackUrl: `http://127.0.0.1:${pub.address().port}` });
  await srv.start();
  const token = await signIn(base);
  const api = async (p, body) => {
    const r = await fetch(base + "/api/" + p, body ? { method: "POST", headers: { "Content-Type": "application/json", Authorization: "Bearer " + token }, body: JSON.stringify(body) } : { headers: { Authorization: "Bearer " + token } });
    return Object.assign({ status: r.status }, await r.json());
  };
  const downloaded = async () => {
    await api("identify/pack/download", {});
    for (let i = 0; i < 200; i++) { const j = await api("identify/pack"); if (j.job && (j.job.phase === "done" || j.job.error)) return j; await new Promise(r => setTimeout(r, 100)); }
    return api("identify/pack");
  };
  try {
    // Before the first pack of every release is published: the barcoded one, as before.
    let s = await downloaded();
    assert.deepEqual([s.job.error, s.installed.releases, s.newer], [null, 2, false]);
    assert.ok(got.includes(`mbpack-${FORMAT}-all.json`) && got.includes(`mbpack-${FORMAT}.sqlite.gz`), JSON.stringify(got));

    // Published: newer than the barcoded one here, though built the same day; fetched in its three parts, in order, as one.
    published = true;
    got.length = 0;
    s = await downloaded();
    assert.deepEqual([s.job.error, s.job.done, s.installed.releases], [null, allGz.length, 4]);
    assert.deepEqual(got.filter(n => n.includes(".part")), every.parts);
    assert.equal(s.newer, false, "every release here: nothing newer");
    assert.equal(s.latest.releases, 4);

    // A part that has been changed: the whole's checksum doesn't match, and the pack here stays.
    files[every.parts[1]] = Buffer.from(files[every.parts[1]]); files[every.parts[1]][5] ^= 1;
    s = await downloaded();
    assert.match(String(s.job.error), /checksum|invalid|incorrect|unexpected/i);
    assert.equal(s.installed.releases, 4);
  } finally {
    await srv.stop();
    pub.close();
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
