"use strict";
/*
 * The Bridge's Now Playing drawn natively (item 548: `mandarin-bridge --screen`, Screen.cs, ScreenFrame.cs, Fb.cs): what
 * /api/now says (a stand-in here, with a cover to fetch), drawn by ffmpeg into a file standing in for the framebuffer,
 * as many pixels and of the depth asked ("1920x1080x32", XRGB8888; "1280x720x16", RGB565). Read back: the cover where it
 * goes, its colour blurred behind; the progress bar's played part in brass, as far along as the track is, the rest
 * faint; the words drawn; and with nothing playing, the time and the Bridge's name on the dark background. Where this
 * ffmpeg draws no text (a static build without HarfBuzz, CI's), the screen is drawn without its words, and only the
 * rest is looked for.
 */
const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const os = require("os");
const path = require("path");
const http = require("http");
const { spawnSync, execFile } = require("child_process");
const { haveFfmpeg, haveDrawtext, FFMPEG } = require("./fixtures");

const BRIDGE = path.join(__dirname, "..", "bridge", "linux", "bin", "mandarin-bridge");
const words = haveFfmpeg() && haveDrawtext();
const skip = !haveFfmpeg() ? "ffmpeg is not installed" : !fs.existsSync(BRIDGE) && !process.env.CI && "bridge/linux/build.sh not run";

// A stand-in for the Bridge's /api/now, and a plain teal cover to fetch.
async function serve(t, tmp, now) {
  const cover = path.join(tmp, "cover.png");
  assert.equal(spawnSync(FFMPEG, ["-loglevel", "error", "-f", "lavfi", "-i", "color=c=0x1E8C8C:s=600x600", "-frames:v", "1", cover]).status, 0);
  const srv = http.createServer((req, res) => {
    if (req.url === "/api/now") { res.writeHead(200, { "Content-Type": "application/json" }); return res.end(JSON.stringify(now(srv.address().port))); }
    if (req.url === "/cover.png") { res.writeHead(200, { "Content-Type": "image/png" }); return res.end(fs.readFileSync(cover)); }
    res.writeHead(404); res.end();
  });
  await new Promise(r => srv.listen(0, "127.0.0.1", r));
  t.after(() => srv.close());
  return "http://127.0.0.1:" + srv.address().port + "/api/now";
}

function draw(url, file, size) {
  return new Promise((resolve, reject) => execFile(BRIDGE, ["--screen", "--fb", file, "--fb-size", size, "--url", url, "--ffmpeg", FFMPEG, "--once"], { timeout: 30000 },
    (e, out, err) => e ? reject(new Error(err || e.message)) : resolve(fs.readFileSync(file))));
}

// A pixel's colour: XRGB8888 (B G R X in memory) or RGB565, as 8-bit R G B.
const px = (b, w, bytes, x, y) => {
  const i = (Math.floor(y) * w + Math.floor(x)) * bytes;
  if (bytes === 4) return [b[i + 2], b[i + 1], b[i]];
  const v = b[i] | b[i + 1] << 8;
  return [(v >> 11 & 31) * 255 / 31, (v >> 5 & 63) * 255 / 63, (v & 31) * 255 / 31].map(Math.round);
};
const near = (a, b, d = 24) => a.every((v, i) => Math.abs(v - b[i]) <= d);

test("a track drawn: its cover, its colour blurred behind, the bar as far as it has played in brass, its words", { skip, timeout: 60000 }, async (t) => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "musicd-test-screen-"));
  t.after(() => fs.rmSync(tmp, { recursive: true, force: true }));
  const url = await serve(t, tmp, port => ({ name: "Living Room", state: "playing", title: "The Bay", artist: "Metronomy", album: "The English Riviera",
    art: `http://127.0.0.1:${port}/cover.png`, seconds: 75, duration: 300, bits: 24, rate: 96000, kind: "pcm", channels: 6, output: "DENON-AVR (HDMI)", hdmi: true, mandarin: true }));
  const W = 1920, H = 1080;
  const f = await draw(url, path.join(tmp, "fb.raw"), "1920x1080x32");
  assert.equal(f.length, W * H * 4, "the whole screen, a frame of it");
  // ScreenLayout's: the cover min(0.62 H, 0.44 W) square, 7% in; the words 5% past it, to 6% from the right.
  const cover = Math.floor(Math.min(H * 0.62, W * 0.44)), cx = Math.floor(W * 0.07), cy = Math.floor((H - cover) / 2);
  assert.ok(near(px(f, W, 4, cx + cover / 2, cy + cover / 2), [0x1E, 0x8C, 0x8C]), "the cover where it goes: " + px(f, W, 4, cx + cover / 2, cy + cover / 2));
  const back = px(f, W, 4, 20, 20);
  assert.ok(back[2] > back[0] && back[1] > back[0] && back[1] < 0x8C, "its colour behind, blurred and darkened: " + back);
  // The bar: across the words' width, a quarter played (75 of 300 s) in brass, the rest faint.
  const tx = cx + cover + Math.floor(W * 0.05), tw = W - tx - Math.floor(W * 0.06);
  let barY = -1;
  for (let y = cy; y < H && barY < 0; y++) if ([...Array(40).keys()].every(k => near(px(f, W, 4, tx + 2 + Math.floor(tw * 0.2 * k / 40), y), [0xD4, 0xAD, 0x62], 6))) barY = y;   // a solid run: no word is
  assert.ok(barY > 0, "the bar's played part found");
  assert.ok(near(px(f, W, 4, tx + Math.floor(tw * 0.2), barY), [0xD4, 0xAD, 0x62], 6), "played to a fifth");
  assert.ok(!near(px(f, W, 4, tx + Math.floor(tw * 0.3), barY), [0xD4, 0xAD, 0x62], 40), "not to three tenths: faint");
  const drawn = [...Array(400).keys()].filter(i => near(px(f, W, 4, tx + i, cy + Math.floor(cover * 0.25)), [0xF4, 0xEF, 0xE6], 60) || near(px(f, W, 4, tx + i, cy + Math.floor(cover * 0.37)), [0xD4, 0xAD, 0x62], 50));
  if (words) assert.ok(drawn.length > 20, "its title and artist drawn: " + drawn.length);
});

test("nothing playing, on a 16-bit screen: the time and its name on the dark background", { skip, timeout: 60000 }, async (t) => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "musicd-test-screen-"));
  t.after(() => fs.rmSync(tmp, { recursive: true, force: true }));
  const url = await serve(t, tmp, () => ({ name: "Living Room", state: "idle", mandarin: true, output: "DENON-AVR (HDMI)" }));
  const W = 1280, H = 720;
  const f = await draw(url, path.join(tmp, "fb.raw"), "1280x720x16");
  assert.equal(f.length, W * H * 2);
  assert.ok(near(px(f, W, 2, 10, 10), [0x0D, 0x0E, 0x10], 12), "the dark background: " + px(f, W, 2, 10, 10));
  let ink = 0, brass = 0;
  for (let y = Math.floor(H * 0.28); y < H * 0.5; y += 2) for (let x = 0; x < W; x += 2) if (near(px(f, W, 2, x, y), [0xF4, 0xEF, 0xE6], 30)) ink++;
  for (let y = Math.floor(H * 0.56); y < H * 0.62; y++) for (let x = 0; x < W; x++) if (near(px(f, W, 2, x, y), [0xD4, 0xAD, 0x62], 30)) brass++;
  if (!words) return;
  assert.ok(ink > 500, "the time, large: " + ink);
  assert.ok(brass > 100, "its name in brass: " + brass);
});
