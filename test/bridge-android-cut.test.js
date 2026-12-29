"use strict";
/*
 * Mandarin Bridge for Android letting go of what it holds (item 741; the server's Renderers/Slim/SlimRuns.Cut.cs, the
 * Linux Bridge's end to end in test/bridge-linux-cut.test.js, the registry's own sums in the app's RunCutsTest). The
 * app's Kotlin doesn't run in this suite, so its sources are read as written: its hello says CutRun=1; an mcut, as the
 * server writes it, is read field for field and answered (MCUT); a cut too late lets go of the strm s given with it,
 * until Mandarin's q; the extractor reads a run no further than its cut and ends it there; and the outermost sink,
 * met before the rest, hands on nothing of a run from its cut on, a tenth of a second at a time.
 */
const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const path = require("path");

const ROOT = path.join(__dirname, "..");
const read = (...p) => fs.readFileSync(path.join(ROOT, ...p), "utf8");
const KT = (f) => read("bridge/android/app/src/main/java/com/musicd/server/android", f);
const SLIM = KT("Slim.kt"), RAW = KT("RawPcmExtractor.kt"), SERVICE = KT("DacService.kt"), SINK = KT("CutSink.kt"), CUTS = KT("RunCuts.kt");

test("the Android Bridge says it lets go of what it holds, and reads an mcut as the server writes it", () => {
  assert.match(SLIM, /,ContinuousPcm=1,CutRun=1,/, "its hello");
  // The server's mcut: serial (u32), frame (i64), whether a strm s follows (u8); 13 bytes.
  const frames = read("server/Mandarin.Server/Renderers/Slim/SlimFrames.cs");
  const mcut = frames.slice(frames.indexOf("public static byte[] Mcut("), frames.indexOf("return Frame(\"mcut\", b);"));
  assert.ok(mcut.includes("new byte[13]") && mcut.includes("WriteUInt32BigEndian(b, (uint)serial)") && mcut.includes("WriteInt64BigEndian(b.AsSpan(4), frame)") && mcut.includes("b[12] = (byte)(follows ? 1 : 0)"));
  assert.ok(SLIM.includes(`"mcut" -> if (b.size >= 13) ByteBuffer.wrap(b).let { cut(it.getInt(0), it.getLong(4), b[12].toInt() == 1) }`));
  // Answered as the server reads it: the run, whether it was done.
  const cut = SLIM.slice(SLIM.indexOf("private fun cut("), SLIM.indexOf("/** A run whose address says the level"));
  assert.ok(cut.includes(`send("MCUT", ByteBuffer.allocate(5).putInt(serial).put((if (done) 1 else 0).toByte()).array())`));
  assert.ok(read("server/Mandarin.Server/Renderers/Slim/SlimServer.cs").includes(`op == "MCUT" && body.Length >= 5) player.Runs?.CutSaid((int)BinaryPrimitives.ReadUInt32BigEndian(body), body[4] == 1)`));
  // In time: a run of its own to follow taken out of ExoPlayer's list (or nothing after it); too late, the strm s given
  // with it let go until Mandarin's q, which then plays what follows from its start.
  assert.ok(cut.includes("val done = RunCuts.now.cut(serial, frame, if (separate) 4 * rate else 0)"));
  assert.ok(cut.includes("refused = !done && follows") && cut.includes("if (done && !follows) transport.setNext(null)"));
  assert.ok(SLIM.includes("if (refused) { refused = false; return }"), "the strm s let go");
  assert.ok(SLIM.includes("'q' -> { refused = false;"), "until a q");
});

test("a run is read no further than its cut, and nothing of it from there reaches the DAC", () => {
  // The extractor: no more than the bytes up to the cut, then the run's end, so ExoPlayer goes on into what follows.
  assert.ok(RAW.includes("val allowed = serial?.let { RunCuts.now.endOf(it) }?.let { ((it - frames) * frameBytes).coerceAtLeast(0L) }"));
  assert.ok(RAW.includes("val ended = n == C.RESULT_END_OF_INPUT || (allowed != null && pending + n >= allowed)"));
  assert.ok(RAW.includes("val usable = if (allowed != null) minOf(pending.toLong(), allowed).toInt() else pending"));
  // The sink: met first, before DoP and the DSP; a tenth of a second at a time, what is past the cut taken and dropped.
  assert.match(SERVICE, /CutSink\(OwnDopSink\(DspSink\(UsbAudioSink\(/);
  assert.ok(SINK.includes("val n = cuts.take(run, minOf((end - part) / frameBytes, (rate / 10).coerceAtLeast(1)))"));
  assert.ok(SINK.includes("if (n == 0) { buffer.position(end); pending = null; return true }"));
  assert.ok(SINK.includes("val at = presentationTimeUs + (part - start).toLong() / frameBytes * 1_000_000L / rate"), "each part timed from where it is");
  assert.ok(SINK.includes("override fun flush() { pending = null; super.flush() }"));
  // One registry for both, the serial as the extractor names its format.
  assert.ok(CUTS.includes("val now = RunCuts()") && RAW.includes("setId(serial?.let { MadeLevels.RUN + it })"));
  assert.ok(SINK.includes("inputFormat.id?.takeIf { it.startsWith(MadeLevels.RUN) }?.substring(MadeLevels.RUN.length)?.toIntOrNull()"));
});
