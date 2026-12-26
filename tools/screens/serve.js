// @ts-check
"use strict";
/*
 * serve.js — Mandarin on a made-up library, for the site's screenshots (.github/workflows/screenshots.yml): the albums
 * of tools/screens/albums.json made with ffmpeg (quiet tones at each album's own rate and depth, a few minutes a track,
 * the cover beside them), the server started on port 3500 with nothing asked of the internet, the account made, and a
 * listening history laid down so Stats has something to show. It runs until it is stopped.
 *   node tools/screens/serve.js <folder>
 */
const fs = require("fs");
const path = require("path");
const { spawnSync } = require("child_process");
const { start } = require("../../test/server");
const { signIn, USER, PASS } = require("../../test/auth-helper");

const ALBUMS = require("./albums.json");
const FFMPEG = process.env.FFMPEG_PATH || "ffmpeg";
const OFF = "http://127.0.0.1:9";   // every online lookup sent nowhere: the screens show the library as made

/**
 * Album [a]'s tracks and cover, in [music].
 * @param {string} music @param {typeof ALBUMS[number]} a @param {number} n the album's place (its cover's file)
 */
function makeAlbum(music, a, n) {
  const dir = path.join(music, a.artist, a.album);
  fs.mkdirSync(dir, { recursive: true });
  a.tracks.forEach((title, i) => {
    const secs = 150 + ((n * 7 + i * 13) % 120);
    const f = path.join(dir, `${String(i + 1).padStart(2, "0")} ${title.replace(/[/:]/g, "-")}.flac`);
    const tags = { title, artist: a.artist, album_artist: a.artist, album: a.album, track: `${i + 1}/${a.tracks.length}`, date: String(a.year), genre: a.genre };
    const r = spawnSync(FFMPEG, ["-hide_banner", "-loglevel", "error", "-y", "-f", "lavfi",
      "-i", `aevalsrc=0.02*sin(2*PI*${110 * (1 + (i % 4))}*t)|0.02*sin(2*PI*${110 * (1 + (i % 4))}*t):d=${secs}:s=${a.rate}`,
      "-sample_fmt", a.bits > 16 ? "s32" : "s16", ...(a.bits > 16 ? ["-bits_per_raw_sample", "24"] : []),
      ...Object.entries(tags).flatMap(([k, v]) => ["-metadata", `${k}=${v}`]), f]);
    if (r.status !== 0) throw new Error("ffmpeg: " + r.stderr);
  });
  fs.copyFileSync(path.join(__dirname, "covers", String(n).padStart(2, "0") + ".jpg"), path.join(dir, "cover.jpg"));
}

/**
 * What GET [p] answers, as JSON.
 * @param {string} base @param {string} token @param {string} p
 */
async function get(base, token, p) {
  const r = await fetch(base + p, { headers: { Authorization: "Bearer " + token } });
  return r.json();
}

async function main() {
  const root = path.resolve(process.argv[2] || "screens-library");
  const music = path.join(root, "music"), data = path.join(root, "data");
  if (!fs.existsSync(music)) ALBUMS.forEach((a, i) => makeAlbum(music, a, i + 1));
  const srv = await start({ port: 3500, musicDir: music, dataDir: data, timeoutMs: 120000, env: {
    MANDARIN_LOOPBACK_ONLY: "1", MUSICBRAINZ_URL: OFF, WIKIPEDIA_URL: OFF, DEEZER_URL: OFF, FANART_URL: OFF, ACOUSTID_URL: OFF,
    LISTENBRAINZ_URL: OFF, LISTENBRAINZ_LABS_URL: OFF, PITCHFORK_URL: OFF, QOBUZ_WEB_URL: OFF, MBPACK_URL: OFF, AUTOEQ_URL: OFF
  } });
  const token = await signIn(srv.base);
  // The first scan done: every album in; then the year's listening.
  for (let t = 0; ; t++) {
    const page = await get(srv.base, token, "/api/library/albums?limit=100").catch(() => null);
    const n = page ? (Array.isArray(page) ? page : page.albums || page.items || []).length : 0;
    if (n >= ALBUMS.length) break;
    if (t > 240) throw new Error("the library wasn't scanned in four minutes: " + JSON.stringify(page).slice(0, 300));
    await new Promise(r => setTimeout(r, 1000));
  }
  const h = spawnSync("python3", [path.join(__dirname, "history.py"), path.join(data, "musicd.db")], { stdio: "inherit" });
  if (h.status !== 0) throw new Error("the listening history wasn't laid down");
  console.log(`screens: Mandarin on ${srv.base}, signed in as ${USER} / ${PASS}`);
  process.on("SIGTERM", () => srv.stop().then(() => process.exit(0)));
  process.on("SIGINT", () => srv.stop().then(() => process.exit(0)));
}

if (require.main === module) main().catch(e => { console.error(e); process.exit(1); });
