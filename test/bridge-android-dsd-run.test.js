"use strict";
/*
 * DSD in Mandarin Bridge for Android's continuous stream (item 726; the server's Renderers/Slim/SlimDsd.cs, the Linux
 * Bridge's end to end in test/bridge-linux-dsd-run.test.js, the extractor's own sums in the app's DsdWordsTest).
 * The app's Kotlin doesn't run in this suite, so its sources are read as written: its hello says ContinuousDsd=1; a
 * strm s of DSD's bits ('d' of one bit) puts their DSD rate and channels on the run's address, as the server writes
 * the strm and as RawDsdExtractor reads it; that extractor is picked by the address and read with patience, and hands
 * the bits out as DsdExtractor hands a DSF's, to DsdRenderer and so to the USB sink, untouched (no volume made in
 * them), its format naming the run; the outermost sink counts a run of DSD's frames (a byte of each channel) so that
 * a cut (item 741) lets go of it from where the track heard ends, and the cut's margin is reckoned in them.
 */
const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const path = require("path");

const ROOT = path.join(__dirname, "..");
const read = (...p) => fs.readFileSync(path.join(ROOT, ...p), "utf8");
const KT = (f) => read("bridge/android/app/src/main/java/com/musicd/server/android", f);
const APP = (f) => read("android/app/src/main/java/com/musicd/server/android", f);
const SLIM = KT("Slim.kt"), RAW = KT("RawDsdExtractor.kt"), WORDS = KT("DsdWords.kt"), SERVICE = KT("DacService.kt"), SINK = KT("CutSink.kt"), PATIENT = KT("PatientDataSource.kt");
const RENDERER = APP("DsdRenderer.kt"), FILES = APP("DsdExtractor.kt");
const RATES = SLIM.match(/RATES = intArrayOf\(([^)]*)\)/)[1].split(",").map(x => Number(x.trim()));

test("the Android Bridge says it takes DSD in the stream, and puts a run's DSD rate on its address as the extractor reads it", () => {
  assert.match(SLIM, /,ContinuousDsd=1,dsf,dff"/, "its hello");
  // The server's strm for a run of DSD: 'd', one bit, the rate of its bytes a channel, its channels, the first bit first.
  const pcm = read("server/Mandarin.Server/Renderers/Slim/SlimPcm.cs");
  assert.ok(pcm.includes("IsDsd ? new('d', '1', SlimFrames.RateCode(Rate / 8)!.Value, (char)('0' + Channels), '0')"));
  const raw = SLIM.slice(SLIM.indexOf("private fun raw("), SLIM.indexOf("/** Mandarin told it the track"));
  assert.ok(raw.includes("b[2] == 'd'.code.toByte() && b[3] == '1'.code.toByte()"), "DSD's bits only: one bit");
  assert.ok(raw.includes(`return "#dsd=\${RATES[d] * 8}:$c"`), "eight times the bytes a channel strm names");
  assert.ok(raw.includes("b[2] != 'p'.code.toByte()"), "PCM as before");
  // What Slim.kt writes for each DSD rate (DSD64 to DSD512, either family) is what RawDsdExtractor takes; nothing else is.
  const said = new RegExp(RAW.match(/Regex\("([^"]+)"\)/)[1]);
  const takes = rate => rate % (64 * 44100) === 0 || rate % (64 * 48000) === 0;
  assert.ok(RAW.includes("takeIf { it % (64 * 44100) == 0 || it % (64 * 48000) == 0 }"));
  for (const dsd of [2822400, 5644800, 11289600, 22579200, 3072000, 6144000, 12288000, 24576000]) {
    const d = RATES.indexOf(dsd / 8);
    assert.ok(d >= 0, "strm names DSD" + dsd + "'s bytes a channel");
    const s = `#dsd=${RATES[d] * 8}:2`;
    const m = said.exec("http://h:3500/stream/slim/SLIM_0A/4.pcm?s=x" + s);
    assert.ok(m && takes(Number(m[1])) && m[2] === "2", s);
  }
  assert.ok(!said.test("http://h:3500/stream/t1.orig.dsf"), "a file is read as ever");
  assert.ok(!said.test("http://h:3500/stream/slim/SLIM_0A/1.pcm?s=x#pcm=s24le:96000:2"), "PCM's run is PCM's");
});

test("a run of DSD is picked by its address, read with patience, and handed on as DsdExtractor hands a file's, untouched", () => {
  assert.ok(SERVICE.includes("RawDsdExtractor.of(uri)?.let { arrayOf<Extractor>(it) } ?: RawPcmExtractor.of(uri)?.let { arrayOf<Extractor>(it) } ?: createExtractors()"));
  assert.ok(PATIENT.includes("val run = if (RawDsdExtractor.of(dataSpec.uri) != null) patient else d") && PATIENT.includes("return run.open(dataSpec)"));
  // Its samples as a file's DSD: the same MIME, the rate in Hz, chunks of DsdExtractor's size, whole words of each channel.
  assert.ok(RAW.includes(".setSampleMimeType(DsdExtractor.MIME).setSampleRate(rate).setChannelCount(channels)"));
  assert.ok(FILES.includes(".setSampleMimeType(MIME).setSampleRate(rate).setChannelCount(channels)"), "DsdExtractor's rate in Hz too");
  assert.ok(RAW.includes("private val target = DsdExtractor.CHUNK - DsdExtractor.CHUNK % (4 * channels)"));
  assert.ok(RAW.includes("val out = DsdWords.whole(pending, channels, allowed)") && WORDS.includes("return usable - usable % (4 * channels)"));
  assert.ok(RAW.includes("track.sampleMetadata(DsdWords.timeUs(frames, rate), C.BUFFER_FLAG_KEY_FRAME, out, pending - out, null)"));
  // Its format names the run, and the renderer carries the name on to the sinks (a file's DSD has none, as before).
  assert.ok(RAW.includes("setId(serial?.let { MadeLevels.RUN + it })"));
  assert.ok(RENDERER.includes("id = format.id") && RENDERER.includes("outputFormat(dsdRate, channels, id)") && RENDERER.includes("Format.Builder().setId(id)"));
  // No volume made in DSD: the server begins no level for a run of it, so the USB sink scales nothing (MadeLevels.has).
  const runs = read("server/Mandarin.Server/Renderers/Slim/SlimRuns.cs");
  assert.ok(runs.includes("if (r.Pcm is { IsDsd: false } && Levelled(uri)) r.Level = Levels!.Begin(r.Serial);"));
});

test("a run of DSD is let go of from its cut: read no further, nothing past it to the DAC, the margin in its own frames", () => {
  // The extractor: no more than the bytes up to the cut (a frame a byte of each channel), then the run's end.
  assert.ok(RAW.includes("val allowed = serial?.let { RunCuts.now.endOf(it) }?.let { ((it - frames) * channels).coerceAtLeast(0L) }"));
  assert.ok(RAW.includes("val ended = n == C.RESULT_END_OF_INPUT || (allowed != null && pending + n >= allowed)"));
  // The sink: DSD's frames counted as the server counts them, a byte of each channel at an eighth of its DSD rate.
  assert.ok(SINK.includes("val dsd = DsdRenderer.isDsd(inputFormat)"));
  assert.ok(SINK.includes("frameBytes = if (serial >= 0 && dsd) inputFormat.channelCount"));
  assert.ok(SINK.includes("rate = if (dsd) DsdRenderer.dsdRate(inputFormat) / 8 else inputFormat.sampleRate"));
  assert.ok(RENDERER.includes("fun isDsd(f: Format) = f.sampleMimeType == MimeTypes.AUDIO_RAW && f.codecs == CODEC") && RENDERER.includes("fun dsdRate(f: Format) = f.sampleRate * 32"));
  // A tenth of a second of DSD's frames is whole 32-bit words of each channel at every rate, so every part is.
  for (const dsd of [2822400, 5644800, 11289600, 22579200, 3072000, 6144000, 12288000, 24576000]) assert.equal((dsd / 8 / 10) % 4, 0, "DSD" + dsd);
  // The cut's margin: four seconds of the run heard, PCM's frames or DSD's.
  const cut = SLIM.slice(SLIM.indexOf("private fun cut("), SLIM.indexOf("/** A run whose address says the level"));
  assert.ok(cut.includes("val (separate, rate) = onMain { (transport.next != null) to rateOf(transport.current?.uri ?: \"\") }"));
  assert.ok(cut.includes("RAW_RATE.find(uri)?.groupValues?.get(1)?.toLongOrNull() ?: RAW_DSD.find(uri)?.groupValues?.get(1)?.toLongOrNull()?.div(8) ?: 0L"));
  assert.ok(SLIM.includes(`private val RAW_DSD = Regex("#dsd=([0-9]+):")`));
});
