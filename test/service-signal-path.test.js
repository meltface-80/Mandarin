"use strict";
/*
 * A Qobuz or Tidal track's signal path says what the service really gave, and how it went on (item 561). The plan is
 * made before the service is asked, from its lists ("hi-res"); the signal path said the list's format as the source,
 * and a stream passed on untouched as converted (amber, no "as it is") — a Qobuz 24/96 track copied as it came was
 * shown amber; a Tidal one given at CD while listed hi-res said 24/96 at its source. Here, to a UPnP renderer:
 *   - a CD album: its source as Tidal gave it, its output "the stream as it came", lossless;
 *   - a hi-res album Tidal gives at CD: the source says CD, the stream went on as it came (CD), never 24/96.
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
  const { createServer } = require("./server");
  const srv = createServer({ port: PORT, musicDir: lib.music, dataDir: lib.data, serverIp: "127.0.0.1", sonosHosts: [ports.host(0)], upnpHosts: [usb.location],
    upnpMulticast: false, identify: false, tidalBaseUrl: tidal.base, tidalAuthUrl: tidal.authBase, tidalImagesUrl: tidal.authBase + "/images/", qobuzSyncDelayMs: 100000 });
  await srv.start();
  t.after(() => srv.stop());
  const auth = { Authorization: "Bearer " + await signIn(B) };
  const api = async (p, body, method) => {
    const r = await fetch(B + "/api/" + p, body || method ? { method: method || "POST", headers: Object.assign({ "Content-Type": "application/json" }, auth), body: JSON.stringify(body || {}) } : { headers: auth });
    return Object.assign({ status: r.status }, await r.json().catch(() => ({})));
  };
  const USB = idFor(usb.udn);

  // Signed in for hi-res, the favourites in the library, the renderer on.
  const begun = await api("settings/tidal/signin", { hires: true });
  assert.equal((await api("settings/tidal/signin", { url: tidal.authorize(begun.pending_hires.url) })).hires_signin, true);
  await api("settings/tidal", { import: true });
  await until(async () => (await api("library/albums?sort=album")).albums.filter(a => a.source === "tidal").length === 2);
  await until(async () => (await api("audio-devices")).devices.some(d => d.id === USB));
  assert.equal((await api("audio-devices/" + USB, { enabled: true }, "PATCH")).status, 200);
  await until(async () => (await api("zones")).zones.some(z => z.zone_id === USB));
  const album = async title => (await api("library/albums?sort=album")).albums.find(a => a.title === title);
  // [title] played to the renderer: its signal path once the stream has been fetched (its output step said of what came).
  const played = async (title, line1) => {
    assert.equal((await api("play", { offset: (await album(title)).offset, zone_or_output_id: USB, kind: "play_now" })).ok, true);
    return until(async () => {
      const np = (await api("zone-state?zone=" + USB)).zone.now_playing;
      const out = np && np.line1 === line1 && np.signal && np.signal.steps.find(s => s.kind === "output");
      return out && /as it came/.test(out.detail) && { np, steps: np.signal.steps };
    });
  };

  // A CD album: as Tidal gave it, passed on as it came.
  let { steps } = await played("T Album", "T Song 1");
  assert.equal(steps[0].detail, "Tidal · FLAC 16-bit 44.1 kHz 2ch");
  const out = steps.find(s => s.kind === "output");
  assert.deepEqual([out.detail, out.quality], ["FLAC 16/44.1 kHz, the stream as it came", "lossless"]);
  assert.equal(steps.find(s => s.kind === "convert"), undefined);

  // A hi-res album Tidal gives at CD (listed hi-res, its rows 24/96): CD at its source and out, never 24/96.
  tidal.denyHires = true;
  const hi = await played("T Hi-Res", "T Hi 1");
  steps = hi.steps;
  assert.equal(steps[0].detail, "Tidal · FLAC 16-bit 44.1 kHz 2ch", "the source as Tidal gave it, not as its lists said");
  assert.equal(steps.find(s => s.kind === "output").detail, "FLAC 16/44.1 kHz, the stream as it came");
  assert.doesNotMatch(hi.np.format.text, /24\/96/, hi.np.format.text);
});
