"use strict";
/*
 * Acts told apart by the MusicBrainz pack (item 560). Albums identified before item 330 keep a match naming the release
 * alone; each is filed under its act by the act's id (item 333). Where the pack carries the release's artists, that id
 * and MusicBrainz's word for the act are read from the pack, on this machine: musicbrainz.org (one request a second,
 * the whole server's) is never asked for them. Before item 560 every one of those releases was looked up again on the
 * web, all through a big library's first night.
 */
const ports = require("./ports");
const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { gen, haveFfmpeg } = require("./fixtures");
const { signIn } = require("./auth-helper");
const { createServer, built } = require("./server");
const { FakeMusicBrainz } = require("./fake-musicbrainz");
const { FakeITunes } = require("./fake-itunes");
const { build } = require("../tools/mbpack/build");

const skip = built() || (!haveFfmpeg() && "ffmpeg is not installed");
const NORWAY = "0ec8e7b7-5c26-4444-ac17-64670cf32609", ARGENTINA = "b2fa8093-6058-45ad-bdf1-e8d11c1ab2f2";
const REL_NORWAY = "11111111-0000-4000-8000-000000000001", REL_ARGENTINA = "11111111-0000-4000-8000-000000000002";
const PORT = ports.port(), B = "http://127.0.0.1:" + PORT;
const N = "\\N";

async function until(fn, ms = 60000, what = "") {
  const t0 = Date.now();
  for (;;) {
    const v = await Promise.resolve().then(fn).catch(() => null);
    if (v) return v;
    if (Date.now() - t0 > ms) throw new Error("timed out waiting" + (what ? " for " + what : ""));
    await new Promise(r => setTimeout(r, 150));
  }
}

function album(music, artist, title, year) {
  for (let i = 1; i <= 2; i++)
    gen(path.join(music, artist, title, `0${i}.flac`), { seconds: 1, freq: 300 + i * 50, tags: { title: `${title} ${i}`, artist, album_artist: artist, album: title, track: i, date: String(year) } });
}

/* A dump of the two Airbag releases, each credited to its own act, in MusicBrainz's COPY text. */
function writeDump(dir) {
  const t = (name, rows) => fs.writeFileSync(path.join(dir, name), rows.map(r => r.join("\t")).join("\n") + (rows.length ? "\n" : ""));
  t("artist_credit", [[1, "Airbag", 1, 1, "2000", 0, NORWAY], [2, "Airbag", 1, 1, "2000", 0, ARGENTINA]]);
  t("release_group_primary_type", [[1, "Album", N, 1, N, REL_NORWAY]]);
  t("release_group_secondary_type", []);
  t("release_group_secondary_type_join", []);
  t("release_status", [[1, "Official", N, 1, N, REL_NORWAY]]);
  t("iso_3166_1", []);
  t("medium_format", [[1, "CD", N, 0, 1982, "t", N, REL_NORWAY]]);
  t("release_group", [[10, "22222222-0000-4000-8000-000000000010", "Disconnected", 1, 1, "", 0, "2000"],
    [11, "22222222-0000-4000-8000-000000000011", "Libre", 2, 1, "", 0, "2000"]]);
  t("release", [[100, REL_NORWAY, "Disconnected", 1, 10, 1, N, N, N, "0000000000017", "", 0, -1, "2000"],
    [101, REL_ARGENTINA, "Libre", 2, 11, 1, N, N, N, "0000000000024", "", 0, -1, "2000"]]);
  t("release_country", []);
  t("release_unknown_country", [[100, 2016, N, N], [101, 2011, N, N]]);
  t("medium", [[500, 100, 1, 1, "", 0, "2000", 2, REL_NORWAY], [501, 101, 1, 1, "", 0, "2000", 2, REL_ARGENTINA]]);
  t("track", [[1, NORWAY, 1, 500, 1, "1", "Disconnected 1", 1, 1000, 0, "2000", "f"], [2, ARGENTINA, 2, 501, 1, "1", "Libre 1", 2, 1000, 0, "2000", "f"]]);
  const artist = (id, gid, note) => [id, gid, "Airbag", "Airbag", N, N, N, N, N, N, 2, N, N, note, 0, "2000", "f", N, N];
  t("artist", [artist(31, NORWAY, "Norwegian progressive rock band"), artist(32, ARGENTINA, "Argentine rock band")]);
  t("artist_alias", []);
  t("artist_credit_name", [[1, 0, 31, "Airbag", ""], [2, 0, 32, "Airbag", ""]]);
}

test("acts told apart by the MusicBrainz pack's artists, musicbrainz.org not asked (item 560)", { skip, timeout: 150000 }, async (t) => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "musicd-test-airbag-pack-"));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const music = path.join(root, "music"), data = path.join(root, "data"), dump = path.join(root, "dump");
  album(music, "Airbag", "Disconnected", 2016);
  album(music, "Airbag", "Libre", 2011);
  fs.mkdirSync(dump, { recursive: true });
  fs.mkdirSync(data, { recursive: true });
  writeDump(dump);
  await build({ dump, out: path.join(data, "mbpack.sqlite") });
  // MusicBrainz knows the releases too: only the pack should be read for them.
  const mb = await new FakeMusicBrainz([
    { id: REL_NORWAY, title: "Release Norway", artist: "Airbag", artistId: NORWAY, artistNote: "Norwegian progressive rock band", tracks: [["a", 1], ["b", 1]] },
    { id: REL_ARGENTINA, title: "Release Argentina", artist: "Airbag", artistId: ARGENTINA, artistNote: "Argentine rock band", tracks: [["a", 1], ["b", 1]] },
  ]).start();
  t.after(() => mb.stop && mb.stop());
  const itunes = await new FakeITunes([]).start();
  t.after(() => itunes.stop && itunes.stop());
  const srv = createServer({ port: PORT, musicDir: music, dataDir: data, serverIp: "127.0.0.1", sonosHosts: [], upnpMulticast: false,
    identify: true, identifyTickMs: 100, mbBaseUrl: mb.baseUrl, itunesBaseUrl: itunes.baseUrl });
  const ctx = await srv.start();
  t.after(() => srv.stop());
  const H = { Authorization: "Bearer " + await signIn(B), "Content-Type": "application/json" };
  const get = async p => (await fetch(B + "/api/" + p, { headers: H })).json();
  await until(async () => (await get("status")).index_count === 2, 60000, "the library");
  await fetch(B + "/api/identify/settings", { method: "POST", headers: H, body: JSON.stringify({ schedule: false }) });
  await until(async () => (await get("identify")).progress.checked === 2, 60000, "the identification scan");
  const wallOf = async () => (await get("artists?limit=50")).artists.filter(a => a.name === "Airbag");
  assert.equal((await wallOf()).length, 1, "one Airbag before: nothing tells them apart");
  // Identified before item 330: each match names its release alone.
  const asked = mb.requests.length;
  const now = Date.now();
  for (const [title, mbid] of [["Disconnected", REL_NORWAY], ["Libre", REL_ARGENTINA]]) {
    const key = ctx.db.raw.prepare("SELECT key FROM albums WHERE title = ?").get(title).key;
    ctx.db.raw.prepare(`INSERT INTO album_matches(key, mbid, distance, status, candidate, checked_at, applied_at) VALUES(?, ?, 0.01, 'applied', ?, ?, ?)
      ON CONFLICT(key) DO UPDATE SET mbid = excluded.mbid, status = 'applied', candidate = excluded.candidate, applied_at = excluded.applied_at`)
      .run(key, mbid, JSON.stringify({ mbid, title, artist: "Airbag", tracks: [] }), now, now);
  }
  const two = await until(async () => { const w = await wallOf(); return w.length === 2 && w.every(a => a.note) && w; }, 60000, "two Airbags");
  assert.deepEqual(two.map(a => a.note).sort(), ["Argentine rock band", "Norwegian progressive rock band"], "MusicBrainz's word for each, from the pack");
  const kept = JSON.parse(ctx.db.raw.prepare("SELECT candidate FROM album_matches WHERE mbid = ?").get(REL_ARGENTINA).candidate);
  assert.deepEqual([kept.artist_mbid, kept.artist_note], [ARGENTINA, "Argentine rock band"]);
  assert.deepEqual(mb.requests.slice(asked).filter(r => r.startsWith("/ws/2/release/")), [], "musicbrainz.org not asked: the pack had them");
});
