"use strict";
/*
 * A Qobuz or Tidal track's signal path says what the service really gave, and how it went on (item 561). The plan is
 * made before the service is asked, from its lists ("hi-res"); the signal path said the list's format as the source,
 * and a stream passed on untouched as converted (amber, no "as it is") — a Qobuz 24/96 track copied as it came was
 * shown amber; a Tidal one given at CD while listed hi-res said 24/96 at its source. Here, to a UPnP renderer:
 *   - a CD album: its source as Tidal gave it, its output "the stream as it came", lossless;
 *   - a hi-res album the DAC takes as it is: Tidal's 24/96 (MPEG-DASH's pieces) put into FLAC, as it came: lossless,
 *     not amber (item 561b);
 *   - a hi-res album Tidal gives at CD: the source says CD, never 24/96; the Bridge promised 24/96 for it gets CD
 *     converted to 24/96, said as a step of its own with no tick (its as-it-is stream, made beside it, isn't said);
 * And to a DAC of 16/44.1 (item 561b): a hi-res file brought down says so, as a step of its own, with no tick; a Tidal
 * hi-res track is asked for at CD (Tidal gives its hi-res or CD, nothing between) and goes on as it came.
 */
const ports = require("./ports");
const test = require("node:test");
const assert = require("node:assert");
const path = require("path");
const { haveFfmpeg, makeLibrary } = require("./fixtures");
const { FakeHousehold } = require("./fake-sonos");
const { FakeTidal } = require("./fake-tidal");
const { FakeRenderer, idFor } = require("./fake-renderer");
const { signIn } = require("./auth-helper");

const skip = !haveFfmpeg() && "ffmpeg is not installed";
const PORT = ports.port(), B = "http://127.0.0.1:" + PORT;
const sleep = ms => new Promise(r => setTimeout(r, ms));
async function until(fn, ms = 20000) {
  const t0 = Date.now();
  for (;;) {
    const v = await Promise.resolve().then(fn).catch(() => null);
    if (v) return v;
    if (Date.now() - t0 > ms) throw new Error("timed out waiting");
    await sleep(150);
  }
}

const SINK = "http-get:*:audio/flac:*,http-get:*:audio/wav:*";
const DAC = { device: "SMSL SU-1", rates: [44100, 48000, 88200, 96000, 176400, 192000], bits: [16, 24, 32], dsd: [], volume_control: false, fixed: true };

test("a Tidal stream's signal path: the source as Tidal gave it, and passed on as it came (item 561)", { skip, timeout: 180000 }, async (t) => {
  const lib = makeLibrary();
  const cdFiles = [1, 2, 3].map(i => path.join(lib.music, "Artist A", "Album One", `0${i} Song ${i}.flac`));
  const hiFiles = [1, 2].map(i => path.join(lib.music, "Artist B", "Hi Res", `0${i} Hi ${i}.flac`));
  const tidal = new FakeTidal({ albums: [
    { id: 2001, title: "T Album", artist: "T Artist", year: 2021, hires: false, tracks: cdFiles.map((f, i) => ({ id: 8001 + i, title: "T Song " + (i + 1), file: f, duration: 3 })) },
    { id: 2002, title: "T Hi-Res", artist: "T Artist", year: 2022, hires: true, tracks: hiFiles.map((f, i) => ({ id: 9001 + i, title: "T Hi " + (i + 1), file: f, duration: 4, rate: 96000 })) }] });
  await tidal.start();
  t.after(() => tidal.stop());
  tidal.favourites.add("2001");
  tidal.favourites.add("2002");
  const house = new FakeHousehold();
  await house.start();
  t.after(() => house.stop());
  const usb = new FakeRenderer({ name: "FiiO R7 USB", manufacturer: "Mandarin", model: "Mandarin Bridge", sink: SINK, dac: DAC });
  await usb.start();
  t.after(() => usb.stop());
  const old = new FakeRenderer({ name: "Old DAC", manufacturer: "Mandarin", model: "Mandarin Bridge", sink: SINK,
    dac: { device: "Old DAC", rates: [44100], bits: [16], dsd: [], volume_control: false, fixed: true } });
  await old.start();
  t.after(() => old.stop());
  const { createServer } = require("./server");
  const srv = createServer({ port: PORT, musicDir: lib.music, dataDir: lib.data, serverIp: "127.0.0.1", sonosHosts: [ports.host(0)], upnpHosts: [usb.location, old.location],
    upnpMulticast: false, identify: false, tidalBaseUrl: tidal.base, tidalAuthUrl: tidal.authBase, tidalImagesUrl: tidal.authBase + "/images/", qobuzSyncDelayMs: 100000 });
  await srv.start();
  t.after(() => srv.stop());
  const auth = { Authorization: "Bearer " + await signIn(B) };
  const api = async (p, body, method) => {
    const r = await fetch(B + "/api/" + p, body || method ? { method: method || "POST", headers: Object.assign({ "Content-Type": "application/json" }, auth), body: JSON.stringify(body || {}) } : { headers: auth });
    return Object.assign({ status: r.status }, await r.json().catch(() => ({})));
  };
  const USB = idFor(usb.udn), OLD = idFor(old.udn);

  // Signed in for hi-res, the favourites in the library, the renderer on.
  const begun = await api("settings/tidal/signin", { hires: true });
  assert.equal((await api("settings/tidal/signin", { url: tidal.authorize(begun.pending_hires.url) })).hires_signin, true);
  await api("settings/tidal", { import: true });
  await until(async () => (await api("library/albums?sort=album")).albums.filter(a => a.source === "tidal").length === 2);
  for (const id of [USB, OLD]) {
    await until(async () => (await api("audio-devices")).devices.some(d => d.id === id));
    assert.equal((await api("audio-devices/" + id, { enabled: true }, "PATCH")).status, 200);
    await until(async () => (await api("zones")).zones.some(z => z.zone_id === id));
  }
  // An album by its title, once it is in the library: Tidal's import can be done before the first scan has filed the
  // files (item 572).
  const album = title => until(async () => (await api("library/albums?sort=album")).albums.find(a => a.title === title));
  // [title] played to the renderer: its signal path once the stream has been fetched (its output step said of what came).
  const played = async (title, line1, track = 0, zone = USB, said = /as it came/) => {
    assert.equal((await api("play-track", { offset: (await album(title)).offset, track, zone_or_output_id: zone, kind: "play_now", only: true })).status, 200);
    return until(async () => {
      const np = (await api("zone-state?zone=" + zone)).zone.now_playing;
      const out = np && np.line1 === line1 && np.signal && np.signal.steps.find(s => s.kind === "output" || s.kind === "convert");
      return out && said.test(out.detail) && { np, steps: np.signal.steps };
    });
  };

  // A CD album: as Tidal gave it, passed on as it came.
  let { steps } = await played("T Album", "T Song 1");
  assert.equal(steps[0].detail, "Tidal · FLAC 16-bit 44.1 kHz 2ch");
  const out = steps.find(s => s.kind === "output");
  assert.deepEqual([out.detail, out.quality], ["FLAC 16/44.1 kHz, the stream as it came", "lossless"]);
  assert.equal(steps.find(s => s.kind === "convert"), undefined);

  // A hi-res album the DAC takes as it is: Tidal's DASH, put into FLAC, nothing else done to it.
  let hi = await played("T Hi-Res", "T Hi 1");
  assert.equal(hi.steps[0].detail, "Tidal · FLAC 24-bit 96 kHz 2ch");
  const dash = hi.steps.find(s => s.kind === "output");
  assert.deepEqual([dash.detail, dash.quality], ["FLAC 24/96 kHz, the stream as it came, put into FLAC", "lossless"]);
  assert.equal(hi.steps.find(s => s.kind === "convert"), undefined);

  // A hi-res track Tidal gives at CD (listed hi-res, its row 24/96): CD at its source, never 24/96. The Bridge was
  // promised 24/96 for it (its address says so: a run of one rate), so CD is converted to it — and said so, as a step
  // of its own, with no tick: what the DAC shows is what Mandarin made, not what Tidal sent (item 561b). Its as-it-is
  // stream made at the same time (copied) is another run's, never said for this one.
  tidal.denyHires = true;
  hi = await played("T Hi-Res", "T Hi 2", 1, USB, /as Tidal gave it/);   // its second track: not made yet
  steps = hi.steps;
  assert.equal(steps[0].detail, "Tidal · FLAC 16-bit 44.1 kHz 2ch", "the source as Tidal gave it, not as its lists said");
  const up = steps.find(s => s.kind === "convert");
  assert.deepEqual([up.title, up.detail], ["Converted", "16-bit 44.1 kHz as Tidal gave it → 24-bit 96 kHz"]);
  assert.equal(steps.find(s => s.kind === "output").detail, "FLAC 24/96 kHz");
  assert.doesNotMatch(hi.np.format.text, /✓/, hi.np.format.text);

  // A DAC of 16/44.1 (item 561b). A hi-res file: brought down, said so as a step of its own; no tick, whatever the device says.
  const file = await played("Hi Res", "Hi 1", 0, OLD, /→ 16-bit 44\.1 kHz/);
  const conv = file.steps.find(s => s.kind === "convert");
  assert.deepEqual([conv.title, conv.detail, conv.quality], ["Converted", "24-bit 96 kHz → 16-bit 44.1 kHz", "enhanced"]);
  assert.doesNotMatch(file.np.format.text, /✓/);
  // A Tidal hi-res track: asked for at CD, as it came — never hi-res converted down.
  tidal.denyHires = false;
  tidal.playbackCalls.length = 0;
  const cd = await played("T Hi-Res", "T Hi 1", 0, OLD);
  // Its own asks only: the other zone, still on T Hi 2, may fetch that one meanwhile (item 572).
  assert.deepEqual(tidal.playbackCalls.filter(c => c.track_id === "9001").map(c => c.quality), ["LOSSLESS"], "CD asked for: hi-res wouldn't go to this DAC as it is");
  assert.equal(cd.steps.find(s => s.kind === "output").detail, "FLAC 16/44.1 kHz, the stream as it came");
  assert.equal(cd.steps.find(s => s.kind === "convert"), undefined);
});
